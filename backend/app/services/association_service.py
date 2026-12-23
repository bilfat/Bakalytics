"""Safe association rule & frequent itemset adapters for ECLAT and FP-Growth."""

from __future__ import annotations

import ast
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd


def parse_frozenset_str(raw: Any) -> frozenset[str]:
    """Safely parse a frozenset({...}) CSV string using ast.literal_eval (no eval())."""
    if raw is None:
        raise ValueError("Itemset kosong.")
    text = str(raw).strip()
    if not (text.startswith("frozenset(") and text.endswith(")")):
        raise ValueError(f"Format frozenset tidak valid: {text!r}")
    inner = text[len("frozenset(") : -1].strip()
    try:
        parsed = ast.literal_eval(inner)
    except (ValueError, SyntaxError) as exc:
        raise ValueError(f"Literal frozenset tidak aman/tidak valid: {text!r}") from exc
    if not isinstance(parsed, (set, frozenset, list, tuple)):
        raise ValueError(f"Tipe isi frozenset tidak didukung: {type(parsed).__name__}")
    items: list[str] = []
    for elem in parsed:
        if not isinstance(elem, str):
            raise ValueError("Elemen frozenset harus berupa string.")
        cleaned = elem.strip()
        if not cleaned:
            raise ValueError("Elemen frozenset tidak boleh kosong.")
        items.append(cleaned)
    if not items:
        raise ValueError("Itemset tidak boleh kosong.")
    return frozenset(items)


def parse_eclat_itemset(raw: Any) -> frozenset[str]:
    if raw is None:
        raise ValueError("Itemset ECLAT kosong.")
    text = str(raw).strip()
    if not text:
        raise ValueError("Itemset ECLAT tidak boleh kosong.")
    items = [part.strip() for part in text.split(",") if part.strip()]
    if not items:
        raise ValueError("Itemset ECLAT tidak memiliki produk.")
    return frozenset(items)


@dataclass(frozen=True)
class CanonicalItemset:
    algorithm: str
    items: tuple[str, ...]
    items_key: frozenset[str]
    items_lower: frozenset[str]
    size: int
    support: float
    count: int | None


@dataclass(frozen=True)
class CanonicalRule:
    rule_id: str
    algorithm: str
    antecedent: tuple[str, ...]
    antecedent_key: frozenset[str]
    antecedent_lower: frozenset[str]
    consequent: tuple[str, ...]
    consequent_key: frozenset[str]
    consequent_lower: frozenset[str]
    support: float
    confidence: float
    lift: float
    extra: dict[str, float | None]


class AssociationMethodAdapter:
    def __init__(
        self,
        algorithm: str,
        itemsets_path: Path,
        rules_path: Path,
        is_frozenset: bool,
        total_transactions: int,
    ) -> None:
        self.algorithm = algorithm
        self.itemsets_path = itemsets_path
        self.rules_path = rules_path
        self.is_frozenset = is_frozenset
        self.total_transactions = total_transactions
        self.status = "unavailable"
        self.reason: str | None = None
        self.itemsets: list[CanonicalItemset] = []
        self.rules: list[CanonicalRule] = []
        self.frequent_items_lower: set[str] = set()
        self.rule_antecedent_items_lower: set[str] = set()
        self._load()

    def _parse(self, val: Any) -> frozenset[str]:
        return parse_frozenset_str(val) if self.is_frozenset else parse_eclat_itemset(val)

    def _load(self) -> None:
        if not self.itemsets_path.exists() or not self.rules_path.exists():
            self.reason = "File itemsets atau rules CSV tidak ditemukan."
            return
        try:
            df_is = pd.read_csv(self.itemsets_path)
            df_rules = pd.read_csv(self.rules_path)
            itemsets: list[CanonicalItemset] = []
            is_col = "itemsets" if self.is_frozenset else "items"
            for row in df_is.to_dict(orient="records"):
                key = self._parse(row[is_col])
                ordered = tuple(sorted(key))
                count_val = row.get("Jumlah_Transaksi")
                if count_val is None and "count" in row:
                    count_val = row.get("count")
                itemsets.append(
                    CanonicalItemset(
                        algorithm=self.algorithm,
                        items=ordered,
                        items_key=key,
                        items_lower=frozenset(x.lower() for x in key),
                        size=len(ordered),
                        support=float(row["support"]),
                        count=int(count_val) if count_val is not None and pd.notna(count_val) else None,
                    )
                )
            rules: list[CanonicalRule] = []
            ant_col = "antecedents" if self.is_frozenset else "antecedents_text"
            cons_col = "consequents" if self.is_frozenset else "consequents_text"
            for idx, row in enumerate(df_rules.to_dict(orient="records"), start=1):
                ant = self._parse(row[ant_col])
                cons = self._parse(row[cons_col])
                extra: dict[str, float | None] = {}
                for col in (
                    "antecedent support",
                    "consequent support",
                    "leverage",
                    "conviction",
                    "zhangs_metric",
                ):
                    if col in row and pd.notna(row[col]):
                        extra[col.replace(" ", "_")] = float(row[col])
                rules.append(
                    CanonicalRule(
                        rule_id=f"{self.algorithm}_r{idx:03d}",
                        algorithm=self.algorithm,
                        antecedent=tuple(sorted(ant)),
                        antecedent_key=ant,
                        antecedent_lower=frozenset(x.lower() for x in ant),
                        consequent=tuple(sorted(cons)),
                        consequent_key=cons,
                        consequent_lower=frozenset(x.lower() for x in cons),
                        support=float(row["support"]),
                        confidence=float(row["confidence"]),
                        lift=float(row["lift"]),
                        extra=extra,
                    )
                )
        except Exception as exc:
            self.reason = f"Gagal memuat CSV {self.algorithm}: {exc}"
            return

        self.itemsets = itemsets
        self.rules = rules
        self.frequent_items_lower = {
            next(iter(x.items_lower)) for x in itemsets if x.size == 1
        }
        self.rule_antecedent_items_lower = {
            it for r in rules for it in r.antecedent_lower
        }
        self.status = "ready"
        self.reason = None


class AssociationService:
    def __init__(
        self,
        adapters: dict[str, AssociationMethodAdapter],
        schema_config: dict[str, Any],
        real_items: list[str],
    ) -> None:
        self.adapters = adapters
        self.schema_config = schema_config
        self.real_items = real_items
        self.real_items_lower = {x.lower(): x for x in real_items}

    def get_catalog_flags(self, item_name: str) -> dict[str, Any]:
        low = item_name.lower()
        in_freq: list[str] = []
        has_rules: list[str] = []
        for aid, adapter in self.adapters.items():
            if adapter.status != "ready":
                continue
            if low in adapter.frequent_items_lower:
                in_freq.append(aid)
            if low in adapter.rule_antecedent_items_lower:
                has_rules.append(aid)
        return {
            "in_frequent_itemsets": bool(in_freq),
            "has_rules": bool(has_rules),
            "supported_algorithms": sorted(
                aid for aid, ad in self.adapters.items() if ad.status == "ready"
            ),
            "frequent_in_algorithms": in_freq,
            "rules_in_algorithms": has_rules,
        }

    def get_config(self) -> dict[str, Any]:
        methods = {}
        for aid, adapter in self.adapters.items():
            meta = self.schema_config["association"]["methods"].get(aid, {})
            methods[aid] = {
                "id": aid,
                "label": meta.get("label", aid.upper()),
                "status": adapter.status,
                "reason": adapter.reason,
                "total_transactions": adapter.total_transactions,
                "min_support": meta.get("min_support", 0.01),
                "min_confidence": meta.get("min_confidence", 0.30),
                "max_len": meta.get("max_len", 3),
                "total_itemsets": len(adapter.itemsets),
                "total_rules": len(adapter.rules),
                "metadata_caveat": meta.get("metadata_caveat"),
            }
        return {
            "methods": methods,
            "defaults": {
                "algorithms": [k for k, v in self.adapters.items() if v.status == "ready"],
                "min_support": 0.01,
                "min_confidence": 0.30,
                "min_lift": 0.0,
                "sort": "confidence_desc",
                "match_mode": "subset",
            },
            "catalog_size": len(self.real_items),
            "rules_antecedent_coverage": len(
                set().union(
                    *(
                        ad.rule_antecedent_items_lower
                        for ad in self.adapters.values()
                        if ad.status == "ready"
                    )
                )
            ),
            "templates": {
                "required_columns": ["transaction_id", "products"],
                "separator": ",",
            },
        }

    def _serialize_rule(self, r: CanonicalRule) -> dict[str, Any]:
        return {
            "rule_id": r.rule_id,
            "algorithm": r.algorithm,
            "antecedent": list(r.antecedent),
            "consequent": list(r.consequent),
            "support": r.support,
            "confidence": r.confidence,
            "lift": r.lift,
            "extra": r.extra,
        }

    def query_rules(
        self,
        algorithms: list[str],
        products: list[str] | None = None,
        match_mode: str = "subset",
        min_support: float = 0.0,
        min_confidence: float = 0.0,
        min_lift: float = 0.0,
        sort: str = "confidence_desc",
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        query_lower = {p.strip().lower() for p in (products or []) if p.strip()}
        results: list[dict[str, Any]] = []
        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for r in adapter.rules:
                if r.support < min_support or r.confidence < min_confidence or r.lift < min_lift:
                    continue
                if query_lower:
                    if match_mode == "exact":
                        if r.antecedent_lower != query_lower:
                            continue
                    else:
                        if not r.antecedent_lower.issubset(query_lower):
                            continue
                results.append(self._serialize_rule(r))

        sort_key_map = {
            "confidence_desc": lambda x: (-x["confidence"], -x["lift"], -x["support"], ",".join(x["consequent"])),
            "lift_desc": lambda x: (-x["lift"], -x["confidence"], -x["support"], ",".join(x["consequent"])),
            "support_desc": lambda x: (-x["support"], -x["confidence"], -x["lift"], ",".join(x["consequent"])),
        }
        results.sort(key=sort_key_map.get(sort, sort_key_map["confidence_desc"]))

        page = max(1, int(page))
        page_size = max(1, min(100, int(page_size)))
        total = len(results)
        start = (page - 1) * page_size
        return {
            "items": results[start : start + page_size],
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, (total + page_size - 1) // page_size),
            "filters": {
                "algorithms": algorithms,
                "products": sorted(query_lower),
                "match_mode": match_mode,
                "min_support": min_support,
                "min_confidence": min_confidence,
                "min_lift": min_lift,
                "sort": sort,
            },
        }

    def recommend(
        self,
        algorithms: list[str],
        products: list[str],
        min_support: float = 0.0,
        min_confidence: float = 0.0,
        min_lift: float = 0.0,
        sort: str = "confidence_desc",
        top_k: int = 10,
    ) -> dict[str, Any]:
        cleaned_input = [p.strip() for p in products if str(p).strip()]
        basket_lower = {p.lower() for p in cleaned_input}
        canonical_basket = [self.real_items_lower.get(p.lower(), p) for p in cleaned_input]
        # Remove duplicates preserving order
        seen_b: set[str] = set()
        unique_basket: list[str] = []
        for item in canonical_basket:
            if item.lower() not in seen_b:
                seen_b.add(item.lower())
                unique_basket.append(item)

        candidates: dict[str, dict[str, Any]] = {}
        matched_rule_count = 0

        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for r in adapter.rules:
                if r.support < min_support or r.confidence < min_confidence or r.lift < min_lift:
                    continue
                # Full multi-item antecedent subset check (UT-07)
                if not r.antecedent_lower.issubset(basket_lower):
                    continue
                matched_rule_count += 1
                for cons_item in r.consequent:
                    cons_low = cons_item.lower()
                    # Exclude products already in the basket (UT-08)
                    if cons_low in basket_lower:
                        continue
                    entry = candidates.get(cons_low)
                    ev = {
                        "algorithm": aid,
                        "rule_id": r.rule_id,
                        "antecedent": list(r.antecedent),
                        "support": r.support,
                        "confidence": r.confidence,
                        "lift": r.lift,
                    }
                    if entry is None:
                        candidates[cons_low] = {
                            "product": self.real_items_lower.get(cons_low, cons_item),
                            "best_confidence": r.confidence,
                            "best_lift": r.lift,
                            "best_support": r.support,
                            "methods": {aid},
                            "evidence": [ev],
                        }
                    else:
                        entry["best_confidence"] = max(entry["best_confidence"], r.confidence)
                        entry["best_lift"] = max(entry["best_lift"], r.lift)
                        entry["best_support"] = max(entry["best_support"], r.support)
                        entry["methods"].add(aid)
                        entry["evidence"].append(ev)

        items: list[dict[str, Any]] = []
        for entry in candidates.values():
            ev_sorted = sorted(
                entry["evidence"],
                key=lambda e: (-e["confidence"], -e["lift"], -e["support"], e["algorithm"]),
            )
            items.append(
                {
                    "product": entry["product"],
                    "confidence": entry["best_confidence"],
                    "lift": entry["best_lift"],
                    "support": entry["best_support"],
                    "algorithms": sorted(entry["methods"]),
                    "evidence_count": len(ev_sorted),
                    "evidence": ev_sorted,
                }
            )

        sort_map = {
            "confidence_desc": lambda x: (-x["confidence"], -x["lift"], -x["support"], x["product"]),
            "lift_desc": lambda x: (-x["lift"], -x["confidence"], -x["support"], x["product"]),
            "support_desc": lambda x: (-x["support"], -x["confidence"], -x["lift"], x["product"]),
        }
        items.sort(key=sort_map.get(sort, sort_map["confidence_desc"]))
        items = items[: max(1, int(top_k))]

        if items:
            return {
                "status": "matched",
                "reason": None,
                "input_products": unique_basket,
                "algorithms": algorithms,
                "matched_rule_count": matched_rule_count,
                "recommendations": items,
            }

        # Honest reason explaining why no recommendation was produced (UT-10)
        if matched_rule_count > 0:
            reason = "Aturan yang cocok hanya mengarah ke produk yang sudah ada di keranjang."
        else:
            reason = (
                "Tidak ada aturan asosiasi yang memenuhi threshold "
                f"(min_support={min_support}, min_confidence={min_confidence}, min_lift={min_lift}) "
                "untuk kombinasi produk ini."
            )
        return {
            "status": "no_match",
            "reason": reason,
            "input_products": unique_basket,
            "algorithms": algorithms,
            "matched_rule_count": matched_rule_count,
            "recommendations": [],
        }

    def query_bundles(
        self,
        algorithms: list[str],
        min_size: int = 2,
        max_size: int = 3,
        min_support: float = 0.0,
        contains_products: list[str] | None = None,
        sort: str = "support_desc",
        page: int = 1,
        page_size: int = 50,
    ) -> dict[str, Any]:
        req_lower = {p.strip().lower() for p in (contains_products or []) if p.strip()}
        bundles_map: dict[frozenset[str], dict[str, Any]] = {}

        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for itemset in adapter.itemsets:
                if itemset.size < max(2, int(min_size)) or itemset.size > int(max_size):
                    continue
                if itemset.support < min_support:
                    continue
                if req_lower and not req_lower.issubset(itemset.items_lower):
                    continue
                entry = bundles_map.get(itemset.items_lower)
                if entry is None:
                    bundles_map[itemset.items_lower] = {
                        "items": list(itemset.items),
                        "size": itemset.size,
                        "support": itemset.support,
                        "count": itemset.count,
                        "algorithms": [aid],
                        "by_algorithm": {
                            aid: {"support": itemset.support, "count": itemset.count}
                        },
                    }
                else:
                    entry["support"] = max(entry["support"], itemset.support)
                    if entry["count"] is None and itemset.count is not None:
                        entry["count"] = itemset.count
                    if aid not in entry["algorithms"]:
                        entry["algorithms"].append(aid)
                    entry["by_algorithm"][aid] = {
                        "support": itemset.support,
                        "count": itemset.count,
                    }

        bundles = list(bundles_map.values())
        for b in bundles:
            b["algorithms"].sort()

        if sort == "size_desc":
            bundles.sort(key=lambda x: (-x["size"], -x["support"], x["items"]))
        else:
            bundles.sort(key=lambda x: (-x["support"], -x["size"], x["items"]))

        page = max(1, int(page))
        page_size = max(1, min(100, int(page_size)))
        total = len(bundles)
        start = (page - 1) * page_size
        return {
            "items": bundles[start : start + page_size],
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, (total + page_size - 1) // page_size),
            "size_summary": {
                str(k): sum(1 for b in bundles if b["size"] == k)
                for k in sorted({b["size"] for b in bundles})
            },
        }

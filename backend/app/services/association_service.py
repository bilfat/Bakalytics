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


def classify_lift_relation(lift: float) -> str:
    if abs(lift - 1.0) <= 1e-9:
        return "neutral"
    return "positive" if lift > 1.0 else "negative"


def lift_relation_details(lift: float) -> dict[str, Any]:
    rel = classify_lift_relation(lift)
    lift_str = f"{lift:.2f}".replace(".", ",")
    if rel == "positive":
        note = (
            "Produk pasangan lebih sering dibeli bersama produk yang dibeli dibandingkan "
            "kebiasaan pembelian produk pasangan secara keseluruhan."
            if lift >= 1.2
            else "Produk pasangan sedikit lebih sering dibeli bersama produk yang dibeli "
            "dibandingkan kebiasaan pembeliannya secara keseluruhan."
        )
        return {
            "relation": "positive",
            "label": "Hubungan pembelian positif",
            "ui_label": "Lebih Sering dari Biasanya",
            "reason": (
                f"Nilai Lift {lift_str}× berada di atas 1, yang menunjukkan produk pasangan lebih sering "
                "dibeli bersama produk awal dibandingkan kebiasaan pembeliannya secara keseluruhan."
            ),
            "note": note,
            "can_recommend": True,
        }
    if rel == "neutral":
        return {
            "relation": "neutral",
            "label": "Hubungan pembelian netral",
            "ui_label": "Sesuai Kebiasaan Umum",
            "reason": (
                "Nilai Lift 1,00× menunjukkan pembelian bersama terjadi sesuai dengan kebiasaan pembelian "
                "masing-masing produk secara umum."
            ),
            "note": "Kedua produk muncul bersama sesuai perkiraan frekuensi pembelian umumnya.",
            "can_recommend": False,
        }
    return {
        "relation": "negative",
        "label": "Hubungan pembelian negatif",
        "ui_label": "Lebih Jarang dari Biasanya",
        "reason": (
            f"Nilai Lift {lift_str}× berada di bawah 1, yang berarti kedua produk muncul bersama "
            "lebih jarang dibandingkan kebiasaan pembelian masing-masing secara keseluruhan."
        ),
        "note": "Tidak disarankan dijadikan rekomendasi produk pelengkap otomatis secara default.",
        "can_recommend": False,
    }


def matches_lift_relation(lift: float, lift_relation: str) -> bool:
    rel = classify_lift_relation(lift)
    target = (lift_relation or "all").strip().lower()
    if target == "all":
        return True
    return rel == target


def build_rule_narrative(
    antecedent: tuple[str, ...] | list[str],
    consequent: tuple[str, ...] | list[str],
    support: float,
    confidence: float,
    lift: float,
) -> dict[str, str]:
    ant_str = " + ".join(antecedent)
    cons_str = " + ".join(consequent)
    approx_per_100 = round(confidence * 100)
    conf_pct = f"{confidence * 100:.1f}".replace(".", ",")
    sup_pct = f"{support * 100:.2f}".replace(".", ",")
    lift_str = f"{lift:.2f}".replace(".", ",")
    rel_info = lift_relation_details(lift)

    if rel_info["relation"] == "positive":
        lift_sentence = (
            f"Dengan Lift {lift_str}×, {cons_str} lebih sering dibeli ketika pelanggan juga "
            f"membeli {ant_str}, dibandingkan kebiasaan pembelian {cons_str} secara keseluruhan."
        )
        opportunity = (
            f"Pertimbangkan menawarkan {cons_str} sebagai pelengkap saat pelanggan membeli {ant_str} "
            f"atau mengujinya dalam penawaran bersama, sambil tetap memperhatikan stok dan minat pelanggan."
        )
    elif rel_info["relation"] == "neutral":
        lift_sentence = (
            f"Dengan Lift {lift_str}×, pembelian {cons_str} bersama {ant_str} terjadi sesuai "
            "dengan kebiasaan pembelian umumnya."
        )
        opportunity = (
            f"Hubungan bersifat netral (Lift 1,00×). Penawaran bersama antara {ant_str} dan {cons_str} "
            "sebaiknya dipertimbangkan dari kebutuhan pelanggan atau jam ramai toko, bukan kekuatan asosiasi."
        )
    else:
        lift_sentence = (
            f"Dengan Lift {lift_str}×, {cons_str} muncul bersama {ant_str} lebih jarang dibandingkan "
            f"kebiasaan pembelian {cons_str} secara keseluruhan (hubungan pembelian negatif)."
        )
        opportunity = (
            f"Tidak disarankan mempromosikan {cons_str} sebagai pelengkap otomatis dari {ant_str} karena "
            f"hubungan pembeliannya lebih jarang dari biasanya (Lift {lift_str}× < 1)."
        )

    meaning = (
        f"Dari setiap 100 transaksi yang berisi {ant_str}, sekitar {approx_per_100} transaksi "
        f"({conf_pct}%) juga berisi {cons_str}. Kombinasi ini muncul pada {sup_pct}% dari seluruh "
        f"transaksi. {lift_sentence}"
    )
    return {"meaning": meaning, "opportunity": opportunity}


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

    def get_catalog_flags(
        self,
        item_name: str,
        algorithms: list[str] | None = None,
        min_support: float = 0.01,
        min_confidence: float = 0.30,
        min_lift: float = 1.0,
        lift_relation: str = "positive",
        basket_products: list[str] | None = None,
    ) -> dict[str, Any]:
        low = item_name.lower()
        active_algs = algorithms or [
            aid for aid, ad in self.adapters.items() if ad.status == "ready"
        ]
        basket_lower = {str(p).strip().lower() for p in (basket_products or []) if str(p).strip()}
        context_lower = {low} | basket_lower

        in_freq: list[str] = []
        any_ant_rules: list[CanonicalRule] = []
        eligible_context_rules: list[CanonicalRule] = []
        passing_rules: list[CanonicalRule] = []
        positive_passing_algs: set[str] = set()
        any_rule_algs: set[str] = set()

        for aid in active_algs:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            if low in adapter.frequent_items_lower:
                in_freq.append(aid)
            for r in adapter.rules:
                if low not in r.antecedent_lower:
                    continue
                any_ant_rules.append(r)
                any_rule_algs.add(aid)
                if r.antecedent_lower.issubset(context_lower) and not r.consequent_lower.issubset(context_lower):
                    eligible_context_rules.append(r)
                    if (
                        r.support >= min_support - 1e-12
                        and r.confidence >= min_confidence - 1e-12
                        and r.lift >= min_lift - 1e-12
                        and matches_lift_relation(r.lift, lift_relation)
                    ):
                        passing_rules.append(r)
                        if classify_lift_relation(r.lift) == "positive":
                            positive_passing_algs.add(aid)

        multi_antecedent_only = bool(any_ant_rules) and all(len(r.antecedent_lower) > 1 for r in any_ant_rules)

        if passing_rules:
            rule_status = "available"
            rule_status_label = "Tersedia rekomendasi"
            rule_status_reason = None
        elif any_ant_rules:
            rule_status = "criteria_not_met"
            rule_status_label = "Belum memenuhi kriteria rekomendasi"
            if multi_antecedent_only and not eligible_context_rules:
                rule_status_reason = (
                    "Hanya muncul pada aturan kombinasi beberapa produk; perlu pasangan produk lain di keranjang."
                )
            else:
                rule_status_reason = (
                    "Memiliki aturan historis, tetapi belum memenuhi kriteria rekomendasi aktif (mis. Lift > 1 / Confidence)."
                )
        else:
            rule_status = "no_rules"
            rule_status_label = "Belum tersedia aturan"
            rule_status_reason = "Belum muncul sebagai produk pemicu pada aturan asosiasi yang tersedia."

        return {
            "in_frequent_itemsets": bool(in_freq),
            "has_rules": rule_status == "available",
            "has_any_rules": bool(any_ant_rules),
            "multi_antecedent_only": multi_antecedent_only,
            "rule_status": rule_status,
            "rule_status_label": rule_status_label,
            "rule_status_reason": rule_status_reason,
            "supported_algorithms": sorted(
                aid for aid, ad in self.adapters.items() if ad.status == "ready"
            ),
            "frequent_in_algorithms": sorted(in_freq),
            "rules_in_algorithms": sorted(positive_passing_algs if passing_rules else any_rule_algs),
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
        min_sup = min((m["min_support"] for m in methods.values()), default=0.01)
        min_conf = min((m["min_confidence"] for m in methods.values()), default=0.30)
        return {
            "methods": methods,
            "defaults": {
                "algorithms": [k for k, v in self.adapters.items() if v.status == "ready"],
                "min_support": min_sup,
                "min_confidence": min_conf,
                "min_lift": 1.0,
                "lift_relation": "positive",
                "patterns_lift_relation": "positive",
                "sort": "confidence_desc",
                "match_mode": "subset",
            },
            "mining_floors": {
                "min_support": min_sup,
                "min_confidence": min_conf,
                "note": (
                    f"Model telah dimining dengan batas minimal Support {min_sup * 100:.0f}% "
                    f"dan Confidence {min_conf * 100:.0f}%. Pengaturan di aplikasi hanya menyaring "
                    "aturan yang sudah tersedia, tidak melakukan mining ulang."
                ),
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
        rel = lift_relation_details(r.lift)
        narr = build_rule_narrative(r.antecedent, r.consequent, r.support, r.confidence, r.lift)
        return {
            "rule_id": r.rule_id,
            "algorithm": r.algorithm,
            "antecedent": list(r.antecedent),
            "consequent": list(r.consequent),
            "support": r.support,
            "confidence": r.confidence,
            "lift": r.lift,
            "lift_relation": rel["relation"],
            "lift_relation_label": rel["label"],
            "lift_relation_reason": rel["reason"],
            "meaning": narr["meaning"],
            "opportunity": narr["opportunity"],
            "can_recommend": rel["can_recommend"],
            "extra": r.extra,
        }

    def query_rules(
        self,
        algorithms: list[str],
        products: list[str] | None = None,
        consequent_products: list[str] | None = None,
        q: str = "",
        match_mode: str = "subset",
        min_support: float = 0.0,
        min_confidence: float = 0.0,
        min_lift: float = 0.0,
        lift_relation: str = "all",
        sort: str = "confidence_desc",
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        query_lower = {p.strip().lower() for p in (products or []) if p.strip()}
        cons_lower = {p.strip().lower() for p in (consequent_products or []) if p.strip()}
        text_q = (q or "").strip().lower()
        results: list[dict[str, Any]] = []
        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for r in adapter.rules:
                if (
                    r.support < min_support - 1e-12
                    or r.confidence < min_confidence - 1e-12
                    or r.lift < min_lift - 1e-12
                ):
                    continue
                if not matches_lift_relation(r.lift, lift_relation):
                    continue
                if text_q:
                    in_ant = any(text_q in a for a in r.antecedent_lower)
                    in_cons = any(text_q in c for c in r.consequent_lower)
                    if not (in_ant or in_cons):
                        continue
                if query_lower:
                    if match_mode == "exact":
                        if r.antecedent_lower != query_lower:
                            continue
                    else:
                        if not query_lower.issubset(r.antecedent_lower) and not r.antecedent_lower.issubset(query_lower):
                            continue
                if cons_lower and not cons_lower.intersection(r.consequent_lower):
                    continue
                results.append(self._serialize_rule(r))

        sort_key_map = {
            "confidence_desc": lambda x: (-x["confidence"], -x["lift"], -x["support"], ",".join(x["consequent"])),
            "lift_desc": lambda x: (-x["lift"], -x["confidence"], -x["support"], ",".join(x["consequent"])),
            "support_desc": lambda x: (-x["support"], -x["confidence"], -x["lift"], ",".join(x["consequent"])),
        }
        chosen_sort = sort_key_map.get(sort, sort_key_map["confidence_desc"])
        results.sort(key=chosen_sort)

        # Group identical (antecedent, consequent) pairs across algorithms without discarding per-method metrics
        grouped_map: dict[tuple[tuple[str, ...], tuple[str, ...]], dict[str, Any]] = {}
        for row in results:
            pair_key = (tuple(row["antecedent"]), tuple(row["consequent"]))
            g = grouped_map.get(pair_key)
            method_entry = {
                "rule_id": row["rule_id"],
                "support": row["support"],
                "confidence": row["confidence"],
                "lift": row["lift"],
                "extra": row["extra"],
            }
            if g is None:
                grouped_map[pair_key] = {
                    "pair_key": f"{' + '.join(row['antecedent'])} -> {' + '.join(row['consequent'])}",
                    "antecedent": row["antecedent"],
                    "consequent": row["consequent"],
                    "algorithms": [row["algorithm"]],
                    "by_algorithm": {row["algorithm"]: method_entry},
                    "support": row["support"],
                    "confidence": row["confidence"],
                    "lift": row["lift"],
                    "lift_relation": row["lift_relation"],
                    "lift_relation_label": row["lift_relation_label"],
                    "lift_relation_reason": row["lift_relation_reason"],
                    "meaning": row["meaning"],
                    "opportunity": row["opportunity"],
                    "can_recommend": row["can_recommend"],
                }
            else:
                if row["algorithm"] not in g["algorithms"]:
                    g["algorithms"].append(row["algorithm"])
                g["by_algorithm"][row["algorithm"]] = method_entry

        grouped_all = list(grouped_map.values())
        for g in grouped_all:
            g["algorithms"].sort()
            vals = list(g["by_algorithm"].values())
            if len(vals) > 1:
                max_sup_diff = max(v["support"] for v in vals) - min(v["support"] for v in vals)
                max_conf_diff = max(v["confidence"] for v in vals) - min(v["confidence"] for v in vals)
                max_lift_diff = max(v["lift"] for v in vals) - min(v["lift"] for v in vals)
                g["metrics_identical"] = (
                    max_sup_diff < 1e-6 and max_conf_diff < 1e-6 and max_lift_diff < 1e-4
                )
            else:
                g["metrics_identical"] = True

        grouped_all.sort(key=chosen_sort)
        positive_count = sum(1 for g in grouped_all if g["lift_relation"] == "positive")
        neutral_count = sum(1 for g in grouped_all if g["lift_relation"] == "neutral")
        negative_count = sum(1 for g in grouped_all if g["lift_relation"] == "negative")
        top_pattern = grouped_all[0] if grouped_all else None

        page = max(1, int(page))
        page_size = max(1, min(100, int(page_size)))
        total = len(results)
        grouped_total = len(grouped_all)
        start = (page - 1) * page_size
        return {
            "items": results[start : start + page_size],
            "grouped_items": grouped_all[start : start + page_size],
            "page": page,
            "page_size": page_size,
            "total": total,
            "grouped_total": grouped_total,
            "total_pages": max(1, (total + page_size - 1) // page_size),
            "grouped_total_pages": max(1, (grouped_total + page_size - 1) // page_size),
            "summary": {
                "unique_patterns": grouped_total,
                "positive_count": positive_count,
                "neutral_count": neutral_count,
                "negative_count": negative_count,
                "neutral_or_negative_count": neutral_count + negative_count,
                "top_pattern": {
                    "pair_key": top_pattern["pair_key"],
                    "antecedent": top_pattern["antecedent"],
                    "consequent": top_pattern["consequent"],
                    "support": top_pattern["support"],
                    "confidence": top_pattern["confidence"],
                    "lift": top_pattern["lift"],
                }
                if top_pattern
                else None,
            },
            "filters": {
                "algorithms": algorithms,
                "products": sorted(query_lower),
                "consequent_products": sorted(cons_lower),
                "match_mode": match_mode,
                "min_support": min_support,
                "min_confidence": min_confidence,
                "min_lift": min_lift,
                "lift_relation": lift_relation,
                "sort": sort,
            },
        }

    def recommend(
        self,
        algorithms: list[str],
        products: list[str],
        min_support: float = 0.01,
        min_confidence: float = 0.30,
        min_lift: float = 1.0,
        lift_relation: str = "positive",
        sort: str = "confidence_desc",
        top_k: int = 10,
    ) -> dict[str, Any]:
        cleaned_input = [p.strip() for p in products if str(p).strip()]
        basket_lower = {p.lower() for p in cleaned_input}
        canonical_basket = [self.real_items_lower.get(p.lower(), p) for p in cleaned_input]
        seen_b: set[str] = set()
        unique_basket: list[str] = []
        for item in canonical_basket:
            if item.lower() not in seen_b:
                seen_b.add(item.lower())
                unique_basket.append(item)

        candidates: dict[str, dict[str, Any]] = {}
        any_antecedent_rule_count = 0
        criteria_matched_rule_count = 0

        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for r in adapter.rules:
                # Strict full multi-item antecedent subset check (UT-07)
                if not r.antecedent_lower.issubset(basket_lower):
                    continue
                any_antecedent_rule_count += 1
                if (
                    r.support < min_support - 1e-12
                    or r.confidence < min_confidence - 1e-12
                    or r.lift < min_lift - 1e-12
                    or not matches_lift_relation(r.lift, lift_relation)
                ):
                    continue
                criteria_matched_rule_count += 1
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
                        "consequent": list(r.consequent),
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
            # Group per unique rule (antecedent -> consequent) across algorithms, preserving distinct rules separately
            rule_groups_map: dict[tuple[str, ...], dict[str, Any]] = {}
            for ev in ev_sorted:
                ant_key = tuple(ev["antecedent"])
                rg = rule_groups_map.get(ant_key)
                if rg is None:
                    rel_info = lift_relation_details(ev["lift"])
                    narr = build_rule_narrative(
                        ev["antecedent"], [entry["product"]], ev["support"], ev["confidence"], ev["lift"]
                    )
                    rule_groups_map[ant_key] = {
                        "antecedent": ev["antecedent"],
                        "consequent": [entry["product"]],
                        "algorithms": [ev["algorithm"]],
                        "by_algorithm": {
                            ev["algorithm"]: {
                                "rule_id": ev["rule_id"],
                                "support": ev["support"],
                                "confidence": ev["confidence"],
                                "lift": ev["lift"],
                            }
                        },
                        "support": ev["support"],
                        "confidence": ev["confidence"],
                        "lift": ev["lift"],
                        "lift_relation": rel_info["relation"],
                        "lift_relation_label": rel_info["label"],
                        "meaning": narr["meaning"],
                        "opportunity": narr["opportunity"],
                    }
                else:
                    if ev["algorithm"] not in rg["algorithms"]:
                        rg["algorithms"].append(ev["algorithm"])
                    rg["by_algorithm"][ev["algorithm"]] = {
                        "rule_id": ev["rule_id"],
                        "support": ev["support"],
                        "confidence": ev["confidence"],
                        "lift": ev["lift"],
                    }

            grouped_rules = list(rule_groups_map.values())
            for rg in grouped_rules:
                rg["algorithms"].sort()
                vals = list(rg["by_algorithm"].values())
                if len(vals) > 1:
                    rg["metrics_identical"] = (
                        max(v["confidence"] for v in vals) - min(v["confidence"] for v in vals) < 1e-6
                        and max(v["support"] for v in vals) - min(v["support"] for v in vals) < 1e-6
                        and max(v["lift"] for v in vals) - min(v["lift"] for v in vals) < 1e-4
                    )
                else:
                    rg["metrics_identical"] = True

            primary_rule = grouped_rules[0]
            rel_top = lift_relation_details(primary_rule["lift"])
            items.append(
                {
                    "product": entry["product"],
                    "confidence": entry["best_confidence"],
                    "lift": entry["best_lift"],
                    "support": entry["best_support"],
                    "algorithms": sorted(entry["methods"]),
                    "evidence_count": len(ev_sorted),
                    "evidence": ev_sorted,
                    "supporting_rules": grouped_rules,
                    "lift_relation": rel_top["relation"],
                    "lift_relation_label": rel_top["label"],
                    "meaning": primary_rule["meaning"],
                    "business_opportunity": primary_rule["opportunity"],
                }
            )

        sort_map = {
            "confidence_desc": lambda x: (-x["confidence"], -x["lift"], -x["support"], x["product"]),
            "lift_desc": lambda x: (-x["lift"], -x["confidence"], -x["support"], x["product"]),
            "support_desc": lambda x: (-x["support"], -x["confidence"], -x["lift"], x["product"]),
        }
        items.sort(key=sort_map.get(sort, sort_map["confidence_desc"]))
        items = items[: max(1, int(top_k))]

        criteria = {
            "algorithms": algorithms,
            "min_support": min_support,
            "min_confidence": min_confidence,
            "min_lift": min_lift,
            "lift_relation": lift_relation,
        }

        if items:
            return {
                "status": "matched",
                "reason_code": None,
                "reason": None,
                "input_products": unique_basket,
                "algorithms": algorithms,
                "matched_rule_count": criteria_matched_rule_count,
                "effective_criteria": criteria,
                "recommendations": items,
            }

        if any_antecedent_rule_count == 0:
            reason_code = "NO_RULES_FOR_BASKET"
            reason = (
                "Belum ditemukan pola pembelian yang dapat digunakan untuk merekomendasikan "
                "produk tambahan pada keranjang ini."
            )
        elif criteria_matched_rule_count == 0:
            reason_code = "CRITERIA_NOT_MET"
            reason = "Pola pembelian yang tersedia belum memenuhi kriteria rekomendasi yang digunakan."
        else:
            reason_code = "ALL_RECOMMENDED_IN_BASKET"
            reason = (
                "Produk pelengkap yang ditemukan sudah tersedia dalam keranjang pelanggan. "
                "Belum ada produk tambahan lain yang dapat direkomendasikan."
            )

        return {
            "status": "no_match",
            "reason_code": reason_code,
            "reason": reason,
            "input_products": unique_basket,
            "algorithms": algorithms,
            "matched_rule_count": criteria_matched_rule_count,
            "effective_criteria": criteria,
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
        available_sizes_set: set[int] = set()

        # Pre-index rules per itemset key so bundle insights can honestly link actual Lift rules if present
        rules_by_itemset: dict[frozenset[str], dict[tuple[tuple[str, ...], tuple[str, ...]], dict[str, Any]]] = {}
        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for r in adapter.rules:
                union_key = r.antecedent_lower | r.consequent_lower
                pair_map = rules_by_itemset.setdefault(union_key, {})
                pk = (r.antecedent, r.consequent)
                rel = lift_relation_details(r.lift)
                narr = build_rule_narrative(r.antecedent, r.consequent, r.support, r.confidence, r.lift)
                if pk not in pair_map:
                    pair_map[pk] = {
                        "antecedent": list(r.antecedent),
                        "consequent": list(r.consequent),
                        "direction": f"{' + '.join(r.antecedent)} → {' + '.join(r.consequent)}",
                        "support": r.support,
                        "confidence": r.confidence,
                        "lift": r.lift,
                        "lift_relation": rel["relation"],
                        "lift_relation_label": rel["label"],
                        "ui_label": rel["ui_label"],
                        "meaning": narr["meaning"],
                        "algorithms": [aid],
                    }
                elif aid not in pair_map[pk]["algorithms"]:
                    pair_map[pk]["algorithms"].append(aid)

        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter or adapter.status != "ready":
                continue
            for itemset in adapter.itemsets:
                if itemset.size >= 2:
                    available_sizes_set.add(itemset.size)
                if itemset.size < max(2, int(min_size)) or itemset.size > int(max_size):
                    continue
                if itemset.support < min_support - 1e-12:
                    continue
                if req_lower and not req_lower.issubset(itemset.items_lower):
                    continue
                actual_count = itemset.count
                est_count = round(itemset.support * adapter.total_transactions)
                alg_detail = {
                    "support": itemset.support,
                    "count": actual_count if actual_count is not None else est_count,
                    "count_is_estimated": actual_count is None,
                    "total_transactions": adapter.total_transactions,
                }
                entry = bundles_map.get(itemset.items_lower)
                if entry is None:
                    bundles_map[itemset.items_lower] = {
                        "items": list(itemset.items),
                        "items_lower": itemset.items_lower,
                        "size": itemset.size,
                        "support": itemset.support,
                        "count": actual_count if actual_count is not None else est_count,
                        "count_is_estimated": actual_count is None,
                        "denominator": adapter.total_transactions,
                        "algorithms": [aid],
                        "by_algorithm": {aid: alg_detail},
                    }
                else:
                    entry["support"] = max(entry["support"], itemset.support)
                    if entry["count_is_estimated"] and actual_count is not None:
                        entry["count"] = actual_count
                        entry["count_is_estimated"] = False
                        entry["denominator"] = adapter.total_transactions
                    if aid not in entry["algorithms"]:
                        entry["algorithms"].append(aid)
                    entry["by_algorithm"][aid] = alg_detail

        bundles = list(bundles_map.values())
        for b in bundles:
            b["algorithms"].sort()
            item_key = b.pop("items_lower")
            linked = sorted(
                rules_by_itemset.get(item_key, {}).values(),
                key=lambda x: (-x["lift"], -x["confidence"]),
            )
            for lr in linked:
                lr["algorithms"].sort()
            b["linked_rules"] = linked
            b["has_association_rule"] = len(linked) > 0

            sup_pct = f"{b['support'] * 100:.2f}".replace(".", ",")
            count_fmt = f"{b['count']:,}".replace(",", ".")
            denom_fmt = f"{b['denominator']:,}".replace(",", ".")
            items_txt = (
                " dan ".join(b["items"])
                if b["size"] == 2
                else ", ".join(b["items"][:-1]) + f", serta {b['items'][-1]}"
            )
            count_note = (
                f"perkiraan sekitar {count_fmt} transaksi (dihitung dari Support {sup_pct}% terhadap {denom_fmt} transaksi)"
                if b["count_is_estimated"]
                else f"{count_fmt} transaksi historis aktual (dari {denom_fmt} transaksi)"
            )
            b["interpretation"] = (
                f"Kombinasi {items_txt} muncul bersama pada {count_note}. "
                "Popularitas paket ini menunjukkan seberapa sering produk dibeli dalam keranjang yang sama, "
                "sedangkan tingkat keuntungan tetap bergantung pada harga dan biaya produk."
            )
            if any(lr["lift_relation"] == "positive" for lr in linked):
                b["idea"] = (
                    "Kombinasi ini dapat dipertimbangkan untuk uji coba paket penjualan karena memiliki "
                    "pola hubungan pembelian yang positif."
                )
            elif linked:
                b["idea"] = (
                    "Kombinasi ini pernah dibeli bersama dalam sejumlah transaksi, tetapi tidak menunjukkan "
                    "hubungan pembelian yang positif. Pertimbangkan kesesuaian produk dan kebutuhan pelanggan "
                    "sebelum menjadikannya paket promosi."
                )
            else:
                b["idea"] = (
                    "Kombinasi ini sering ditemukan dalam data historis (aturan asosiasi dan nilai Lift tidak "
                    "tersedia pada ambang batas aktif). Pertimbangkan kesesuaian produk, minat pelanggan, dan "
                    "ketersediaan stok bila ingin diuji sebagai paket."
                )

        if sort == "size_desc":
            bundles.sort(key=lambda x: (-x["size"], -x["support"], x["items"]))
        elif sort == "count_desc":
            bundles.sort(key=lambda x: (-(x["count"] or 0), -x["support"], -x["size"], x["items"]))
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
            "available_sizes": sorted(available_sizes_set) if available_sizes_set else [2, 3],
            "size_summary": {
                str(k): sum(1 for b in bundles if b["size"] == k)
                for k in sorted({b["size"] for b in bundles})
            },
            "top_bundle": bundles[0] if bundles else None,
        }

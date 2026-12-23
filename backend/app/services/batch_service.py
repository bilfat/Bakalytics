"""Batch upload parser, SHA-256 preview digest, validator, and runner."""

from __future__ import annotations

import hashlib
import io
import json
from typing import Any

import pandas as pd

from app.errors import ApiError
from app.services.association_service import AssociationService
from app.services.clustering_service import (
    ClusteringService,
    format_decimal_hour,
    parse_positive_int,
    parse_time_to_decimal,
)
from app.services.dataset_repo import DatasetRepository
from app.services.export_service import export_csv_bytes, export_xlsx_bytes


CLUSTERING_TEMPLATE_COLS = ["transaction_id", "product", "quantity", "date_time"]
ASSOCIATION_TEMPLATE_COLS = ["transaction_id", "products"]


def compute_preview_digest(
    task: str,
    algorithms: list[str],
    rows_canonical: list[dict[str, Any]],
) -> str:
    payload = {
        "task": task,
        "algorithms": sorted(algorithms),
        "rows": rows_canonical,
    }
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def read_uploaded_table(file_bytes: bytes, filename: str, max_bytes: int, max_rows: int) -> pd.DataFrame:
    if len(file_bytes) == 0:
        raise ApiError("EMPTY_FILE", "File upload kosong.", status=422)
    if len(file_bytes) > max_bytes:
        raise ApiError(
            "FILE_TOO_LARGE",
            f"Ukuran file melebihi batas {max_bytes // (1024 * 1024)} MiB.",
            status=413,
            details={"max_bytes": max_bytes, "actual_bytes": len(file_bytes)},
        )

    lower = (filename or "").lower()
    try:
        if lower.endswith(".csv"):
            # Force string dtype everywhere to preserve leading zeros in transaction_id (UT-17)
            df = pd.read_csv(io.BytesIO(file_bytes), dtype=str, keep_default_na=False)
        elif lower.endswith(".xlsx"):
            df = pd.read_excel(io.BytesIO(file_bytes), dtype=str, keep_default_na=False, engine="openpyxl")
        else:
            raise ApiError(
                "UNSUPPORTED_FILE_TYPE",
                "Format file tidak didukung. Gunakan .csv atau .xlsx.",
                status=422,
            )
    except ApiError:
        raise
    except Exception as exc:
        raise ApiError(
            "INVALID_FILE_CONTENT",
            f"File tidak dapat dibaca: {exc}",
            status=422,
        ) from exc

    if len(df) > max_rows:
        raise ApiError(
            "TOO_MANY_ROWS",
            f"Jumlah baris melebihi batas maksimal {max_rows:,} baris.",
            status=422,
            details={"max_rows": max_rows, "actual_rows": len(df)},
        )
    df.columns = [str(c).strip().lower() for c in df.columns]
    return df


def generate_template(task: str, fmt: str = "csv") -> tuple[bytes, str, str]:
    if task == "clustering":
        cols = CLUSTERING_TEMPLATE_COLS
        sample = [
            {
                "transaction_id": "00101",
                "product": "Coffee",
                "quantity": 1,
                "date_time": "2017-03-01T09:15:00",
            },
            {
                "transaction_id": "00101",
                "product": "Pastry",
                "quantity": 1,
                "date_time": "2017-03-01T09:15:00",
            },
            {
                "transaction_id": "00102",
                "product": "Bread",
                "quantity": 2,
                "date_time": "2017-03-01T14:30:00",
            },
        ]
        base = "bakalytics_clustering_template"
    elif task == "association":
        cols = ASSOCIATION_TEMPLATE_COLS
        sample = [
            {"transaction_id": "00101", "products": "Toast, Cake"},
            {"transaction_id": "00102", "products": "Coke"},
            {"transaction_id": "00103", "products": "Toast, Coke"},
        ]
        base = "bakalytics_association_template"
    else:
        raise ApiError("INVALID_TASK", "Parameter task harus 'clustering' atau 'association'.", status=400)

    if fmt == "xlsx":
        return (
            export_xlsx_bytes(sample, sheet_name="Template", columns=cols),
            f"{base}.xlsx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    return (
        export_csv_bytes(sample, columns=cols),
        f"{base}.csv",
        "text/csv; charset=utf-8",
    )


class BatchService:
    def __init__(
        self,
        dataset_repo: DatasetRepository,
        clustering_service: ClusteringService,
        association_service: AssociationService,
        max_bytes: int,
        max_rows: int,
    ) -> None:
        self.dataset_repo = dataset_repo
        self.clustering_service = clustering_service
        self.association_service = association_service
        self.max_bytes = max_bytes
        self.max_rows = max_rows

    def preview_clustering(
        self, file_bytes: bytes, filename: str, algorithms: list[str]
    ) -> dict[str, Any]:
        df = read_uploaded_table(file_bytes, filename, self.max_bytes, self.max_rows)
        missing = [c for c in CLUSTERING_TEMPLATE_COLS if c not in df.columns]
        if missing:
            raise ApiError(
                "MISSING_COLUMNS",
                f"Kolom wajib belum lengkap: {', '.join(missing)}.",
                status=422,
                details={"required": CLUSTERING_TEMPLATE_COLS, "missing": missing},
            )

        errors: list[dict[str, Any]] = []
        warnings: list[dict[str, Any]] = []
        grouped: dict[str, dict[str, Any]] = {}
        canonical_rows: list[dict[str, Any]] = []

        for row_idx, row in enumerate(df.to_dict(orient="records"), start=2):
            tid = str(row.get("transaction_id", "")).strip()
            product = str(row.get("product", "")).strip()
            raw_qty = str(row.get("quantity", "")).strip()
            raw_dt = str(row.get("date_time", "")).strip()

            if not tid:
                errors.append({"row": row_idx, "field": "transaction_id", "message": "transaction_id kosong."})
                continue
            if not product:
                errors.append({"row": row_idx, "transaction_id": tid, "field": "product", "message": "Nama produk kosong."})
                continue
            try:
                qty = parse_positive_int(raw_qty, "quantity")
            except ValueError as exc:
                errors.append({"row": row_idx, "transaction_id": tid, "field": "quantity", "message": str(exc)})
                continue
            try:
                jam_dec = parse_time_to_decimal(raw_dt)
            except ValueError as exc:
                errors.append({"row": row_idx, "transaction_id": tid, "field": "date_time", "message": str(exc)})
                continue

            canonical_rows.append(
                {
                    "transaction_id": tid,
                    "product": product,
                    "quantity": qty,
                    "jam_decimal": round(jam_dec, 6),
                }
            )

            entry = grouped.get(tid)
            if entry is None:
                grouped[tid] = {
                    "transaction_id": tid,
                    "jumlah_item": qty,
                    "jam_decimal": jam_dec,
                    "date_time_raw": raw_dt,
                    "products": [product],
                    "line_count": 1,
                }
            else:
                if abs(entry["jam_decimal"] - jam_dec) > 1e-6:
                    errors.append(
                        {
                            "row": row_idx,
                            "transaction_id": tid,
                            "field": "date_time",
                            "message": (
                                f"Waktu transaksi konflik pada ID '{tid}' "
                                f"({entry['date_time_raw']} vs {raw_dt})."
                            ),
                        }
                    )
                entry["jumlah_item"] += qty
                entry["products"].append(product)
                entry["line_count"] += 1

        # Out-of-range warning check (> 11) per Decision #3
        train_max = self.clustering_service.train_item_max
        transactions_preview: list[dict[str, Any]] = []
        for entry in grouped.values():
            if entry["jumlah_item"] > train_max:
                warnings.append(
                    {
                        "code": "OUT_OF_TRAINING_RANGE",
                        "transaction_id": entry["transaction_id"],
                        "message": (
                            f"Transaksi '{entry['transaction_id']}' memiliki jumlah_item={entry['jumlah_item']} "
                            f"(di luar rentang pelatihan 1–{train_max})."
                        ),
                    }
                )
            transactions_preview.append(
                {
                    "transaction_id": entry["transaction_id"],
                    "jumlah_item": entry["jumlah_item"],
                    "unique_items": len({p.lower() for p in entry["products"]}),
                    "jam_transaksi": entry["jam_decimal"],
                    "jam_display": format_decimal_hour(entry["jam_decimal"]),
                    "line_count": entry["line_count"],
                    "products_preview": ", ".join(entry["products"][:5]),
                    "out_of_range": entry["jumlah_item"] > train_max,
                }
            )

        failed_tids = {
            str(e.get("transaction_id"))
            for e in errors
            if e.get("transaction_id")
        }
        total_uploaded_tx = len(
            set(grouped.keys()) | failed_tids
        )
        valid_tx = sum(1 for t in transactions_preview if t["transaction_id"] not in failed_tids)
        failed_tx = total_uploaded_tx - valid_tx if total_uploaded_tx >= valid_tx else len(failed_tids)
        oor_tx = sum(1 for t in transactions_preview if t["out_of_range"])

        ready = len(errors) == 0 and len(transactions_preview) > 0
        digest = compute_preview_digest("clustering", algorithms, canonical_rows)
        return {
            "ready": ready,
            "preview_digest": digest,
            "algorithms": algorithms,
            "summary": {
                "total_rows": int(len(df)),
                "total_transactions": len(transactions_preview),
                "total_uploaded_transactions": total_uploaded_tx if total_uploaded_tx > 0 else len(transactions_preview),
                "valid_transactions": valid_tx if ready else max(0, total_uploaded_tx - max(len(failed_tids), 1 if errors else 0)),
                "failed_transactions": len(failed_tids) if failed_tids else (1 if errors and not transactions_preview else len(errors)),
                "out_of_range_count": oor_tx,
                "error_count": len(errors),
                "warning_count": len(warnings),
            },
            "sample_transactions": transactions_preview[:25],
            "errors": errors[:100],
            "warnings": warnings[:100],
        }

    def run_clustering(
        self,
        file_bytes: bytes,
        filename: str,
        algorithms: list[str],
        expected_digest: str,
    ) -> dict[str, Any]:
        preview = self.preview_clustering(file_bytes, filename, algorithms)
        if not expected_digest or expected_digest != preview["preview_digest"]:
            raise ApiError(
                "PREVIEW_DIGEST_MISMATCH",
                "File atau parameter tidak cocok dengan hasil preview terakhir. Lakukan preview ulang.",
                status=409,
                details={"expected_digest": expected_digest, "actual_digest": preview["preview_digest"]},
            )
        if not preview["ready"]:
            raise ApiError(
                "BATCH_NOT_READY",
                "File memiliki error validasi sehingga tidak dapat diproses.",
                status=422,
                details={"errors": preview["errors"]},
            )

        # Re-read and group deterministically
        df = read_uploaded_table(file_bytes, filename, self.max_bytes, self.max_rows)
        grouped: dict[str, dict[str, Any]] = {}
        for row in df.to_dict(orient="records"):
            tid = str(row["transaction_id"]).strip()
            qty = parse_positive_int(row["quantity"], "quantity")
            jam_dec = parse_time_to_decimal(row["date_time"])
            if tid not in grouped:
                grouped[tid] = {"jumlah_item": qty, "jam_decimal": jam_dec}
            else:
                grouped[tid]["jumlah_item"] += qty

        results: list[dict[str, Any]] = []
        distribution: dict[str, dict[str, int]] = {aid: {} for aid in algorithms}
        algo_cluster_stats: dict[str, dict[int, dict[str, Any]]] = {aid: {} for aid in algorithms}
        warnings_all: list[dict[str, str]] = []
        succeeded_count = 0
        failed_count = 0
        oor_count = 0

        for tid, info in grouped.items():
            pred, w = self.clustering_service.predict(
                algorithms,
                {
                    "mode": "manual",
                    "jumlah_item": info["jumlah_item"],
                    "jam_transaksi": info["jam_decimal"],
                },
            )
            warnings_all.extend([{**item, "transaction_id": tid} for item in w])
            is_oor = info["jumlah_item"] > self.clustering_service.train_item_max
            if is_oor:
                oor_count += 1
            row_out: dict[str, Any] = {
                "transaction_id": tid,
                "jumlah_item": info["jumlah_item"],
                "jam_transaksi": info["jam_decimal"],
                "jam_display": format_decimal_hour(info["jam_decimal"]),
                "out_of_range": is_oor,
                "predictions": {},
            }
            any_ready = False
            for aid in algorithms:
                res = pred["results"].get(aid, {})
                row_out["predictions"][aid] = res
                if res.get("status") == "ready":
                    any_ready = True
                    lbl = res["cluster_label"]
                    distribution[aid][lbl] = distribution[aid].get(lbl, 0) + 1
                    cid = int(res["cluster_id"])
                    if cid not in algo_cluster_stats[aid]:
                        prof = res.get("profile_summary") or {}
                        algo_cluster_stats[aid][cid] = {
                            "cluster_id": cid,
                            "cluster_label": lbl,
                            "display_label": res.get("display_label") or lbl,
                            "count": 0,
                            "characteristics": res.get("characteristics"),
                            "business_opportunity": res.get("business_opportunity"),
                            "mean_jumlah_item": prof.get("mean_jumlah_item"),
                            "mean_jam_display": prof.get("mean_jam_display"),
                        }
                    algo_cluster_stats[aid][cid]["count"] += 1
            if any_ready:
                succeeded_count += 1
            else:
                failed_count += 1
            results.append(row_out)

        total_tx = len(results)
        by_algorithm: dict[str, Any] = {}
        for aid in algorithms:
            adapter = self.clustering_service.adapters.get(aid)
            total_model_clusters = len(adapter.profiles) if adapter and adapter.profiles else 3
            dist_items = sorted(
                algo_cluster_stats[aid].values(),
                key=lambda item: (-item["count"], item["cluster_id"]),
            )
            for item in dist_items:
                item["share"] = (item["count"] / total_tx) if total_tx > 0 else 0.0
                item["percentage"] = round(item["share"] * 100.0, 1)

            if not dist_items or total_tx == 0 or succeeded_count == 0:
                dominance_type = "none"
                dominant_clusters: list[str] = []
                top_finding = "Belum terdapat transaksi yang berhasil dikelompokkan."
                opportunity: str | None = None
            else:
                max_count = max(item["count"] for item in dist_items)
                leaders = [item for item in dist_items if item["count"] == max_count]
                dominant_clusters = [item["display_label"] for item in leaders]
                if len(leaders) == 1:
                    dominance_type = "single"
                    top = leaders[0]
                    pct_str = f"{top['percentage']:.1f}".replace(".", ",")
                    count_fmt = f"{top['count']:,}".replace(",", ".")
                    total_fmt = f"{total_tx:,}".replace(",", ".")
                    top_finding = (
                        f"Sebanyak {pct_str}% transaksi yang dianalisis ({count_fmt} dari {total_fmt} transaksi) "
                        f"termasuk kelompok {top['display_label']}."
                    )
                    opportunity = (
                        top.get("business_opportunity")
                        or f"Fokuskan evaluasi strategi produk dan jadwal pada kelompok {top['display_label']}."
                    )
                elif len(leaders) == total_model_clusters and len(dist_items) == total_model_clusters:
                    dominance_type = "uniform"
                    top_finding = (
                        "Transaksi tersebar merata pada seluruh kelompok pembelian. "
                        "Belum terdapat satu pola pembelian yang paling dominan dari data yang dianalisis."
                    )
                    opportunity = (
                        "Pertimbangkan strategi penjualan yang mencakup seluruh pola pembelian dan "
                        "kumpulkan lebih banyak catatan transaksi untuk memperoleh gambaran yang lebih representatif."
                    )
                else:
                    dominance_type = "tie"
                    names = (
                        f"{dominant_clusters[0]} dan {dominant_clusters[1]}"
                        if len(dominant_clusters) == 2
                        else ", ".join(dominant_clusters[:-1]) + f", dan {dominant_clusters[-1]}"
                    )
                    count_fmt = f"{max_count:,}".replace(",", ".")
                    total_fmt = f"{total_tx:,}".replace(",", ".")
                    top_finding = (
                        f"{names} memiliki jumlah transaksi tertinggi yang sama "
                        f"(masing-masing {count_fmt} dari {total_fmt} transaksi) "
                        "dan menjadi pola pembelian utama."
                    )
                    opportunity = (
                        f"Pertimbangkan strategi penjualan yang mencakup periode {names} agar penawaran promosi "
                        "dan kesiapan stok menjangkau kedua pola tersebut."
                    )

            by_algorithm[aid] = {
                "cluster_count": len(dist_items),
                "total_model_clusters": total_model_clusters,
                "dominance_type": dominance_type,
                "dominant_clusters": dominant_clusters,
                "distribution": dist_items,
                "top_finding": top_finding,
                "opportunity": opportunity,
            }

        return {
            "preview_digest": preview["preview_digest"],
            "algorithms": algorithms,
            "total_transactions": total_tx,
            "summary": {
                "total_uploaded_transactions": total_tx,
                "succeeded": succeeded_count,
                "failed": failed_count,
                "out_of_range_count": oor_count,
            },
            "distribution": distribution,
            "by_algorithm": by_algorithm,
            "results": results,
            "warnings": warnings_all[:100],
        }

    def preview_association(
        self,
        file_bytes: bytes,
        filename: str,
        algorithms: list[str],
        min_support: float = 0.01,
        min_confidence: float = 0.30,
        min_lift: float = 1.0,
        lift_relation: str = "positive",
    ) -> dict[str, Any]:
        df = read_uploaded_table(file_bytes, filename, self.max_bytes, self.max_rows)
        missing = [c for c in ASSOCIATION_TEMPLATE_COLS if c not in df.columns]
        if missing:
            raise ApiError(
                "MISSING_COLUMNS",
                f"Kolom wajib belum lengkap: {', '.join(missing)}.",
                status=422,
                details={"required": ASSOCIATION_TEMPLATE_COLS, "missing": missing},
            )

        errors: list[dict[str, Any]] = []
        warnings: list[dict[str, Any]] = []
        baskets_preview: list[dict[str, Any]] = []
        canonical_rows: list[dict[str, Any]] = []
        seen_ids: set[str] = set()
        valid_baskets_count = 0

        for row_idx, row in enumerate(df.to_dict(orient="records"), start=2):
            tid = str(row.get("transaction_id", "")).strip()
            raw_products = str(row.get("products", "")).strip()

            if not tid:
                errors.append({"row": row_idx, "field": "transaction_id", "message": "Nomor transaksi (transaction_id) kosong."})
                continue
            if tid in seen_ids:
                errors.append({"row": row_idx, "transaction_id": tid, "field": "transaction_id", "message": f"Duplikat transaction_id '{tid}'."})
                continue
            seen_ids.add(tid)

            # Support comma or semicolon separated product list
            sep = ";" if (";" in raw_products and "," not in raw_products) else ","
            parts = [p.strip() for p in raw_products.split(sep) if p.strip()]
            if not parts:
                errors.append({"row": row_idx, "transaction_id": tid, "field": "products", "message": "Daftar produk kosong."})
                continue

            unknown_items: list[str] = []
            no_rule_items: list[str] = []
            criteria_unmet_items: list[str] = []
            valid_items: list[str] = []
            duplicate_items: list[str] = []
            seen_products_in_basket: set[str] = set()

            for p in parts:
                norm = self.dataset_repo.normalize_real_item(p) if self.dataset_repo.is_ready else None
                if norm is None:
                    unknown_items.append(p)
                else:
                    if norm.lower() in seen_products_in_basket:
                        duplicate_items.append(norm)
                    else:
                        seen_products_in_basket.add(norm.lower())
                        valid_items.append(norm)

            for norm in valid_items:
                flags = self.association_service.get_catalog_flags(
                    norm,
                    algorithms=algorithms,
                    min_support=min_support,
                    min_confidence=min_confidence,
                    min_lift=min_lift,
                    lift_relation=lift_relation,
                    basket_products=valid_items,
                )
                if flags["rule_status"] == "no_rules":
                    no_rule_items.append(norm)
                elif flags["rule_status"] == "criteria_not_met":
                    criteria_unmet_items.append(norm)

            row_notes: list[str] = []
            if unknown_items:
                errors.append(
                    {
                        "row": row_idx,
                        "transaction_id": tid,
                        "field": "products",
                        "message": (
                            f"Nama produk tidak tersedia dalam katalog yang dikenali sistem: "
                            f"{', '.join(unknown_items)}."
                        ),
                        "unknown_products": unknown_items,
                    }
                )
                row_notes.append(
                    f"Nama produk tidak tersedia dalam katalog yang dikenali sistem: {', '.join(unknown_items)}."
                )
                val_status = "error"
                val_label = "Produk tidak dikenali"
            else:
                valid_baskets_count += 1
                rec_eval = self.association_service.recommend(
                    algorithms=algorithms,
                    products=valid_items,
                    min_support=min_support,
                    min_confidence=min_confidence,
                    min_lift=min_lift,
                    lift_relation=lift_relation,
                    top_k=5,
                )
                if duplicate_items:
                    dedup_msg = f"Produk ganda di keranjang digabungkan: {', '.join(sorted(set(duplicate_items)))}."
                    warnings.append({"code": "DUPLICATE_PRODUCT_IN_BASKET", "transaction_id": tid, "message": dedup_msg})
                    row_notes.append(dedup_msg)

                if rec_eval["status"] == "matched":
                    val_status = "warning" if duplicate_items else "valid"
                    val_label = "Valid (ada catatan)" if duplicate_items else "Valid"
                    row_notes.insert(0, "Produk memiliki rekomendasi yang dapat ditawarkan.")
                else:
                    rc = rec_eval.get("reason_code")
                    if rc == "ALL_RECOMMENDED_IN_BASKET":
                        cond_msg = "Produk pelengkap yang sesuai sudah terdapat dalam transaksi."
                        warn_code = "RECOMMENDATION_ALREADY_IN_BASKET"
                    elif rc == "CRITERIA_NOT_MET":
                        cond_msg = "Pola pembelian belum memenuhi kriteria rekomendasi aktif."
                        warn_code = "CRITERIA_NOT_MET"
                    else:
                        cond_msg = "Belum tersedia pola rekomendasi untuk produk atau kombinasi ini."
                        warn_code = "ITEMS_WITHOUT_RULES"
                    warnings.append({"code": warn_code, "transaction_id": tid, "message": cond_msg})
                    row_notes.insert(0, cond_msg)
                    val_status = "warning"
                    val_label = "Valid (ada catatan)"

            canonical_rows.append(
                {
                    "transaction_id": tid,
                    "products": sorted({p.lower() for p in parts}),
                    "criteria": [min_support, min_confidence, min_lift, lift_relation],
                }
            )
            baskets_preview.append(
                {
                    "transaction_id": tid,
                    "products": valid_items if not unknown_items else parts,
                    "unknown_products": unknown_items,
                    "no_rule_products": no_rule_items,
                    "criteria_unmet_products": criteria_unmet_items,
                    "validation_status": val_status,
                    "validation_label": val_label,
                    "note": " ".join(row_notes) if row_notes else "Siap dianalisis.",
                }
            )

        ready = len(errors) == 0 and len(baskets_preview) > 0
        digest = compute_preview_digest("association", algorithms, canonical_rows)
        return {
            "ready": ready,
            "preview_digest": digest,
            "algorithms": algorithms,
            "effective_criteria": {
                "min_support": min_support,
                "min_confidence": min_confidence,
                "min_lift": min_lift,
                "lift_relation": lift_relation,
            },
            "file_limits": {
                "max_bytes": self.max_bytes,
                "max_mb": self.max_bytes // (1024 * 1024),
                "max_rows": self.max_rows,
            },
            "summary": {
                "total_rows": int(len(df)),
                "total_baskets": len(baskets_preview),
                "valid_baskets": valid_baskets_count,
                "error_count": len(errors),
                "warning_count": len(warnings),
            },
            "sample_baskets": baskets_preview[:50],
            "errors": errors[:100],
            "warnings": warnings[:100],
        }

    def run_association(
        self,
        file_bytes: bytes,
        filename: str,
        algorithms: list[str],
        expected_digest: str,
        min_support: float = 0.01,
        min_confidence: float = 0.30,
        min_lift: float = 1.0,
        lift_relation: str = "positive",
        top_k: int = 5,
    ) -> dict[str, Any]:
        preview = self.preview_association(
            file_bytes,
            filename,
            algorithms,
            min_support=min_support,
            min_confidence=min_confidence,
            min_lift=min_lift,
            lift_relation=lift_relation,
        )
        if not expected_digest or expected_digest != preview["preview_digest"]:
            raise ApiError(
                "PREVIEW_DIGEST_MISMATCH",
                "File atau parameter tidak cocok dengan hasil preview terakhir. Lakukan preview ulang.",
                status=409,
                details={"expected_digest": expected_digest, "actual_digest": preview["preview_digest"]},
            )
        if not preview["ready"]:
            raise ApiError(
                "BATCH_NOT_READY",
                "File memiliki error validasi (produk tidak dikenali/kosong/duplikat).",
                status=422,
                details={"errors": preview["errors"]},
            )

        df = read_uploaded_table(file_bytes, filename, self.max_bytes, self.max_rows)
        results: list[dict[str, Any]] = []
        matched_count = 0
        no_match_count = 0
        product_rec_counts: dict[str, int] = {}

        for row in df.to_dict(orient="records"):
            tid = str(row["transaction_id"]).strip()
            raw_products = str(row["products"]).strip()
            sep = ";" if (";" in raw_products and "," not in raw_products) else ","
            parts = [p.strip() for p in raw_products.split(sep) if p.strip()]
            rec = self.association_service.recommend(
                algorithms=algorithms,
                products=parts,
                min_support=min_support,
                min_confidence=min_confidence,
                min_lift=min_lift,
                lift_relation=lift_relation,
                top_k=top_k,
            )
            if rec["status"] == "matched":
                matched_count += 1
                seen_for_tx: set[str] = set()
                for item in rec["recommendations"]:
                    pname = item["product"]
                    if pname not in seen_for_tx:
                        seen_for_tx.add(pname)
                        product_rec_counts[pname] = product_rec_counts.get(pname, 0) + 1
            else:
                no_match_count += 1
            results.append(
                {
                    "transaction_id": tid,
                    "input_products": rec["input_products"],
                    "status": rec["status"],
                    "reason_code": rec.get("reason_code"),
                    "reason": rec["reason"],
                    "recommendations": rec["recommendations"],
                }
            )

        total_baskets = len(results)
        match_rate = (matched_count / total_baskets) if total_baskets > 0 else 0.0
        top_products = [
            {"product": k, "basket_count": v, "share": (v / total_baskets) if total_baskets > 0 else 0.0}
            for k, v in sorted(product_rec_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ]
        top_product = top_products[0]["product"] if top_products else None

        total_baskets_fmt = f"{total_baskets:,}".replace(",", ".")
        matched_fmt = f"{matched_count:,}".replace(",", ".")
        if matched_count > 0 and top_product:
            match_pct = f"{match_rate * 100:.1f}".replace(".", ",")
            top_cnt_fmt = f"{top_products[0]['basket_count']:,}".replace(",", ".")
            top_finding = (
                f"Dari {total_baskets_fmt} transaksi yang dianalisis, {matched_fmt} transaksi ({match_pct}%) "
                f"memiliki rekomendasi produk tambahan. {top_product} menjadi produk yang paling sering direkomendasikan "
                f"(muncul pada {top_cnt_fmt} transaksi)."
            )
            opportunity = (
                f"Pertimbangkan menempatkan {top_product} atau produk pelengkap hasil rekomendasi pada area kasir "
                f"atau sebagai opsi penawaran tambahan saat pelanggan berbelanja produk pemicu, sesuai ketersediaan stok."
            )
        else:
            top_finding = (
                f"Dari {total_baskets_fmt} transaksi yang dianalisis, belum ada transaksi yang memperoleh "
                "rekomendasi produk tambahan berdasarkan kriteria hubungan positif yang digunakan."
            )
            opportunity = (
                "Coba eksplorasi submenu Pola Pembelian Produk atau Ide Paket & Bundling untuk melihat "
                "kombinasi produk yang tersedia pada riwayat penjualan."
            )

        return {
            "preview_digest": preview["preview_digest"],
            "algorithms": algorithms,
            "effective_criteria": preview["effective_criteria"],
            "summary": {
                "total_baskets": total_baskets,
                "matched": matched_count,
                "no_match": no_match_count,
                "match_rate": match_rate,
                "top_recommended_product": top_product,
                "top_recommended_products": top_products,
                "top_finding": top_finding,
                "business_opportunity": opportunity,
            },
            "results": results,
        }

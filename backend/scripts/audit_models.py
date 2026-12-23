"""Read-only Tahap 0 audit for Bakalytics artifacts and dataset.

Outputs verified JSON metrics without modifying any file in model/ or docs/.
"""

from __future__ import annotations

import ast
import hashlib
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import (
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)


REPO_ROOT = Path(__file__).resolve().parents[2]
MODEL_ROOT = REPO_ROOT / "model"
DATASET_PATH = MODEL_ROOT / "dataset" / "bakery_sales_revised.csv"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_frozenset_str(raw: str) -> frozenset[str]:
    text = str(raw).strip()
    if text.startswith("frozenset(") and text.endswith(")"):
        inner = text[len("frozenset(") : -1]
        parsed = ast.literal_eval(inner)
        if not isinstance(parsed, (set, frozenset, list, tuple)):
            raise ValueError(f"Unexpected inner type: {type(parsed)}")
        return frozenset(str(x).strip() for x in parsed)
    raise ValueError(f"Unexpected frozenset format: {text!r}")


def parse_eclat_itemset(raw: str) -> frozenset[str]:
    return frozenset(x.strip() for x in str(raw).split(",") if x.strip())


def main() -> None:
    artifact_files = sorted(
        p for p in MODEL_ROOT.rglob("*") if p.is_file()
    )
    hashes = {
        str(p.relative_to(REPO_ROOT)).replace("\\", "/"): {
            "bytes": p.stat().st_size,
            "sha256": sha256_file(p),
        }
        for p in artifact_files
    }

    km_scaler = joblib.load(MODEL_ROOT / "kmeans_models" / "scaler.joblib")
    km_model = joblib.load(MODEL_ROOT / "kmeans_models" / "kmeans.joblib")
    ah_scaler = joblib.load(MODEL_ROOT / "agglomerative_models" / "scaler.joblib")
    ah_model = joblib.load(MODEL_ROOT / "agglomerative_models" / "agglomerative.joblib")
    ah_ref = joblib.load(MODEL_ROOT / "agglomerative_models" / "agglo_reference.joblib")

    x_scaled = np.asarray(ah_ref["X_scaled"], dtype=np.float64)
    ah_labels = np.asarray(ah_ref["labels"], dtype=np.int64)
    ah_centers_scaled = np.asarray(ah_ref["cluster_centers_scaled"], dtype=np.float64)
    km_labels = np.asarray(km_model.labels_, dtype=np.int64)
    km_centers_scaled = np.asarray(km_model.cluster_centers_, dtype=np.float64)

    # Verify scaler equality & inverse transform
    scaler_identical = (
        np.array_equal(km_scaler.mean_, ah_scaler.mean_)
        and np.array_equal(km_scaler.scale_, ah_scaler.scale_)
    )
    x_raw = km_scaler.inverse_transform(x_scaled)

    # Verify dataset alignment
    df = pd.read_csv(DATASET_PATH, dtype={"Transaction": str})
    df["dt"] = pd.to_datetime(df["date_time"], format="%m/%d/%Y %H:%M")
    df["jam_decimal"] = df["dt"].dt.hour + df["dt"].dt.minute / 60.0
    df["tx_num"] = df["Transaction"].astype(int)

    tx = (
        df.groupby(["tx_num", "Transaction"], as_index=False)
        .agg(
            jumlah_item=("Item", "size"),
            unique_items=("Item", "nunique"),
            jam_transaksi=("jam_decimal", "first"),
            jam_nunique=("jam_decimal", "nunique"),
            period_day=("period_day", "first"),
            weekday_weekend=("weekday_weekend", "first"),
            date_time=("date_time", "first"),
            items=("Item", list),
        )
        .sort_values("tx_num")
        .reset_index(drop=True)
    )

    tx_features = tx[["jumlah_item", "jam_transaksi"]].to_numpy(dtype=np.float64)
    max_align_diff_item = float(np.max(np.abs(tx_features[:, 0] - x_raw[:, 0])))
    max_align_diff_hour = float(np.max(np.abs(tx_features[:, 1] - x_raw[:, 1])))
    aligned_1to1 = max_align_diff_item < 1e-9 and max_align_diff_hour < 1e-9

    # Clustering metrics
    km_metrics = {
        "inertia": float(km_model.inertia_),
        "n_iter": int(km_model.n_iter_),
        "silhouette": float(silhouette_score(x_scaled, km_labels)),
        "davies_bouldin": float(davies_bouldin_score(x_scaled, km_labels)),
        "calinski_harabasz": float(calinski_harabasz_score(x_scaled, km_labels)),
    }
    ah_metrics = {
        "silhouette": float(silhouette_score(x_scaled, ah_labels)),
        "davies_bouldin": float(davies_bouldin_score(x_scaled, ah_labels)),
        "calinski_harabasz": float(calinski_harabasz_score(x_scaled, ah_labels)),
    }

    # Profiles
    def build_profiles(labels: np.ndarray, centers_scaled: np.ndarray) -> list[dict]:
        centers_raw = km_scaler.inverse_transform(centers_scaled)
        out = []
        total = len(labels)
        for cid in sorted(np.unique(labels).tolist()):
            mask = labels == cid
            entry = {
                "cluster_id": int(cid),
                "count": int(mask.sum()),
                "share": float(mask.sum() / total),
                "center_jumlah_item": float(centers_raw[cid, 0]),
                "center_jam_transaksi": float(centers_raw[cid, 1]),
                "mean_jumlah_item": float(x_raw[mask, 0].mean()),
                "mean_jam_transaksi": float(x_raw[mask, 1].mean()),
                "min_jumlah_item": int(round(float(x_raw[mask, 0].min()))),
                "max_jumlah_item": int(round(float(x_raw[mask, 0].max()))),
                "min_jam_transaksi": float(x_raw[mask, 1].min()),
                "max_jam_transaksi": float(x_raw[mask, 1].max()),
            }
            if aligned_1to1:
                sub = tx.loc[mask]
                entry["mean_unique_items"] = float(sub["unique_items"].mean())
                entry["weekend_share"] = float((sub["weekday_weekend"] == "weekend").mean())
                p_counts = sub["period_day"].value_counts(normalize=True).to_dict()
                entry["period_day_share"] = {
                    p: float(p_counts.get(p, 0.0))
                    for p in ("morning", "afternoon", "evening", "night")
                }
                entry["sample_transactions"] = [
                    {
                        "transaction_id": str(row.Transaction),
                        "date_time": str(row.date_time),
                        "jumlah_item": int(row.jumlah_item),
                        "items": list(row.items),
                    }
                    for row in sub.head(3).itertuples()
                ]
            out.append(entry)
        return out

    km_profiles = build_profiles(km_labels, km_centers_scaled)
    ah_profiles = build_profiles(ah_labels, ah_centers_scaled)

    # Cross-tab
    crosstab = pd.crosstab(
        pd.Series(km_labels, name="kmeans"),
        pd.Series(ah_labels, name="agglomerative"),
    ).to_dict(orient="index")

    # Verify AH inertia/labels parity with estimator
    ah_labels_match = bool(np.array_equal(ah_labels, ah_model.labels_))
    km_pred_check = km_model.predict(x_scaled)
    km_labels_match = bool(np.array_equal(km_labels, km_pred_check))

    # Association checks
    eclat_is = pd.read_csv(MODEL_ROOT / "eclat" / "eclat_frequent_itemsets.csv")
    eclat_rules = pd.read_csv(MODEL_ROOT / "eclat" / "eclat_rules.csv")
    fp_is = pd.read_csv(MODEL_ROOT / "fpgrowth" / "fpgrowth_frequent_itemsets.csv")
    fp_rules = pd.read_csv(MODEL_ROOT / "fpgrowth" / "fpgrowth_rules.csv")

    eclat_is_map = {
        parse_eclat_itemset(r.items): float(r.support)
        for r in eclat_is.itertuples()
    }
    fp_is_map = {
        parse_frozenset_str(r.itemsets): float(r.support)
        for r in fp_is.itertuples()
    }
    is_keys_equal = set(eclat_is_map) == set(fp_is_map)
    is_max_support_diff = (
        max(abs(eclat_is_map[k] - fp_is_map[k]) for k in eclat_is_map)
        if is_keys_equal
        else None
    )

    eclat_rule_map = {
        (parse_eclat_itemset(r.antecedents_text), parse_eclat_itemset(r.consequents_text)): (
            float(r.support),
            float(r.confidence),
            float(r.lift),
        )
        for r in eclat_rules.itertuples()
    }
    fp_rule_map = {
        (parse_frozenset_str(r.antecedents), parse_frozenset_str(r.consequents)): (
            float(r.support),
            float(r.confidence),
            float(r.lift),
        )
        for r in fp_rules.itertuples()
    }
    rules_keys_equal = set(eclat_rule_map) == set(fp_rule_map)
    rule_diffs = {
        "support": max(abs(eclat_rule_map[k][0] - fp_rule_map[k][0]) for k in eclat_rule_map),
        "confidence": max(abs(eclat_rule_map[k][1] - fp_rule_map[k][1]) for k in eclat_rule_map),
        "lift": max(abs(eclat_rule_map[k][2] - fp_rule_map[k][2]) for k in eclat_rule_map),
    } if rules_keys_equal else None

    real_items = sorted(df.loc[df["Item"] != "Adjustment", "Item"].unique().tolist())
    frequent_k1 = sorted({next(iter(k)) for k in eclat_is_map if len(k) == 1})
    rule_antecedent_items = sorted({it for ant, _ in eclat_rule_map for it in ant})
    rule_all_items = sorted(
        {it for ant, cons in eclat_rule_map for it in (ant | cons)}
    )
    no_rule_frequent = sorted(set(frequent_k1) - set(rule_antecedent_items))

    fp_lifts = [v[2] for v in fp_rule_map.values()]
    size_counts = {
        str(k): sum(1 for s in eclat_is_map if len(s) == k)
        for k in sorted({len(s) for s in eclat_is_map})
    }

    report = {
        "hashes": hashes,
        "dataset": {
            "path": str(DATASET_PATH.relative_to(REPO_ROOT)).replace("\\", "/"),
            "rows": int(len(df)),
            "unique_transactions_all": int(df["Transaction"].nunique()),
            "unique_transactions_no_adjustment": int(
                df.loc[df["Item"] != "Adjustment", "Transaction"].nunique()
            ),
            "unique_items_all": int(df["Item"].nunique()),
            "unique_items_no_adjustment": int(len(real_items)),
            "nulls": int(df[["Transaction", "Item", "date_time", "period_day", "weekday_weekend"]].isna().sum().sum()),
            "duplicate_tx_item_pairs": int(df.duplicated(subset=["Transaction", "Item"]).sum()),
            "tx_with_multiple_timestamps": int((tx["jam_nunique"] > 1).sum()),
            "date_min": str(df["dt"].min()),
            "date_max": str(df["dt"].max()),
            "jumlah_item_min": int(tx["jumlah_item"].min()),
            "jumlah_item_max": int(tx["jumlah_item"].max()),
            "jam_decimal_min": float(tx["jam_transaksi"].min()),
            "jam_decimal_max": float(tx["jam_transaksi"].max()),
        },
        "sklearn_versions": {
            "km_scaler": getattr(km_scaler, "_sklearn_version", None),
            "km_model": getattr(km_model, "_sklearn_version", None),
            "ah_scaler": getattr(ah_scaler, "_sklearn_version", None),
            "ah_model": getattr(ah_model, "_sklearn_version", None),
        },
        "scaler_identical": scaler_identical,
        "scaler_params": {
            "feature_names_in": [str(x) for x in km_scaler.feature_names_in_],
            "n_samples_seen": int(km_scaler.n_samples_seen_),
            "mean": [float(x) for x in km_scaler.mean_],
            "var": [float(x) for x in km_scaler.var_],
            "scale": [float(x) for x in km_scaler.scale_],
        },
        "alignment_1to1_with_dataset": aligned_1to1,
        "max_align_diff_item": max_align_diff_item,
        "max_align_diff_hour": max_align_diff_hour,
        "ah_labels_match_estimator": ah_labels_match,
        "km_labels_match_predict": km_labels_match,
        "kmeans_params": km_model.get_params(),
        "agglomerative_params": ah_model.get_params(),
        "kmeans_metrics": km_metrics,
        "agglomerative_metrics": ah_metrics,
        "kmeans_profiles": km_profiles,
        "agglomerative_profiles": ah_profiles,
        "crosstab_km_vs_ah": {str(k): {str(ck): int(cv) for ck, cv in v.items()} for k, v in crosstab.items()},
        "association": {
            "eclat_itemsets": int(len(eclat_is)),
            "fpgrowth_itemsets": int(len(fp_is)),
            "itemset_size_counts": size_counts,
            "itemset_keys_equal": is_keys_equal,
            "itemset_max_support_diff": is_max_support_diff,
            "eclat_rules": int(len(eclat_rules)),
            "fpgrowth_rules": int(len(fp_rules)),
            "rule_keys_equal": rules_keys_equal,
            "rule_max_diffs": rule_diffs,
            "fpgrowth_lift_min": float(min(fp_lifts)),
            "fpgrowth_lift_max": float(max(fp_lifts)),
            "fpgrowth_rules_lift_ge_1_2": int(sum(1 for x in fp_lifts if x >= 1.2)),
            "fpgrowth_rules_lift_gt_1": int(sum(1 for x in fp_lifts if x > 1.0)),
            "fpgrowth_rules_lift_lt_1": int(sum(1 for x in fp_lifts if x < 1.0)),
            "frequent_k1_count": int(len(frequent_k1)),
            "rule_antecedent_item_count": int(len(rule_antecedent_items)),
            "rule_any_item_count": int(len(rule_all_items)),
            "frequent_items_without_antecedent_rule": no_rule_frequent,
            "real_items_not_frequent_count": int(len(real_items) - len(frequent_k1)),
            "eclat_columns": list(eclat_rules.columns),
            "fpgrowth_columns": list(fp_rules.columns),
        },
    }

    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

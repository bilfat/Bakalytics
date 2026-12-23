"""Build backend/config/model_schema.json and docs/MODEL_AUDIT.md from audit_output.json + 4 verified notebooks."""

from __future__ import annotations

import json
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[2]
AUDIT_JSON = REPO_ROOT / "backend" / "scripts" / "audit_output.json"


def _fmt_hour(hour_dec: float) -> str:
    total = int(round(hour_dec * 60)) % (24 * 60)
    hh, mm = divmod(total, 60)
    return f"{hh:02d}:{mm:02d}"


def _enrich(profiles: list[dict], labels: dict[str, str], is_ah: bool) -> list[dict]:
    out = []
    for p in profiles:
        cid = str(p["cluster_id"])
        hhmm = _fmt_hour(p["mean_jam_transaksi"])
        summary = (
            f"Rata-rata {p['mean_jumlah_item']:.2f} item ({p['mean_unique_items']:.2f} jenis unik), "
            f"sekitar pukul {hhmm}, akhir pekan {p['weekend_share'] * 100:.1f}%."
        ).replace(".", ",")
        out.append(
            {
                **p,
                "label": labels[cid],
                "mean_jam_display": hhmm,
                "stats_summary": summary,
                "label_source": "model_original_id" if is_ah else "audit_corrected_mapping",
            }
        )
    return out


def main() -> None:
    audit = json.loads(AUDIT_JSON.read_text(encoding="utf-8-sig"))

    km_labels = {
        "0": "Pagi item sedikit",
        "1": "Sore item sedikit",
        "2": "Siang item banyak",
    }
    km_display_labels = {
        "0": "Pembelian Pagi Hari",
        "1": "Pembelian Sore Hari",
        "2": "Pembelian Lebih Banyak di Siang Hari",
    }
    ah_labels = {
        "0": "Cluster 0",
        "1": "Cluster 1",
        "2": "Cluster 2",
    }
    ah_display_labels = {
        "0": "Pembelian Lebih Banyak di Siang Hari",
        "1": "Pembelian Ringan Siang–Sore Hari",
        "2": "Pembelian Ringan Pagi Hari",
    }

    km_copy = {
        "0": {
            "characteristics": (
                "Kelompok transaksi ini didominasi pembelian dengan jumlah produk relatif rendah "
                "pada pagi hari (80,6% terjadi di pagi hari, rata-rata 1,63 produk sekitar pukul 10:45)."
            ),
            "business_opportunity": (
                "Pertimbangkan menguji paket sarapan atau penawaran produk pendamping untuk "
                "meningkatkan jumlah pembelian."
            ),
            "meaning": (
                "Waktu pembelian dan jumlah produk pada transaksi ini menyerupai karakteristik "
                "kelompok pembelian pagi hari dari data historis The Bread Basket."
            ),
        },
        "1": {
            "characteristics": (
                "Transaksi dalam kelompok ini cenderung terjadi pada sore hari dengan jumlah "
                "pembelian relatif rendah (92,4% di siang–sore, rata-rata 1,65 produk sekitar pukul 15:03)."
            ),
            "business_opportunity": (
                "Pertimbangkan penawaran camilan atau paket minuman sore hari untuk mendorong "
                "pembelian tambahan."
            ),
            "meaning": (
                "Waktu pembelian dan jumlah produk pada transaksi ini menyerupai karakteristik "
                "kelompok pembelian sore hari yang umumnya membeli 1–2 produk."
            ),
        },
        "2": {
            "characteristics": (
                "Kelompok transaksi ini memiliki rata-rata jumlah produk yang lebih tinggi dibandingkan "
                "dua kelompok lainnya (rata-rata 4,15 produk sekitar pukul 13:02, dengan 42,8% terjadi di akhir pekan)."
            ),
            "business_opportunity": (
                "Pertimbangkan menguji paket pembelian beberapa produk sekaligus serta mempersiapkan "
                "ketersediaan produk pada periode tersebut."
            ),
            "meaning": (
                "Jumlah produk yang dibeli lebih banyak daripada rata-rata transaksi harian dan "
                "menyerupai pola pembelian besar di sekitar jam makan siang atau akhir pekan."
            ),
        },
    }

    ah_copy = {
        "0": {
            "characteristics": (
                "Kelompok ini mencakup transaksi berjumlah produk banyak menjelang hingga siang hari "
                "(rata-rata 4,09 produk sekitar pukul 12:15, dengan porsi akhir pekan tertinggi sebesar 43,2%)."
            ),
            "business_opportunity": (
                "Pertimbangkan paket keluarga atau bundling beberapa roti sekaligus dan pastikan stok "
                "produk favorit cukup menjelang siang serta akhir pekan."
            ),
            "meaning": (
                "Transaksi ini paling dekat dengan pola historis pembelian berukuran besar "
                "(3–11 produk) yang sering terjadi menjelang siang hari."
            ),
        },
        "1": {
            "characteristics": (
                "Kelompok terbesar ini didominasi pembelian ringan pada siang hingga sore hari "
                "(rata-rata 1,72 produk sekitar pukul 14:14, hampir seluruhnya di siang–sore hari)."
            ),
            "business_opportunity": (
                "Cocok untuk uji coba promo minuman dan roti ringan siang–sore hari guna menambah "
                "jumlah item per struk."
            ),
            "meaning": (
                "Transaksi ini menyerupai mayoritas pembelian ringan siang–sore hari pada data "
                "historis The Bread Basket (rata-rata 1–2 produk)."
            ),
        },
        "2": {
            "characteristics": (
                "Seluruh transaksi dalam kelompok ini terjadi pada pagi hari dengan keranjang kecil "
                "(100% pagi hari, rata-rata 1,45 produk sekitar pukul 10:13)."
            ),
            "business_opportunity": (
                "Pertimbangkan penawaran kombo kopi dan roti pagi hari yang cepat disiapkan untuk "
                "pelanggan pagi."
            ),
            "meaning": (
                "Transaksi ini paling mirip dengan pola pembelian cepat pagi hari yang umumnya "
                "hanya membeli satu hingga dua produk."
            ),
        },
    }

    def _enrich_with_copy(profiles: list[dict], labels: dict[str, str], display_labels: dict[str, str], copy_map: dict[str, dict], is_ah: bool) -> list[dict]:
        enriched = _enrich(profiles, labels, is_ah=is_ah)
        for item in enriched:
            cid = str(item["cluster_id"])
            item["display_label"] = display_labels[cid]
            item["characteristics"] = copy_map[cid]["characteristics"]
            item["business_opportunity"] = copy_map[cid]["business_opportunity"]
            item["meaning"] = copy_map[cid]["meaning"]
        return enriched

    km_profiles = _enrich_with_copy(audit["kmeans_profiles"], km_labels, km_display_labels, km_copy, is_ah=False)
    ah_profiles = _enrich_with_copy(audit["agglomerative_profiles"], ah_labels, ah_display_labels, ah_copy, is_ah=True)

    # Verified from model/kmeans_models/KMeans.ipynb Cell 38
    km_k_eval = [
        {"k": 2, "inertia": 12038.121, "silhouette": 0.373, "davies_bouldin": 1.148, "calinski_harabasz": 5417.796},
        {"k": 3, "inertia": 7161.282, "silhouette": 0.419, "davies_bouldin": 0.820, "calinski_harabasz": 7774.862},
        {"k": 4, "inertia": 5685.438, "silhouette": 0.415, "davies_bouldin": 0.864, "calinski_harabasz": 7346.652},
        {"k": 5, "inertia": 4592.944, "silhouette": 0.373, "davies_bouldin": 0.926, "calinski_harabasz": 7382.583},
        {"k": 6, "inertia": 3697.684, "silhouette": 0.396, "davies_bouldin": 0.848, "calinski_harabasz": 7793.773},
        {"k": 7, "inertia": 3278.909, "silhouette": 0.363, "davies_bouldin": 0.930, "calinski_harabasz": 7524.386},
        {"k": 8, "inertia": 2922.047, "silhouette": 0.386, "davies_bouldin": 0.866, "calinski_harabasz": 7401.407},
        {"k": 9, "inertia": 2576.244, "silhouette": 0.415, "davies_bouldin": 0.842, "calinski_harabasz": 7503.321},
    ]

    # Verified from model/agglomerative_models/HAC.ipynb Cell 39 & Cell 46
    ah_k_eval = [
        {"k": 2, "silhouette": 0.377, "davies_bouldin": 1.114, "calinski_harabasz": 4332.907},
        {"k": 3, "silhouette": 0.363, "davies_bouldin": 0.914, "calinski_harabasz": 6338.589},
        {"k": 4, "silhouette": 0.371, "davies_bouldin": 0.847, "calinski_harabasz": 6030.393},
        {"k": 5, "silhouette": 0.348, "davies_bouldin": 0.994, "calinski_harabasz": 6661.855},
        {"k": 6, "silhouette": 0.345, "davies_bouldin": 0.857, "calinski_harabasz": 6532.859},
        {"k": 7, "silhouette": 0.371, "davies_bouldin": 0.846, "calinski_harabasz": 6371.225},
        {"k": 8, "silhouette": 0.360, "davies_bouldin": 0.932, "calinski_harabasz": 6277.231},
        {"k": 9, "silhouette": 0.369, "davies_bouldin": 0.863, "calinski_harabasz": 6390.929},
    ]
    ah_linkage_comparison = [
        {"linkage": "single", "silhouette": 0.619, "davies_bouldin": 0.240, "calinski_harabasz": 52.856, "cluster_sizes": [9460, 1, 4]},
        {"linkage": "complete", "silhouette": 0.328, "davies_bouldin": 0.865, "calinski_harabasz": 3775.068, "cluster_sizes": [6985, 443, 2037]},
        {"linkage": "average", "silhouette": 0.591, "davies_bouldin": 0.368, "calinski_harabasz": 163.201, "cluster_sizes": [9442, 22, 1]},
        {"linkage": "ward", "silhouette": 0.363, "davies_bouldin": 0.914, "calinski_harabasz": 6338.589, "cluster_sizes": [2090, 4662, 2713]},
    ]

    approved_decisions = [
        "1. Batch clustering memakai format line-item (transaction_id, product, quantity, date_time), dikelompokkan per transaction_id dengan feature engineering identik (jumlah_item = sum(quantity), jam_transaksi = hour + minute/60).",
        "2. Katalog asosiasi menampilkan seluruh 93 produk asli terverifikasi tanpa Adjustment dengan penanda ketersediaan aturan; produk valid tanpa aturan tetap diproses; keranjang campuran tetap mengembalikan rekomendasi dari produk yang punya aturan; produk asing/typo ditandai error pada preview.",
        "3. Input jumlah_item > 11 tetap diproses dengan peringatan bahwa transaksi berada di luar rentang data pelatihan (1–11).",
        "4. Nama cluster AH dipertahankan sesuai label asli model (Cluster 0, Cluster 1, Cluster 2) dengan interpretasi berbasis statistik aktual setiap cluster.",
        "5. Verifikasi memakai keempat notebook asli dan seluruh artefak model/dataset yang tersedia; tidak melakukan training ulang atau mengganti artefak tanpa persetujuan.",
        "6. Seluruh temuan dan hasil verifikasi didokumentasikan di docs/MODEL_AUDIT.md.",
    ]

    # Only genuinely unverified items remain after inspecting all 4 notebooks
    unverified_items = [
        "Benchmark runtime mining untuk ECLAT tidak tercatat pada notebook ECLAT (hanya FP-Growth yang mencatat waktu eksekusi mining 0,0996 detik).",
        "Dokumen docs/Pekan12-ClusteringDeployment-Compress.pdf tidak berada di dalam workspace repo; agglo_reference.joblib dibuat terpisah pada tahap packaging deployment (HAC.ipynb hanya menyimpan estimator dan scaler).",
    ]

    schema = {
        "schema_version": "1.1.0",
        "audit_date": "2026-12-24",
        "dataset": audit["dataset"],
        "approved_decisions": approved_decisions,
        "clustering": {
            "features": {
                "jumlah_item": {
                    "train_min": 1,
                    "train_max": 11,
                    "warn_above": 11,
                    "definition": "total_line_item_quantity_per_transaction",
                },
                "jam_transaksi": {
                    "format": "HH:MM",
                    "min": "00:00",
                    "max": "23:59",
                    "definition": "hour + minute / 60.0",
                },
            },
            "shared_preprocessing": {
                "scaler": "StandardScaler",
                "scaler_identical_across_models": audit["scaler_identical"],
                "alignment_1to1_with_dataset": audit["alignment_1to1_with_dataset"],
                "max_align_diff_item": audit["max_align_diff_item"],
                "max_align_diff_hour": audit["max_align_diff_hour"],
                "params": audit["scaler_params"],
            },
            "crosstab_km_vs_ah": audit["crosstab_km_vs_ah"],
            "models": {
                "kmeans": {
                    "dir": "kmeans_models",
                    "scaler_file": "scaler.joblib",
                    "model_file": "kmeans.joblib",
                    "notebook_file": "KMeans.ipynb",
                    "display_name": "K-Means",
                    "features": ["jumlah_item", "jam_transaksi"],
                    "inference_strategy": "kmeans_centroid",
                    "cluster_labels": km_labels,
                    "display_labels": km_display_labels,
                    "label_correction_note": (
                        "Terbukti oleh KMeans.ipynb Cell 56: Cluster 0 = pagi item sedikit (1,63 item, 10:45), "
                        "Cluster 1 = sore item sedikit (1,65 item, 15:02), Cluster 2 = siang/banyak item (4,15 item, 13:02). "
                        "Indeks 1 dan 2 di model/kmeans_models/metadata.json tertukar dan dikoreksi di config backend tanpa mengubah file asli."
                    ),
                    "params": audit["kmeans_params"],
                    "metrics": audit["kmeans_metrics"],
                    "k_evaluation": km_k_eval,
                    "profiles": km_profiles,
                },
                "agglomerative": {
                    "dir": "agglomerative_models",
                    "scaler_file": "scaler.joblib",
                    "model_file": "agglomerative.joblib",
                    "reference_file": "agglo_reference.joblib",
                    "notebook_file": "HAC.ipynb",
                    "display_name": "Agglomerative Hierarchical",
                    "features": ["jumlah_item", "jam_transaksi"],
                    "inference_strategy": "nearest_neighbor_reference",
                    "cluster_labels": ah_labels,
                    "display_labels": ah_display_labels,
                    "label_correction_note": (
                        "Nama cluster dipertahankan sesuai ID asli model (Cluster 0, Cluster 1, Cluster 2) "
                        "dengan interpretasi karakteristik statistik dari HAC.ipynb Cell 53–57."
                    ),
                    "params": audit["agglomerative_params"],
                    "metrics": audit["agglomerative_metrics"],
                    "k_evaluation": ah_k_eval,
                    "linkage_comparison": ah_linkage_comparison,
                    "dendrogram_cuts": [
                        {"distance": 100, "clusters": 2},
                        {"distance": 60, "clusters": 3},
                    ],
                    "profiles": ah_profiles,
                },
            },
            "verification_notes": [
                "KMeans.ipynb dan HAC.ipynb memakai preprocessing identik (groupby Transaction -> size & hour + minute/60, N=9.465) dan StandardScaler identik byte-per-byte.",
                "Alignment 1-to-1 antara X_scaled dan bakery_sales_revised.csv terverifikasi (max diff < 4e-15).",
                "Ward dipilih pada HAC.ipynb Cell 46 karena ukuran cluster seimbang [2.090, 4.662, 2.713] dan CHI tertinggi (6.338,59), dibanding single/average yang memisahkan pencilan.",
                "Input jumlah_item > 11 tetap diproses dengan peringatan out-of-range (rentang pelatihan 1–11).",
            ],
        },
        "association": {
            "methods": {
                "eclat": {
                    "dir": "eclat",
                    "itemsets_file": "eclat_frequent_itemsets.csv",
                    "rules_file": "eclat_rules.csv",
                    "notebook_file": "docs/ECLAT_Muhammad_Nabil_Al_Fatih.ipynb",
                    "label": "ECLAT",
                    "total_transactions": 9464,
                    "unique_items": 93,
                    "min_support": 0.01,
                    "min_confidence": 0.30,
                    "max_len": 3,
                    "execution_time_seconds": None,
                    "metadata_caveat": (
                        "Baris 'Adjustment' dikecualikan sehingga denominator N=9.464 (93 item). "
                        "Waktu eksekusi mining tidak dicatat pada notebook ECLAT."
                    ),
                },
                "fpgrowth": {
                    "dir": "fpgrowth",
                    "itemsets_file": "fpgrowth_frequent_itemsets.csv",
                    "rules_file": "fpgrowth_rules.csv",
                    "notebook_file": "model/fpgrowth/FpGrowth.ipynb",
                    "label": "FP-Growth",
                    "total_transactions": 9465,
                    "unique_items": 94,
                    "min_support": 0.01,
                    "min_confidence": 0.30,
                    "max_len": 3,
                    "execution_time_seconds": 0.0996,
                    "metadata_caveat": (
                        "Terverifikasi di FpGrowth.ipynb Cell 35–46: Cell 38 membuat subset strong_rules (lift ≥ 1,2, 2 aturan), "
                        "namun Cell 46 mengekspor seluruh 19 aturan (lift 0,7308–1,4724) sambil menulis min_lift=1.2 ke metadata.json. "
                        "Seluruh 19 aturan dipertahankan apa adanya."
                    ),
                },
            },
            "comparison": audit["association"],
            "min_support_experiment": [
                {"min_support": 0.01, "frequent_itemsets": 61, "rules_min_conf_0_30": 19, "rules_lift_gt_1": 14},
                {"min_support": 0.02, "frequent_itemsets": 33, "rules_min_conf_0_30": 10, "rules_lift_gt_1": 9},
                {"min_support": 0.03, "frequent_itemsets": 23, "rules_min_conf_0_30": 5, "rules_lift_gt_1": 4},
                {"min_support": 0.05, "frequent_itemsets": 11, "rules_min_conf_0_30": 1, "rules_lift_gt_1": 1},
            ],
            "verification_notes": [
                "61 frequent itemsets identik secara himpunan antara ECLAT dan FP-Growth (k=1: 30, k=2: 28, k=3: 3).",
                "19 aturan asosiasi identik secara pasangan; selisih kecil support/lift berasal dari N=9.464 vs N=9.465.",
                "FP-Growth di FpGrowth.ipynb (mlxtend 0.23.1, 18.887 baris dedup, min_count=95) mencatat waktu eksekusi mining 0,0996 detik.",
            ],
        },
        "unverified_items": unverified_items,
    }

    schema_path = REPO_ROOT / "backend" / "config" / "model_schema.json"
    schema_path.parent.mkdir(parents=True, exist_ok=True)
    schema_path.write_text(json.dumps(schema, indent=2, ensure_ascii=False), encoding="utf-8")

    # Build Markdown audit report
    ds = audit["dataset"]
    km_m = audit["kmeans_metrics"]
    ah_m = audit["agglomerative_metrics"]
    assoc = audit["association"]
    ct = audit["crosstab_km_vs_ah"]

    def _profile_rows(profs: list[dict]) -> str:
        lines = []
        for p in profs:
            pd_s = p.get("period_day_share", {})
            dom = max(pd_s.items(), key=lambda kv: kv[1])[0] if pd_s else "—"
            dom_pct = (pd_s.get(dom, 0.0) * 100) if pd_s else 0.0
            lines.append(
                f"| {p['cluster_id']} | **{p['label']}** | {p['count']:,} ({p['share']*100:.1f}%) | "
                f"{p['mean_jumlah_item']:.2f} ({p['mean_unique_items']:.2f} unik) | "
                f"{p['mean_jam_display']} ({p['mean_jam_transaksi']:.2f}) | {p['weekend_share']*100:.1f}% | "
                f"{dom} ({dom_pct:.1f}%) |"
            )
        return "\n".join(lines).replace(",", ".")

    km_k_rows = "\n".join(
        f"| {r['k']} | `{r['inertia']:.3f}` | `{r['silhouette']:.3f}` | `{r['davies_bouldin']:.3f}` | `{r['calinski_harabasz']:.3f}` |"
        for r in km_k_eval
    )
    ah_link_rows = "\n".join(
        f"| `{r['linkage']}` | `{r['silhouette']:.3f}` | `{r['davies_bouldin']:.3f}` | `{r['calinski_harabasz']:.3f}` | `{r['cluster_sizes']}` |"
        for r in ah_linkage_comparison
    )

    hash_rows = "\n".join(
        f"| `{path}` | {info['bytes']:,} | `{info['sha256'][:16]}…` |"
        for path, info in audit["hashes"].items()
    )

    decisions_md = "\n".join(f"- {d}" for d in approved_decisions)
    unverified_md = "\n".join(f"- **Belum diverifikasi:** {u}" for u in unverified_items)

    md = f"""# Bakalytics — Model & Data Audit Report (Tahap 0 + Verifikasi 4 Notebook Asli)

**Tanggal pembaruan audit:** 2026-12-24  
**Sumber terverifikasi:** `KMeans.ipynb`, `HAC.ipynb`, `FpGrowth.ipynb`, `ECLAT_Muhammad_Nabil_Al_Fatih.ipynb` + `ECLAT.py`, serta `bakery_sales_revised.csv`.  
**Runtime verifikasi:** Python 3.13 (`backend/.venv`), `scikit-learn==1.6.1`, `numpy==2.5.5`, `pandas==2.3.3`, `joblib==1.6.0`.  
**Prinsip:** Read-only terhadap seluruh file sumber asli di `model/` dan `docs/` (tanpa training ulang atau penggantian artefak).

---

## 1. Keputusan yang Disetujui Pengguna

{decisions_md}

---

## 2. Verifikasi Dataset (`{ds['path']}`)

| Properti | Nilai Terverifikasi |
| --- | --- |
| Jumlah baris | `{ds['rows']:,}` |
| Transaksi unik (semua / tanpa `Adjustment`) | `{ds['unique_transactions_all']:,}` / `{ds['unique_transactions_no_adjustment']:,}` |
| Produk unik (semua / tanpa `Adjustment`) | `{ds['unique_items_all']}` / `{ds['unique_items_no_adjustment']}` |
| Missing values (5 kolom inti) | `{ds['nulls']}` |
| Duplikat `(Transaction, Item)` | `{ds['duplicate_tx_item_pairs']:,}` |
| Transaksi dengan >1 timestamp konflik | `{ds['tx_with_multiple_timestamps']}` |
| Rentang tanggal | `{ds['date_min']}` s.d. `{ds['date_max']}` |
| Rentang `jumlah_item` (total baris/transaksi) | `{ds['jumlah_item_min']}` – `{ds['jumlah_item_max']}` |
| Rentang `jam_transaksi` (jam desimal) | `{ds['jam_decimal_min']:.4f}` (`{_fmt_hour(ds['jam_decimal_min'])}`) – `{ds['jam_decimal_max']:.4f}` (`{_fmt_hour(ds['jam_decimal_max'])}`) |

---

## 3. Audit Clustering (`KMeans.ipynb` & `HAC.ipynb`)

- **Preprocessing identik pada kedua notebook:** `df.groupby('Transaction').agg(jumlah_item=('Item', 'size'), ...)` + `jam_transaksi = hour + minute / 60` (`N=9.465`, `Adjustment` tidak dibuang).
- **Shared `StandardScaler`:** identik byte-per-byte (`{audit['scaler_identical']}`, `sha256: 69745b4dac9db3f7…`), `feature_names_in_ = ['jumlah_item', 'jam_transaksi']`.
- **Alignment dataset ↔ `X_scaled` & Golden Match:** **1-to-1 terverifikasi** (`max_align_diff < 4e-15`), `kmeans.labels_ == kmeans.predict(X_scaled)`, `agglo_reference['labels'] == agglomerative.labels_`. Transaksi 1–5 pada `KMeans.ipynb` Cell 46 (semua Cluster 0) dan `HAC.ipynb` Cell 50 (`[2, 2, 0, 2, 0]`) cocok 100%.

### Metrik Model Final (`k=3`)

| Model | Inertia | Silhouette | Davies–Bouldin | Calinski–Harabasz |
| --- | --- | --- | --- | --- |
| **K-Means (`k=3`)** | `{km_m['inertia']:.4f}` (`n_iter={km_m['n_iter']}`) | `{km_m['silhouette']:.4f}` | `{km_m['davies_bouldin']:.4f}` | `{km_m['calinski_harabasz']:.2f}` |
| **Agglomerative (`k=3`, Ward)** | — | `{ah_m['silhouette']:.4f}` | `{ah_m['davies_bouldin']:.4f}` | `{ah_m['calinski_harabasz']:.2f}` |

### Evaluasi K-Means `k=2..9` (`KMeans.ipynb` Cell 38)

| k | Inertia | Silhouette | Davies–Bouldin | Calinski–Harabasz |
| --- | --- | --- | --- | --- |
{km_k_rows}

### Perbandingan Linkage HAC pada `k=3` (`HAC.ipynb` Cell 46)

| Linkage | Silhouette | DBI | CHI | Ukuran Cluster |
| --- | --- | --- | --- | --- |
{ah_link_rows}

### Profil K-Means (Terkonfirmasi `KMeans.ipynb` Cell 52–56)

> **Bukti Koreksi Label:** `KMeans.ipynb` Cell 56 menyatakan Cluster 0 = pagi sedikit (`1,63 item`, `10:45`), Cluster 1 = sore sedikit (`1,65 item`, `15:04`), Cluster 2 = item banyak (`4,15 item`, `13:02`). `model/kmeans_models/metadata.json` menukar indeks 1 & 2 dan telah dikoreksi di `backend/config/model_schema.json` tanpa menyentuh file sumber.

| ID | Label Terkoreksi | Jumlah (%) | Rata-rata Item (Unik) | Rata-rata Jam | Akhir Pekan | Periode Dominan |
| --- | --- | --- | --- | --- | --- | --- |
{_profile_rows(km_profiles)}

### Profil Agglomerative Hierarchical (`HAC.ipynb` Cell 53–57)

| ID | Label Model | Jumlah (%) | Rata-rata Item (Unik) | Rata-rata Jam | Akhir Pekan | Periode Dominan |
| --- | --- | --- | --- | --- | --- | --- |
{_profile_rows(ah_profiles)}

### Cross-Tab K-Means vs Agglomerative (`n=9.465`)

| K-Means \\ AH | Cluster 0 | Cluster 1 | Cluster 2 |
| --- | --- | --- | --- |
| **KM 0 (Pagi item sedikit)** | {ct['0']['0']} | {ct['0']['1']} | {ct['0']['2']} |
| **KM 1 (Sore item sedikit)** | {ct['1']['0']} | {ct['1']['1']} | {ct['1']['2']} |
| **KM 2 (Siang item banyak)** | {ct['2']['0']} | {ct['2']['1']} | {ct['2']['2']} |

---

## 4. Audit Asosiasi (`ECLAT` & `FpGrowth.ipynb`)

- **Preprocessing FP-Growth (`FpGrowth.ipynb` Cell 11–32):** `20.507` baris → `18.887` baris setelah `drop_duplicates(['Transaction', 'Item'])` (`N=9.465`, `94` produk termasuk `Adjustment`), `min_count=95`, `30` produk lolos F-list, `mlxtend==0.23.1`, **waktu eksekusi mining: `0,0996` detik**.
- **Preprocessing ECLAT:** `Adjustment` dibuang (`N=9.464`, `93` produk), PAMI ECLAT `min_support=0.01`, `max_len=3`, `min_confidence=0.30`.
- **Kesetaraan Output:** `61` frequent itemsets (`k=1: 30, k=2: 28, k=3: 3`) & `19` rules identik secara pasangan; selisih kecil support/lift berasal dari `N=9.464` vs `N=9.465`.
- **Penjelasan `min_lift=1.2` di `fpgrowth/metadata.json`:** Terkonfirmasi di `FpGrowth.ipynb` Cell 38 & Cell 46 — Cell 38 menyaring `strong_rules` (`lift ≥ 1,2`, 2 aturan), sedangkan Cell 46 mengekspor seluruh **19 aturan** (`lift` `0,7308–1,4724`) sambil menyimpan `min_lift=1.2` ke `configuration.json`.
- **Cakupan Produk Katalog:** `93` produk asli (tanpa `Adjustment`): `30` masuk frequent itemsets, `17` muncul di aturan (`16` sebagai antecedent; `Coffee` hanya consequent).

---

## 5. Keterbatasan yang Tersisa

{unverified_md}

---

## 6. Inventaris & SHA-256 Artefak (`model/`)

| File | Bytes | SHA-256 (prefix) |
| --- | --- | --- |
{hash_rows}
"""

    audit_md_path = REPO_ROOT / "docs" / "MODEL_AUDIT.md"
    audit_md_path.write_text(md, encoding="utf-8")
    print("Updated backend/config/model_schema.json and docs/MODEL_AUDIT.md")


if __name__ == "__main__":
    main()

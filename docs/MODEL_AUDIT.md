# Bakalytics — Model & Data Audit Report (Tahap 0 + Verifikasi 4 Notebook Asli)

**Tanggal pembaruan audit:** 2026-12-24  
**Sumber terverifikasi:** `KMeans.ipynb`, `HAC.ipynb`, `FpGrowth.ipynb`, `ECLAT_Muhammad_Nabil_Al_Fatih.ipynb` + `ECLAT.py`, serta `bakery_sales_revised.csv`.  
**Runtime verifikasi:** Python 3.13 (`backend/.venv`), `scikit-learn==1.6.1`, `numpy==2.5.5`, `pandas==2.3.3`, `joblib==1.6.0`.  
**Prinsip:** Read-only terhadap seluruh file sumber asli di `model/` dan `docs/` (tanpa training ulang atau penggantian artefak).

---

## 1. Keputusan yang Disetujui Pengguna

- 1. Batch clustering memakai format line-item (transaction_id, product, quantity, date_time), dikelompokkan per transaction_id dengan feature engineering identik (jumlah_item = sum(quantity), jam_transaksi = hour + minute/60).
- 2. Katalog asosiasi menampilkan seluruh 93 produk asli terverifikasi tanpa Adjustment dengan penanda ketersediaan aturan; produk valid tanpa aturan tetap diproses; keranjang campuran tetap mengembalikan rekomendasi dari produk yang punya aturan; produk asing/typo ditandai error pada preview.
- 3. Input jumlah_item > 11 tetap diproses dengan peringatan bahwa transaksi berada di luar rentang data pelatihan (1–11).
- 4. Nama cluster AH dipertahankan sesuai label asli model (Cluster 0, Cluster 1, Cluster 2) dengan interpretasi berbasis statistik aktual setiap cluster.
- 5. Verifikasi memakai keempat notebook asli dan seluruh artefak model/dataset yang tersedia; tidak melakukan training ulang atau mengganti artefak tanpa persetujuan.
- 6. Seluruh temuan dan hasil verifikasi didokumentasikan di docs/MODEL_AUDIT.md.

---

## 2. Verifikasi Dataset (`model/dataset/bakery_sales_revised.csv`)

| Properti | Nilai Terverifikasi |
| --- | --- |
| Jumlah baris | `20,507` |
| Transaksi unik (semua / tanpa `Adjustment`) | `9,465` / `9,464` |
| Produk unik (semua / tanpa `Adjustment`) | `94` / `93` |
| Missing values (5 kolom inti) | `0` |
| Duplikat `(Transaction, Item)` | `1,620` |
| Transaksi dengan >1 timestamp konflik | `0` |
| Rentang tanggal | `2016-10-30 09:58:00` s.d. `2017-04-09 15:04:00` |
| Rentang `jumlah_item` (total baris/transaksi) | `1` – `11` |
| Rentang `jam_transaksi` (jam desimal) | `1.3500` (`01:21`) – `23.6333` (`23:38`) |

---

## 3. Audit Clustering (`KMeans.ipynb` & `HAC.ipynb`)

- **Preprocessing identik pada kedua notebook:** `df.groupby('Transaction').agg(jumlah_item=('Item', 'size'), ...)` + `jam_transaksi = hour + minute / 60` (`N=9.465`, `Adjustment` tidak dibuang).
- **Shared `StandardScaler`:** identik byte-per-byte (`True`, `sha256: 69745b4dac9db3f7…`), `feature_names_in_ = ['jumlah_item', 'jam_transaksi']`.
- **Alignment dataset ↔ `X_scaled` & Golden Match:** **1-to-1 terverifikasi** (`max_align_diff < 4e-15`), `kmeans.labels_ == kmeans.predict(X_scaled)`, `agglo_reference['labels'] == agglomerative.labels_`. Transaksi 1–5 pada `KMeans.ipynb` Cell 46 (semua Cluster 0) dan `HAC.ipynb` Cell 50 (`[2, 2, 0, 2, 0]`) cocok 100%.

### Metrik Model Final (`k=3`)

| Model | Inertia | Silhouette | Davies–Bouldin | Calinski–Harabasz |
| --- | --- | --- | --- | --- |
| **K-Means (`k=3`)** | `7161.2822` (`n_iter=10`) | `0.4186` | `0.8200` | `7774.86` |
| **Agglomerative (`k=3`, Ward)** | — | `0.3628` | `0.9141` | `6338.59` |

### Evaluasi K-Means `k=2..9` (`KMeans.ipynb` Cell 38)

| k | Inertia | Silhouette | Davies–Bouldin | Calinski–Harabasz |
| --- | --- | --- | --- | --- |
| 2 | `12038.121` | `0.373` | `1.148` | `5417.796` |
| 3 | `7161.282` | `0.419` | `0.820` | `7774.862` |
| 4 | `5685.438` | `0.415` | `0.864` | `7346.652` |
| 5 | `4592.944` | `0.373` | `0.926` | `7382.583` |
| 6 | `3697.684` | `0.396` | `0.848` | `7793.773` |
| 7 | `3278.909` | `0.363` | `0.930` | `7524.386` |
| 8 | `2922.047` | `0.386` | `0.866` | `7401.407` |
| 9 | `2576.244` | `0.415` | `0.842` | `7503.321` |

### Perbandingan Linkage HAC pada `k=3` (`HAC.ipynb` Cell 46)

| Linkage | Silhouette | DBI | CHI | Ukuran Cluster |
| --- | --- | --- | --- | --- |
| `single` | `0.619` | `0.240` | `52.856` | `[9460, 1, 4]` |
| `complete` | `0.328` | `0.865` | `3775.068` | `[6985, 443, 2037]` |
| `average` | `0.591` | `0.368` | `163.201` | `[9442, 22, 1]` |
| `ward` | `0.363` | `0.914` | `6338.589` | `[2090, 4662, 2713]` |

### Profil K-Means (Terkonfirmasi `KMeans.ipynb` Cell 52–56)

> **Bukti Koreksi Label:** `KMeans.ipynb` Cell 56 menyatakan Cluster 0 = pagi sedikit (`1,63 item`, `10:45`), Cluster 1 = sore sedikit (`1,65 item`, `15:04`), Cluster 2 = item banyak (`4,15 item`, `13:02`). `model/kmeans_models/metadata.json` menukar indeks 1 & 2 dan telah dikoreksi di `backend/config/model_schema.json` tanpa menyentuh file sumber.

| ID | Label Terkoreksi | Jumlah (%) | Rata-rata Item (Unik) | Rata-rata Jam | Akhir Pekan | Periode Dominan |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | **Pagi item sedikit** | 4.353 (46.0%) | 1.63 (1.55 unik) | 10:45 (10.75) | 33.4% | morning (80.6%) |
| 1 | **Sore item sedikit** | 3.121 (33.0%) | 1.65 (1.59 unik) | 15:03 (15.04) | 32.5% | afternoon (92.4%) |
| 2 | **Siang item banyak** | 1.991 (21.0%) | 4.15 (3.62 unik) | 13:02 (13.04) | 42.8% | afternoon (68.4%) |

### Profil Agglomerative Hierarchical (`HAC.ipynb` Cell 53–57)

| ID | Label Model | Jumlah (%) | Rata-rata Item (Unik) | Rata-rata Jam | Akhir Pekan | Periode Dominan |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | **Cluster 0** | 2.090 (22.1%) | 4.09 (3.56 unik) | 12:15 (12.25) | 43.2% | morning (54.7%) |
| 1 | **Cluster 1** | 4.662 (49.3%) | 1.72 (1.64 unik) | 14:14 (14.23) | 33.5% | afternoon (89.6%) |
| 2 | **Cluster 2** | 2.713 (28.7%) | 1.45 (1.40 unik) | 10:13 (10.22) | 31.6% | morning (100.0%) |

### Cross-Tab K-Means vs Agglomerative (`n=9.465`)

| K-Means \ AH | Cluster 0 | Cluster 1 | Cluster 2 |
| --- | --- | --- | --- |
| **KM 0 (Pagi item sedikit)** | 548 | 1092 | 2713 |
| **KM 1 (Sore item sedikit)** | 0 | 3121 | 0 |
| **KM 2 (Siang item banyak)** | 1542 | 449 | 0 |

---

## 4. Audit Asosiasi (`ECLAT` & `FpGrowth.ipynb`)

- **Preprocessing FP-Growth (`FpGrowth.ipynb` Cell 11–32):** `20.507` baris → `18.887` baris setelah `drop_duplicates(['Transaction', 'Item'])` (`N=9.465`, `94` produk termasuk `Adjustment`), `min_count=95`, `30` produk lolos F-list, `mlxtend==0.23.1`, **waktu eksekusi mining: `0,0996` detik**.
- **Preprocessing ECLAT:** `Adjustment` dibuang (`N=9.464`, `93` produk), PAMI ECLAT `min_support=0.01`, `max_len=3`, `min_confidence=0.30`.
- **Kesetaraan Output:** `61` frequent itemsets (`k=1: 30, k=2: 28, k=3: 3`) & `19` rules identik secara pasangan; selisih kecil support/lift berasal dari `N=9.464` vs `N=9.465`.
- **Penjelasan `min_lift=1.2` di `fpgrowth/metadata.json`:** Terkonfirmasi di `FpGrowth.ipynb` Cell 38 & Cell 46 — Cell 38 menyaring `strong_rules` (`lift ≥ 1,2`, 2 aturan), sedangkan Cell 46 mengekspor seluruh **19 aturan** (`lift` `0,7308–1,4724`) sambil menyimpan `min_lift=1.2` ke `configuration.json`.
- **Cakupan Produk Katalog:** `93` produk asli (tanpa `Adjustment`): `30` masuk frequent itemsets, `17` muncul di aturan (`16` sebagai antecedent; `Coffee` hanya consequent).

---

## 5. Keterbatasan yang Tersisa

- **Belum diverifikasi:** Benchmark runtime mining untuk ECLAT tidak tercatat pada notebook ECLAT (hanya FP-Growth yang mencatat waktu eksekusi mining 0,0996 detik).
- **Belum diverifikasi:** Dokumen docs/Pekan12-ClusteringDeployment-Compress.pdf tidak berada di dalam workspace repo; agglo_reference.joblib dibuat terpisah pada tahap packaging deployment (HAC.ipynb hanya menyimpan estimator dan scaler).

---

## 6. Inventaris & SHA-256 Artefak (`model/`)

| File | Bytes | SHA-256 (prefix) |
| --- | --- | --- |
| `model/agglomerative_models/agglo_reference.joblib` | 227,682 | `4f8d44a654739ef6…` |
| `model/agglomerative_models/agglomerative.joblib` | 227,791 | `fed589b2c451f357…` |
| `model/agglomerative_models/HAC.ipynb` | 469,853 | `bef8d209c8d910b0…` |
| `model/agglomerative_models/metadata.json` | 798 | `23661dc78a780b0f…` |
| `model/agglomerative_models/scaler.joblib` | 951 | `69745b4dac9db3f7…` |
| `model/dataset/bakery_sales_revised.csv` | 954,099 | `5f7e0af51f4bf985…` |
| `model/eclat/ECLAT.py` | 27,396 | `c1f40ce179583eec…` |
| `model/eclat/eclat_frequent_itemsets.csv` | 2,207 | `7967f376d53dedae…` |
| `model/eclat/eclat_rules.csv` | 1,472 | `ac591f5e88e9471c…` |
| `model/eclat/metadata.json` | 119 | `4adbcc4dcb232f39…` |
| `model/fpgrowth/FpGrowth.ipynb` | 461,262 | `a6d20747da530c77…` |
| `model/fpgrowth/fpgrowth_frequent_itemsets.csv` | 3,461 | `bfc89bfb57941c3b…` |
| `model/fpgrowth/fpgrowth_rules.csv` | 4,429 | `cc5ba3a2b790cfc8…` |
| `model/fpgrowth/metadata.json` | 244 | `10d47780f9438521…` |
| `model/kmeans_models/KMeans.ipynb` | 525,487 | `fe2ab0ad9f873126…` |
| `model/kmeans_models/kmeans.joblib` | 38,635 | `868caa2b8a377331…` |
| `model/kmeans_models/metadata.json` | 189 | `f081687381955322…` |
| `model/kmeans_models/scaler.joblib` | 951 | `69745b4dac9db3f7…` |

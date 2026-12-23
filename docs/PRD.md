---
title: Bakalytics — Product Requirements Document
version: "1.0"
date: "2026-12-24"
locale: id-ID
status: Spesifikasi implementasi dengan verifikasi artefak pada tahap awal
project: tubes_ildat
---

# Bakalytics

**Product Requirements Document (PRD)**

*Better Insights, Better Baskets.*

Tugas Besar Ilmu Data Lanjut — The Bread Basket

> Pedoman pengembangan frontend, backend Flask, integrasi empat algoritma, pengujian, dan serah terima aplikasi. Baca dokumen ini bersama docs/DESIGN.md untuk tampilan serta docs/APP_OVERVIEW.md untuk konteks dan alur bisnis.

**Status kesiapan spesifikasi.** Nama aplikasi, logo, stack, navigasi, struktur fitur, interaksi, dan prinsip deployment telah disepakati. Path artefak mengikuti screenshot VS Code proyek tubes_ildat. Isi file Joblib, CSV aturan, metadata, notebook, dan dataset mentah belum dapat diperiksa langsung pada saat dokumen disusun. Karena itu, schema fitur aktual, nilai metrik, profil cluster, strategi representasi data dan versi dependency ditentukan melalui inspeksi terarah pada tahap 0. Kontrak API aplikasi di dokumen ini sudah dirancang, dengan schema input model bersifat dinamis sesuai metadata yang telah diverifikasi.

## Daftar isi

1. [Ringkasan produk dan tujuan](#1-ringkasan-produk-dan-tujuan)
2. [Pengguna dan ruang lingkup](#2-pengguna-dan-ruang-lingkup)
3. [Sumber kebenaran dan instruksi coding agent](#3-sumber-kebenaran-dan-instruksi-coding-agent)
4. [Struktur proyek aktual dan artefak model](#4-struktur-proyek-aktual-dan-artefak-model)
5. [Tahap 0 — Audit data dan model](#5-tahap-0--audit-data-dan-model)
6. [Arsitektur teknis dan struktur implementasi](#6-arsitektur-teknis-dan-struktur-implementasi)
7. [Data, schema, preprocessing, dan integritas hasil](#7-data-schema-preprocessing-dan-integritas-hasil)
8. [Navigasi, desain global, dan komponen frontend](#8-navigasi-desain-global-dan-komponen-frontend)
9. [Persyaratan fungsional halaman publik dan dashboard](#9-persyaratan-fungsional-halaman-publik-dan-dashboard)
10. [Persyaratan fungsional Eksplorasi Dataset](#10-persyaratan-fungsional-eksplorasi-dataset)
11. [Persyaratan fungsional Pola Belanja — Clustering](#11-persyaratan-fungsional-pola-belanja--clustering)
12. [Persyaratan fungsional Rekomendasi Produk — Asosiasi](#12-persyaratan-fungsional-rekomendasi-produk--asosiasi)
13. [Persyaratan fungsional Model Analytics](#13-persyaratan-fungsional-model-analytics)
14. [Kontrak REST API Flask](#14-kontrak-rest-api-flask)
15. [Implementasi backend per layanan dan algoritma](#15-implementasi-backend-per-layanan-dan-algoritma)
16. [Upload, validasi, hasil batch, dan ekspor](#16-upload-validasi-hasil-batch-dan-ekspor)
17. [Implementasi frontend dan integrasi API](#17-implementasi-frontend-dan-integrasi-api)
18. [Persyaratan nonfungsional dan keamanan](#18-persyaratan-nonfungsional-dan-keamanan)
19. [Setup environment, menjalankan aplikasi, dan deployment](#19-setup-environment-menjalankan-aplikasi-dan-deployment)
20. [Rencana implementasi bertahap](#20-rencana-implementasi-bertahap)
21. [Pengujian, acceptance criteria, dan definition of done](#21-pengujian-acceptance-criteria-dan-definition-of-done)
22. [Keputusan yang menunggu audit dan referensi](#22-keputusan-yang-menunggu-audit-dan-referensi)

---

## 1. Ringkasan produk dan tujuan

Bakalytics adalah aplikasi analisis pola transaksi dan rekomendasi produk bakery dengan studi kasus The Bread Basket. Aplikasi menyatukan K-Means, Agglomerative Hierarchical, ECLAT dan FP-Growth hasil pengolahan kelompok menjadi satu website yang dapat digunakan tanpa menjalankan notebook oleh pengguna.

### 1.1 Tujuan produk

| ID | Tujuan |
| --- | --- |
| OBJ-01 | Memberikan gambaran data historis melalui dashboard, filter, dan visualisasi yang informatif. |
| OBJ-02 | Menjelaskan sumber dataset, baris produk, serta transaksi yang digunakan model. |
| OBJ-03 | Menyajikan profil cluster dan memberikan prediksi kelompok untuk transaksi baru. |
| OBJ-04 | Menemukan pola pembelian, rekomendasi produk tambahan, serta usulan paket produk. |
| OBJ-05 | Menyajikan informasi model dan evaluasi keempat algoritma secara terpadu. |
| OBJ-06 | Mendemonstrasikan deployment hasil Google Colab melalui Flask dengan hasil konsisten dan tanpa training ulang saat request. |

### 1.2 Kriteria keberhasilan produk

- Pengguna dapat mengakses seluruh fitur utama tanpa akun.
- Output aplikasi diturunkan dari data, model, dan aturan asosiasi aktual.
- Input manual, simulasi, dan batch yang menghasilkan fitur sama memberi label yang sama pada metode yang sama.
- Single recommendation dan batch recommendation menggunakan logika aturan yang sama.
- Kondisi data kosong, input salah, layanan tidak tersedia, serta tidak ada aturan yang cocok ditangani secara benar.
- Informasi evaluasi dan hasil perbandingan dapat dilacak ke sumbernya.
- Frontend responsif dan mengikuti sistem desain yang telah disepakati.

## 2. Pengguna dan ruang lingkup

| Persona | Kebutuhan | Fitur yang diakses |
| --- | --- | --- |
| Pemilik toko bakery | Mengetahui karakteristik belanja dan gagasan paket promosi | Dashboard, Profil kelompok, Paket produk |
| Kasir atau pegawai | Memeriksa karakteristik keranjang dan produk tambahan | Simulasi keranjang, Satu keranjang |
| Mahasiswa | Melakukan pengujian satu/multi transaksi dan memeriksa deployment | Semua fitur, Model Analytics |
| Dosen | Memeriksa metode, fitur, hasil dan konsistensi pengujian | Eksplorasi Dataset, Model Analytics, input manual, unggah file |

### 2.1 Prioritas versi awal

**P0 — wajib tersedia**

- Landing page publik, lima menu aplikasi, beserta seluruh tab pada spesifikasi.
- Dataset explorer, dashboard, informasi model berdasarkan sumber nyata.
- Profil kelompok, input manual, simulasi keranjang, batch clustering untuk K-Means dan AH.
- Pola pembelian, rekomendasi satu keranjang, batch rekomendasi, dan paket produk untuk ECLAT serta FP-Growth.
- Pemilihan satu atau dua algoritma sesuai kategori.
- Templat CSV/Excel, validasi pratinjau, tabel hasil dan unduhan.
- UI loading, empty, error, success, status readiness per model.
- Pengujian konsistensi offline/backend/frontend sesuai materi hands-on.

**P1 — penyempurnaan berdasarkan ketersediaan data**

Scatter plot dengan proyeksi yang benar, dendrogram AH apabila informasi hierarki tersedia, visualisasi tambahan aturan, detail ekspor diagnostik, dan optimalisasi jumlah data besar. Komponen tanpa sumber valid tidak diisi hasil buatan.

### 2.2 Di luar ruang lingkup

Tidak ada sistem login/register, profil akun, database histori transaksi pribadi, pembayaran, checkout, manajemen stok, pengaturan harga otomatis, maupun training ulang oleh pengguna. Aplikasi memakai data historis The Bread Basket sebagai domain model. Adaptasi ke toko dengan distribusi/katalog yang berbeda perlu evaluasi tersendiri.

## 3. Sumber kebenaran dan instruksi coding agent

Prioritas sumber menurut jenis keputusan:

| Keputusan | Sumber utama |
| --- | --- |
| Identitas visual, token, warna, typography, hover, animasi | docs/DESIGN.md yang telah disetujui |
| Tujuan produk, struktur menu, alur pengguna | docs/APP_OVERVIEW.md dan PRD ini |
| Nama dan lokasi file | Isi proyek aktual, mengikuti path eksplisit pada bagian 4 |
| Definisi feature engineering, label, scaler, rule, threshold, versi dependency | Notebook dan setiap metadata/artefak asli yang diverifikasi |
| Prinsip deployment dan metode AH untuk transaksi baru | docs/Pekan12-ClusteringDeployment-Compress.pdf serta implementasi aktual notebook |
| Kontrak UI–Flask, struktur kode usulan, error/status, acceptance criteria | PRD ini, dilengkapi hasil audit tahap 0 |

**Instruksi pelaksanaan**

1. Inventarisasi isi folder tubes_ildat sebelum menulis loader atau form. Pertahankan nama folder/file asli. Jika ada implementasi sebelumnya, periksa dan gunakan kembali bagian yang sesuai.
2. Gunakan pemetaan path per model pada bagian 4. Jangan mengasumsikan folder bernama models/ dari rancangan lama.
3. Baca metadata setiap algoritma dan kode preprocessing yang tersedia. Field input tidak boleh ditentukan hanya dari mockup, jumlah fitur scaler, atau urutan alfabet nama kolom.
4. Isi dashboard, profil, chart, metrik dan rekomendasi berdasarkan data yang terverifikasi. Nilai yang belum tersedia dinyatakan null/unavailable dengan penjelasan. Ilustrasi dalam dokumentasi digunakan untuk menerangkan alur atau fixture test terpisah.
5. Jangan menjalankan ulang training/mining untuk mengganti artefak yang hilang, mengubah scaler dengan fit pada input baru, menjalankan ECLAT.py secara otomatis tanpa memahami isinya, atau menggunakan model lain sebagai hasil metode yang tidak tersedia.
6. Buat adapter model per algoritma. Jika versi dependency model tidak kompatibel, lakukan pemeriksaan environment dan strategi isolasi sebagaimana bagian 19.
7. Jika suatu kebutuhan belum terbukti dari file, identifikasi kekurangannya (file, key, fitur, versi atau contoh hasil), kerjakan komponen independen dan laporkan status fitur yang terdampak. Jangan menganggap seluruh development terhambat hanya karena dataset atau evaluasi tertentu belum ada.
8. Jangan mengubah artefak sumber atau notebook untuk menyesuaikan tampilan. Simpan hasil audit, adapter, dan cache turunan secara terpisah.
9. Implementasikan serta uji secara bertahap sesuai bagian 20 sampai fitur yang dapat diverifikasi berjalan. Sajikan daftar kekurangan data yang konkret untuk fitur yang masih membutuhkan artefak.

Dalam PRD ini, ID algoritma API adalah kmeans, agglomerative, eclat dan fpgrowth. Istilah AH/HAC di UI merujuk pada agglomerative. Nama brand selalu Bakalytics.

---

## 4. Struktur proyek aktual dan artefak model

### 4.1 Inventaris yang tampak pada screenshot

Path berikut menggunakan folder root tubes_ildat sebagai basis. Ini adalah struktur yang terlihat, bukan asumsi mengenai file yang tidak tampil.

```text
tubes_ildat/
├── docs/
│   ├── APP_OVERVIEW.md
│   ├── DESIGN.md
│   ├── ECLAT_Muhammad_Nabil_Al_Fatih.ipynb
│   ├── logo.png
│   └── Pekan12-ClusteringDeployment-Compress.pdf
└── model/
    ├── agglomerative_models/
    │   ├── agglo_reference.joblib
    │   ├── agglomerative.joblib
    │   ├── metadata.json
    │   └── scaler.joblib
    ├── eclat/
    │   ├── eclat_frequent_itemsets.csv
    │   ├── eclat_rules.csv
    │   ├── ECLAT.py
    │   └── metadata.json
    ├── fpgrowth/
    │   ├── fpgrowth_frequent_itemsets.csv
    │   ├── fpgrowth_rules.csv
    │   └── metadata.json
    └── kmeans_models/
        ├── kmeans.joblib
        ├── metadata.json
        └── scaler.joblib
```

Letakkan PRD.md di docs/. Screenshot tidak memperlihatkan dataset mentah, notebook tiga algoritma lain, atau direktori frontend/backend. Agent harus memeriksa filesystem aktual sebelum membuat direktori baru. Seluruh file sumber yang sudah ada tetap dipertahankan.

### 4.2 Manifest eksplisit model

| ID algoritma | Path relatif root | Peran artefak |
| --- | --- | --- |
| kmeans | `model/kmeans_models/kmeans.joblib` | Estimator fitted K-Means |
| kmeans | `model/kmeans_models/scaler.joblib` | Objek preprocessing K-Means yang perlu diverifikasi |
| kmeans | `model/kmeans_models/metadata.json` | Metadata K-Means |
| agglomerative | `model/agglomerative_models/agglomerative.joblib` | Hasil/estimator AH |
| agglomerative | `model/agglomerative_models/agglo_reference.joblib` | Referensi inferensi AH; isi dan ruang fitur perlu diperiksa |
| agglomerative | `model/agglomerative_models/scaler.joblib` | Objek preprocessing AH |
| agglomerative | `model/agglomerative_models/metadata.json` | Metadata AH |
| eclat | `model/eclat/eclat_frequent_itemsets.csv` | Frequent itemsets ECLAT |
| eclat | `model/eclat/eclat_rules.csv` | Association rules ECLAT |
| eclat | `model/eclat/metadata.json` | Metadata ECLAT |
| eclat | `model/eclat/ECLAT.py` | Referensi kode yang diperiksa sebelum digunakan |
| fpgrowth | `model/fpgrowth/fpgrowth_frequent_itemsets.csv` | Frequent itemsets FP-Growth |
| fpgrowth | `model/fpgrowth/fpgrowth_rules.csv` | Association rules FP-Growth |
| fpgrowth | `model/fpgrowth/metadata.json` | Metadata FP-Growth |

Scaler kedua clustering berada di subfolder berbeda, sehingga tidak boleh berbagi satu objek scaler. Masing-masing hanya dimuat dan diaplikasikan sesuai pipeline aslinya. Adanya scaler.joblib belum berarti scaling harus dilakukan tambahan jika estimator ternyata sudah memuat pipeline lengkap.

Path wajib dibentuk dengan pathlib relatif terhadap root proyek atau nilai konfigurasi MODEL_ROOT, sehingga dapat dipakai di Windows dan Linux.

Contoh manifest jika ditulis pada `backend/config.py`:

```python
from pathlib import Path
import os

PROJECT_ROOT = Path(__file__).resolve().parents[1]
configured_root = Path(os.environ.get("BAKALYTICS_MODEL_ROOT", "model"))
MODEL_ROOT = (
    configured_root if configured_root.is_absolute()
    else PROJECT_ROOT / configured_root
).resolve()

ARTIFACTS = {
    "kmeans": {
        "estimator": MODEL_ROOT / "kmeans_models" / "kmeans.joblib",
        "scaler": MODEL_ROOT / "kmeans_models" / "scaler.joblib",
        "metadata": MODEL_ROOT / "kmeans_models" / "metadata.json",
    },
    "agglomerative": {
        "estimator": MODEL_ROOT / "agglomerative_models" / "agglomerative.joblib",
        "reference": MODEL_ROOT / "agglomerative_models" / "agglo_reference.joblib",
        "scaler": MODEL_ROOT / "agglomerative_models" / "scaler.joblib",
        "metadata": MODEL_ROOT / "agglomerative_models" / "metadata.json",
    },
    "eclat": {
        "itemsets": MODEL_ROOT / "eclat" / "eclat_frequent_itemsets.csv",
        "rules": MODEL_ROOT / "eclat" / "eclat_rules.csv",
        "metadata": MODEL_ROOT / "eclat" / "metadata.json",
        "source": MODEL_ROOT / "eclat" / "ECLAT.py",
    },
    "fpgrowth": {
        "itemsets": MODEL_ROOT / "fpgrowth" / "fpgrowth_frequent_itemsets.csv",
        "rules": MODEL_ROOT / "fpgrowth" / "fpgrowth_rules.csv",
        "metadata": MODEL_ROOT / "fpgrowth" / "metadata.json",
    },
}
```

Jangan menggunakan search recursive untuk memilih file scaler/metadata pertama yang ditemukan. Manifest memakai allowlist ID algoritma dan path yang telah ditentukan. Input HTTP tidak boleh menentukannya.

### 4.3 Logo dan dataset

- Gunakan docs/logo.png sebagai aset logo pilihan kelompok. Saat frontend dibuat, salin berkas asli ke frontend/public/brand/logo.png apabila file aktual valid. Gunakan simbol ini pada navbar, landing page, favicon, dan identitas browser. Pertahankan transparansi serta aspek rasio. Wordmark terpisah memakai tipografi sesuai DESIGN.md.
- Dataset acuan merupakan [Bakery Sales Dataset dari Akashdeep Kuila di Kaggle](https://www.kaggle.com/datasets/akashdeepkuila/bakery). Cari hanya file dataset yang benar-benar dirujuk notebook/metadata. Keberadaan rules.csv atau frequent_itemsets.csv tidak membuktikan dataset raw tersedia.
- Bila dataset sudah ditemukan, catat lokasi eksplisitnya pada BAKALYTICS_DATASET_PATH atau manifest konfigurasi. Jika belum tersedia, nyatakan dashboard/dataset explorer belum siap dan tetap integrasikan inferensi/model yang independen. Minta file spesifik bila memang diperlukan. Jangan menghitung KPI dari rules saja sebagai pengganti dataset.
- Katalog produk dapat diperoleh dari dataset pelatihan terverifikasi, metadata, atau produk yang ditemukan pada itemsets/aturan dengan penjelasan cakupannya. Jika sumber katalog parsial, tampilkan batas cakupan tersebut.

---

## 5. Tahap 0 — Audit data dan model

Tahap ini adalah tugas implementasi pertama coding agent. Tujuannya mengubah ketidakpastian yang terlihat pada screenshot menjadi spesifikasi faktual dari file proyek.

### 5.1 Audit yang harus dikerjakan

| ID | Pemeriksaan | Hasil yang dicatat |
| --- | --- | --- |
| AUD-01 | Inventaris file sesuai manifest | Path, ada/tidak, ukuran, checksum sumber jika dibutuhkan |
| AUD-02 | Dataset historis | Lokasi, header asli, tipe, ID transaksi, produk, format waktu, jumlah baris serta transaksi unik, definisi duplikasi |
| AUD-03 | Metadata empat model | Key aktual, versi dependency, daftar fitur, parameter, sumber data, metrik dan artefak yang dirujuk |
| AUD-04 | Notebook dan source code | Definisi tiap fitur, urutan feature engineering, encoding, scaling, satuan analisis, preprocessing produk, pipeline inferensi dan threshold |
| AUD-05 | Objek K-Means | Tipe estimator, fitted state, jumlah fitur, feature_names_in_ jika tersedia, cluster_centers_, label training jika tersedia, scaler dan kompatibilitas dimensi |
| AUD-06 | Objek AH dan referensi | Tipe estimator, label fitted cluster, isi referensi (key, shape, dtype, urutan dan label), ruang fitur raw/scaled, strategi neighbor/jarak dan preprocessing |
| AUD-07 | Dua CSV per asosiasi | Header dan representasi itemset/antecedent/consequent, dtype, unit support/confidence, lift, ambang, jumlah baris, produk unik |
| AUD-08 | Evaluasi model | Metrik yang benar, data evaluasi, konfigurasi, profil cluster serta runtime jika ada |
| AUD-09 | Golden input/output | Contoh transaksi dari Colab dan label yang dihasilkan, serta contoh keranjang dan aturan rekomendasi yang dikenal |
| AUD-10 | Lingkungan runtime | Versi Python, sklearn, NumPy, SciPy, Pandas, Joblib sesuai artefak, Node.js sesuai Next.js yang digunakan |

File Joblib bersifat trusted internal jika berasal dari anggota kelompok yang telah diverifikasi. Periksa versi dependency sebelum loading. Baca metadata JSON dan header CSV tanpa menjalankan ulang notebook/script training.

### 5.2 Deliverable teknis hasil audit

Simpan ringkasan dan hasil pemeriksaan, misalnya `docs/MODEL_AUDIT.md`, tanpa mengubah data asli. Buat mapping konfigurasi adapter yang ditinjau dari audit, misalnya `backend/config/model_schema.json`. Jika memilih modul Python untuk mapping, gunakan satu tempat sumber yang sama. Hasil ini menjadi syarat untuk mengaktifkan field input yang bergantung pada model.

Mapping berisi informasi minimal berikut.

| Informasi | Isi |
| --- | --- |
| Model ID | ID dari bagian 3 |
| Versi schema | Versi/hash kontrak fitur setelah audit |
| Feature order | Urutan feature vector aktual per model |
| Input fields | ID field stabil, label Indonesia, tipe, pilihan/constraints yang benar |
| Raw transaction mapping | Sumber kolom, formula fitur, encoding, penanganan data |
| Scaling | Objek scaler yang benar, kapan transform dipakai, apakah pipeline sudah mencakupnya |
| Inference | Cara menetapkan label model, termasuk AH |
| Source provenance | Path artefak, dataset, dan sumber definisi |
| Capability | Ketersediaan manual, cart, batch, profil, visualisasi dan evaluasi |

Bila metadata tidak lengkap, periksa notebook yang tersedia dan atribut objek dengan aman. Dimensi scaler saja tidak mengungkapkan definisi fitur atau urutannya. Jika notebook sumber atau referensi penting tidak tersedia, status capability terkait harus menunjukkan alasan yang spesifik. Agent dapat menyelesaikan halaman, data/API independen dan test lain sambil meminta artefak yang kurang.

### 5.3 Aturan kesiapan model

Pisahkan kesiapan masing-masing operasi. Sebuah model dapat memiliki CSV aturan yang terbaca, tetapi belum memiliki nilai runtime evaluasi. Model AH dapat memiliki profil historis namun belum mendukung penetapan label transaksi baru. Ketiadaan suatu metrik tidak perlu menonaktifkan rekomendasi yang sudah dapat diverifikasi.

Status yang digunakan pada registry API adalah ready, unavailable, atau degraded. Capability yang tidak dapat dijalankan berstatus unavailable dengan reason. Model yang partially ready berstatus degraded. Jangan tampilkan hasil palsu agar tampak ready.


## 6. Arsitektur teknis dan struktur implementasi

### 6.1 Stack yang disepakati

| Bagian | Teknologi | Peran |
| --- | --- | --- |
| Frontend | Next.js App Router + React + TypeScript | Routing, komponen UI, formulir, visualisasi, interaksi |
| Styling | Global CSS variables + CSS Modules | Token desain dan komponen reusable |
| Animasi | Motion for React | Page entrance, stagger card, animasi hasil |
| Chart | Recharts | Visualisasi data responsif, tooltip, legenda, animasi |
| Ikon | Lucide React | Ikon konsisten sesuai desain |
| Font | Georgia + Inter | Georgia untuk judul/KPI, Inter untuk UI |
| Backend | Python Flask REST API | Endpoints, validasi, model registry, inference dan ekspor |
| Pengolahan data | Pandas, NumPy, SciPy jika diperlukan | Parsing, agregasi, statistik, representasi fitur |
| Clustering | Scikit-learn dan Joblib | Load estimator, scaler dan referensi yang sudah dilatih |
| Asosiasi | CSV/JSON + service Python | Frequent itemsets, pencocokan rules, rekomendasi dan paket |
| File Excel | OpenPyXL | Membaca dan menulis XLSX |
| Test | pytest + runner test TypeScript sesuai repo, Playwright untuk E2E bila tersedia | Pengujian unit, API, integrasi dan alur UI |
| Penyimpanan versi awal | File sumber lokal read-only dan state aplikasi sementara | Tidak membutuhkan DB akun/histori pribadi |

Gunakan versi dependency yang kompatibel dengan environment proyek dan empat artefak. Jangan mengambil versi Python/sklearn terbaru secara otomatis pada saat membuat requirements.txt tanpa memeriksa metadata.

### 6.2 Skema arsitektur

```text
Browser pengguna
   │ Halaman Bakalytics, /api/v1/... relatif
   ▼
Next.js (frontend :3000)
   │ Rewrites same-origin ke FLASK_API_ORIGIN
   ▼
Python Flask (backend :5000)
   ├── Blueprint health, catalog, dashboard, dataset, clustering,
   │   association, models, templates, exports
   ├── Validator dan parser CSV/XLSX
   ├── Dataset service ─────── Dataset historis yang telah diverifikasi
   ├── Clustering service ──── Registry K-Means dan AH → model/...
   ├── Association service ─── Registry ECLAT dan FP-Growth → model/...
   ├── Analytics service ───── Metadata dan hasil evaluasi yang terverifikasi
   └── Export service ──────── Unduhan hasil dari data yang sedang ditinjau
   │ JSON / respons unduhan
   ▼
Next.js → kartu hasil, grafik, tabel, penjelasan, status dan file hasil
```

Komputer pengguna menjalankan dua proses development. Browser berkomunikasi dengan Next.js melalui satu origin. Rewrites Next.js meneruskan request kepada Flask tanpa mengubah URL frontend. Flask memiliki seluruh logika inferensi dan validasi akhir. Next.js tidak perlu mengulang algoritma Python.

### 6.3 Struktur implementasi yang disarankan

Susunan berikut adalah target pengembangan, dengan folder docs/ dan model/ aktual tetap dipertahankan. Gunakan modul yang sudah ada jika cocok.

```text
tubes_ildat/
├── docs/
│   ├── DESIGN.md
│   ├── APP_OVERVIEW.md
│   ├── PRD.md
│   ├── MODEL_AUDIT.md
│   ├── ECLAT_Muhammad_Nabil_Al_Fatih.ipynb
│   ├── logo.png
│   └── Pekan12-ClusteringDeployment-Compress.pdf
├── model/                            # folder sumber yang sudah ada
│   ├── agglomerative_models/
│   ├── eclat/
│   ├── fpgrowth/
│   └── kmeans_models/
├── dataset/                          # hanya bila dataset dipindah/disalin secara sadar
├── backend/
│   ├── __init__.py
│   ├── app.py                        # create_app()
│   ├── config.py                     # root paths, batas dan environment
│   ├── requirements.txt              # versi kompatibel hasil audit
│   ├── config/
│   │   └── model_schema.json         # mapping aktual hasil audit
│   ├── routes/
│   │   ├── health.py
│   │   ├── catalog.py
│   │   ├── dashboard.py
│   │   ├── dataset.py
│   │   ├── clustering.py
│   │   ├── association.py
│   │   ├── models.py
│   │   ├── templates.py
│   │   └── exports.py
│   ├── services/
│   │   ├── model_registry.py
│   │   ├── dataset_service.py
│   │   ├── preprocessing.py
│   │   ├── clustering_service.py
│   │   ├── association_service.py
│   │   ├── analytics_service.py
│   │   ├── upload_service.py
│   │   └── export_service.py
│   ├── adapters/
│   │   ├── kmeans_adapter.py
│   │   ├── agglomerative_adapter.py
│   │   ├── eclat_adapter.py
│   │   └── fpgrowth_adapter.py
│   ├── schemas/                     # definisi/validator request dan response
│   ├── utils/                       # JSON serialization, error, format data
│   └── tests/
│       ├── fixtures/
│       ├── test_preprocessing.py
│       ├── test_clustering.py
│       ├── test_association.py
│       ├── test_uploads.py
│       └── test_api.py
├── frontend/
│   ├── package.json
│   ├── package-lock.json
│   ├── next.config.ts
│   ├── .env.example
│   ├── public/
│   │   ├── brand/logo.png
│   │   └── images/
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   └── (dashboard)/
│       │       ├── layout.tsx
│       │       ├── dashboard/page.tsx
│       │       ├── dataset/page.tsx
│       │       ├── clustering/page.tsx
│       │       ├── association/page.tsx
│       │       └── model-analytics/page.tsx
│       ├── components/
│       │   ├── ui/
│       │   ├── layout/
│       │   ├── charts/
│       │   └── features/
│       │       ├── dashboard/
│       │       ├── dataset/
│       │       ├── clustering/
│       │       ├── association/
│       │       └── models/
│       ├── lib/
│       │   ├── api.ts
│       │   ├── formatters.ts
│       │   └── errors.ts
│       ├── types/
│       │   └── api.ts
│       └── styles/
│           ├── tokens.css
│           └── globals.css
├── .env.example
├── .gitignore
└── README.md
```

Jika dataset ada di lokasi lain, atur konfigurasi path untuk file tersebut. Tidak ada keharusan memindah file raw ke direktori dataset/ agar aplikasi berfungsi. Folder model/ merupakan sumber artefak dan tidak diletakkan dalam public/.

---

## 7. Data, schema, preprocessing, dan integritas hasil

### 7.1 Tiga kelompok data

| Sumber | Peran | Sifat |
| --- | --- | --- |
| Dataset historis | Sumber KPI, filter, eksplorasi, serta konteks training | Tidak diubah oleh unggahan pengguna |
| Artefak pengolahan | Estimator, scaler, referensi, itemsets, rules dan metadata | Dimuat oleh backend dari manifest |
| Input pengujian | Payload manual, keranjang atau file baru | Diproses sementara dan tidak ditambahkan otomatis ke training |

Gunakan satu katalog dari sumber terverifikasi dengan label produk asli dan ID/key kanonis untuk UI. Normalisasi tidak boleh menggabungkan produk berbeda tanpa aturan yang sama dengan training.

### 7.2 Dataset referensi

Backend membuat representasi terstandar dari dataset aktual. Nama field API berikut merupakan kontrak internal, sehingga tidak menyatakan bahwa dataset Kaggle mempunyai header yang sama.

| Field internal | Satuan | Arti |
| --- | --- | --- |
| transaction_id | string | ID transaksi lengkap yang mempertahankan nol awal |
| product | string | Nama produk sebagaimana tampil kepada pengguna |
| product_key | string | Identitas produk hasil normalisasi yang tervalidasi |
| quantity | integer/null | Unit jika informasi kuantitas tersedia |
| date_time | ISO 8601 string/null | Waktu transaksi sesuai interpretasi data asli |
| day_type | string/null | Kategori hari yang sesuai data |
| time_period | string/null | Kategori waktu yang berasal dari data/aturan yang terdokumentasi |

Simpan raw data atau referensinya tanpa perubahan. Lapisan view melakukan mapping ke field internal berdasarkan audit. Gunakan definisi waktu lokal yang sesuai notebook dan jangan menggeser jam transaksi historis karena interpretasi zona waktu secara otomatis.

Satu transaksi adalah satu kumpulan baris dengan ID transaksi yang sama berdasarkan aturan grouping training. Untuk data pengguna, jika ID diulang pada pembelian berbeda, templat meminta ID yang unik per transaksi atau aturan tambahan yang terdokumentasi.

### 7.3 Penghitungan KPI dan filter

- Jumlah transaksi menggunakan distinct transaction_id valid pada subset data.
- Jenis produk menggunakan distinct product_key pada subset yang sama.
- Rata-rata item per transaksi mengikuti definisi data yang terdokumentasi. Jika quantity tidak tersedia, gunakan unit hitung yang sah seperti baris produk per transaksi dan beri label yang tepat. Rata-rata jenis produk unik dapat digunakan sebagai KPI terpisah apabila diperlukan.
- Produk populer menggunakan jumlah transaksi unik yang memuat produk. Satu produk berulang dalam transaksi tetap dihitung satu kali untuk ukuran kemunculan per transaksi.
- Grafik waktu menghitung satu transaksi per kategori waktu yang valid. Ketika informasi tidak konsisten/tidak tersedia, tampilkan jumlah yang tidak dapat dikategorikan.
- Filter periode menggunakan tanggal awal dan akhir secara inklusif pada tanggal lokal data. Date range, jenis hari, dan kategori waktu berasal dari data atau mapping yang telah diperiksa.
- Pencarian produk pada dataset view transaksi memilih transaksi yang mengandung produk tersebut dan mempertahankan isi keranjang lengkap.

Hasil dashboard menyebut cakupan dan definisi metrik. Filter tidak mengubah dataset sumber, parameter training, atau association rules.

### 7.4 Schema input clustering dinamis

Gunakan endpoint GET /clustering/schema untuk memberikan schema form aktual berdasarkan algoritma yang dipilih dan mode manual/cart/batch. Field ID ditetapkan dalam mapping hasil audit. Frontend membentuk form berdasarkan schema dan menampilkan label Indonesia.

| Properti field | Fungsi |
| --- | --- |
| id | Key stabil untuk request |
| label | Label yang mudah dibaca |
| type | integer, number, select, boolean, date, time atau datetime |
| required | Menyatakan kebutuhan field pada mode/algoritma |
| min/max/step | Batas jika memang sah menurut domain/schema |
| options | Daftar value-label untuk pilihan kategori |
| help | Penjelasan singkat dan satuan |
| required_by | ID algoritma yang memerlukan field |

Backend membentuk feature vector berbeda untuk K-Means dan AH jika preprocessing atau feature order berbeda. Field yang semakna dapat digabung dalam satu form. Field tambahan ditampilkan dengan label metode yang membutuhkan.

**Contoh sementara, bukan schema produksi:** total_items, unique_items, transaction_hour, is_weekend. Gunakan hanya field yang definisinya terkonfirmasi. Jika model menggunakan fitur lain, ganti mapping dan schema UI untuk mencerminkan fitur nyata.

Contoh perhitungan yang harus diperiksa adalah apakah total item berarti jumlah baris, jumlah unit atau jumlah jenis produk setelah deduplikasi. Pada keranjang berisi Coffee dua unit dan Bread satu unit, nilai total 3 hanya benar jika training mengartikan total sebagai jumlah unit. Definisi model harus sama di mode manual, simulasi, dan batch.

### 7.5 Representasi data asosiasi

Normalisasi rules ke struktur internal yang konsisten setelah mengetahui header dan format aktual CSV.

| Field | Keterangan |
| --- | --- |
| rule_id | ID stabil dari metode dan kombinasi aturan |
| algorithm | eclat atau fpgrowth |
| antecedents | Array product_key pemicu |
| consequents | Array product_key pasangan |
| support | Proporsi 0–1 |
| confidence | Proporsi 0–1 |
| lift | Rasio finite nonnegatif sesuai sumber |
| support_count | Jumlah transaksi gabungan jika diketahui |
| antecedent_count | Jumlah transaksi dengan pemicu jika diketahui |
| transaction_count | Denominator data mining jika diketahui |

Itemset menyimpan list product_key, support dan count jika ada. Parse representasi array, tuple, set/frozenset atau format CSV lain sesuai serializer asli setelah diperiksa. Gunakan parser terstruktur atau parser literal terbatas; jangan menjalankan eval atau ekspresi arbitrer.

Konversi support/confidence ke proporsi hanya setelah unit aktual terverifikasi. Jika count tidak tersedia, tampilkan persentase tanpa mengarang jumlah transaksi. Jangan menghitung count dari pembulatan support kecuali denominator dan presisi cukup, dan beri label perkiraan bila digunakan.

---

## 8. Navigasi, desain global, dan komponen frontend

### 8.1 Sitemap dan route

| URL | Nama halaman | Tab / tujuan |
| --- | --- | --- |
| / | Halaman Awal | Tentang aplikasi, Cara penggunaan, Buka dashboard |
| /dashboard | Dashboard | Statistik historis, filter, grafik |
| /dataset | Eksplorasi Dataset | Baris produk, Ringkasan transaksi |
| /clustering?tab=profiles | Pola Belanja | Profil kelompok |
| /clustering?tab=manual | Pola Belanja | Input manual |
| /clustering?tab=cart | Pola Belanja | Simulasi keranjang |
| /clustering?tab=batch | Pola Belanja | Unggah file |
| /association?tab=patterns | Rekomendasi Produk | Pola pembelian |
| /association?tab=single | Rekomendasi Produk | Satu keranjang |
| /association?tab=batch | Rekomendasi Produk | Banyak keranjang |
| /association?tab=bundles | Rekomendasi Produk | Paket produk |
| /model-analytics?tab=clustering | Model Analytics | K-Means dan AH |
| /model-analytics?tab=association | Model Analytics | ECLAT dan FP-Growth |

Default /clustering menampilkan profiles, /association menampilkan patterns, /model-analytics menampilkan clustering, dan /dataset menampilkan baris produk. Simpan pilihan tab dalam URL agar tombol kembali/maju browser serta direct link berfungsi. Tab dataset dapat memakai parameter view=items atau view=transactions.

### 8.2 Standar tampilan

DESIGN.md merupakan referensi visual utama. Ketentuan inti yang harus diterapkan:

| Elemen | Spesifikasi |
| --- | --- |
| Brand | Bakalytics, logo asli docs/logo.png, tagline Better Insights, Better Baskets. |
| Warna | Berry #E85D8A, Berry Deep #C93F6F, Coral #F2765C |
| Latar | Gradien Vanilla #FFFAF2, Peach #FFF4E8, Lilac #FDF7FF dengan glow pastel asli |
| Teks | Espresso #2B211D, Prose #65534B, Muted Cocoa #74645D |
| Model | K-Means pink #E85D8A, AH lavender #7C6BD9, ECLAT teal #159A8C, FP-Growth amber #E79A2E |
| Primary CTA | Gradien pink-coral dengan teks espresso yang kontras |
| Typography | Georgia untuk hero, H1, H2, KPI; Inter untuk kontrol, kartu, narasi, tabel dan chart |
| Radius | Input 16px, small card 20px, main card 28px, hero 34px, pill 999px |
| Spacing | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px |
| Layout | Max-width 1280px, gutter 32/24/16px |
| Navbar | Floating sticky glass, hover Peach Tint, indikator halaman aktif |
| Hover | Tombol translateY(-2px) 200ms; kartu interaktif translateY(-4px) 250ms |
| Animasi konten | Motion fade-in/slide-up 400ms, stagger 60ms, hasil 350ms |
| Animasi chart | Bar dari baseline/pie 1000ms, line 1200ms, count-up 800ms |
| Responsif | Desktop, tablet, mobile dengan menu yang dapat dibuka dan chart serta tabel responsif |

Pertahankan warna serta shadow asli dalam DESIGN.md. Gunakan kontras yang sudah disepakati, misalnya teks gelap pada gradien terang. Kontrol dan chart mengikuti reduced motion. Aset foto bakery yang diperlukan harus memiliki sumber yang sah dan relevan. Aplikasi tidak perlu menambahkan ornamen yang mengganggu tabel atau isi analisis.

### 8.3 Komponen reusable

| Komponen | Fungsi utama |
| --- | --- |
| AppShell, Navbar, MobileMenu, PageHeader | Layout dan navigasi |
| PrimaryButton, SecondaryButton, DownloadButton | Aksi dan state loading/disabled |
| Card, StatCard, AlgorithmBadge, Alert, Skeleton | Ringkasan, identitas model, status |
| Tabs, FilterBar, SearchField, SelectField | Navigasi lokal dan pencarian |
| DynamicForm, AlgorithmSelector | Input berdasarkan schema model |
| ProductPicker, CartSummary, QuantityControl | Keranjang dan pencarian produk |
| FileUpload, FilePreview, ValidationTable | Unggahan dan pesan validasi |
| DataTable, Pagination, ResultTable | Daftar data serta hasil |
| BarChartCard, DonutChartCard, LineChartCard, ScatterChartCard | Visualisasi dan keterangan |
| ClusterResultCard, RecommendationCard, BundleCard | Hasil domain |
| ModelInfoCard, MetricComparison, RuleDetail | Informasi teknis model |
| EmptyState, ErrorState, UnavailableState | Data kosong, kesalahan, capability belum siap |

Gunakan komponen Client Component untuk formulir, Motion, dan Recharts. Komponen yang tidak memerlukan browser state dapat menjadi Server Component. Jangan menyembunyikan seluruh aplikasi ketika satu model tidak tersedia.

---

## 9. Persyaratan fungsional halaman publik dan dashboard

### 9.1 Halaman Awal — FR-LANDING

**Tujuan:** menjelaskan manfaat Bakalytics dan memulai aplikasi tanpa login.

| ID | Bagian | Isi dan perilaku |
| --- | --- | --- |
| LAND-01 | Navbar publik | Logo, tautan Tentang aplikasi, Cara penggunaan, tombol Buka dashboard |
| LAND-02 | Hero | Headline Georgia, deskripsi manfaat, foto bakery relevan, CTA utama |
| LAND-03 | Ringkasan fitur | Kartu informasi Dashboard, Pola Belanja, Rekomendasi Produk, Model Analytics |
| LAND-04 | Cara penggunaan | Pilih fitur → input/pilih data → baca hasil |
| LAND-05 | Footer | Identitas aplikasi dan studi kasus |

**Flow:** buka / → baca informasi → klik Buka dashboard → /dashboard. Tautan tentang/cara penggunaan dapat mengarah ke section halaman. Halaman awal tetap dapat ditampilkan walaupun API sedang belum siap. Tidak ada route login, register atau logout.

### 9.2 Dashboard — FR-DASH

| ID | Bagian | Input/aksi | Output |
| --- | --- | --- | --- |
| DASH-01 | Header dan periode | GET dashboard tanpa filter | Periode dan sumber data aktual |
| DASH-02 | Filter | from, to, day_type | KPI dan grafik dihitung ulang untuk filter |
| DASH-03 | KPI | Subset data | Transaksi unik, jenis produk, rata-rata yang terdefinisi, periode |
| DASH-04 | Grafik tren | Periode | Line chart jumlah transaksi menurut tanggal |
| DASH-05 | Grafik waktu | Kategori waktu tersedia | Bar chart transaksi per kategori waktu |
| DASH-06 | Produk populer | Subset data | Horizontal/vertical bar chart jumlah transaksi yang memuat produk |
| DASH-07 | Interpretasi | Hasil agregasi | Pesan singkat, misalnya kategori waktu paling banyak dan produk paling sering muncul |
| DASH-08 | Akses cepat | Tombol menu | Buka dataset, clustering atau asosiasi |
| DASH-09 | Reset/empty/error | Reset, retry | Filter default atau state yang sesuai |

**Flow:** buka Dashboard → fetch /dashboard → tampilkan KPI/chart → isi filter → Terapkan filter → fetch dengan filter → tampilkan hasil → pilih fitur lanjutan. Loading per panel mempertahankan layout. Jika dataset tidak tersedia, tampilkan status dan sediakan akses ke fitur lain yang siap.

### 9.3 Definisi grafik

Setiap chart menyebut judul, unit, scope filter, legenda, tooltip dan ringkasan. Bar jumlah dimulai dari baseline nol. Tidak ada pie chart yang menjumlahkan kategori produk ketika sebuah transaksi dapat masuk beberapa kategori sekaligus tanpa menjelaskan denominator. Data chart yang tidak tersedia menunjukkan empty/unavailable, sesuai kondisi sebenarnya.

---

## 10. Persyaratan fungsional Eksplorasi Dataset

Menu menggunakan GET /dataset/info dan GET /dataset/rows. Data historis dikelola oleh backend secara read-only.

| ID | Bagian | Perilaku |
| --- | --- | --- |
| DATA-01 | Informasi dataset | Nama, sumber, periode, statistik, schema kolom aktual dan ringkasan preprocessing yang tersedia |
| DATA-02 | Tab Baris produk | Tabel per baris produk, ID, produk, waktu serta kolom yang dapat ditampilkan |
| DATA-03 | Tab Ringkasan transaksi | Satu baris per ID, produk dalam keranjang, jumlah sesuai definisi dan waktu |
| DATA-04 | Search | Cari ID dan/atau nama produk |
| DATA-05 | Filter | Periode, kategori waktu/jenis hari jika tersedia |
| DATA-06 | Sort/pagination | Kolom yang diizinkan, halaman dan page_size; backend mengembalikan total |
| DATA-07 | Detail transaksi | Klik ID/baris → tampilkan isi transaksi sesuai sumber data |
| DATA-08 | State | Loading, no matches, data unavailable, API error |

**Flow Baris produk:** pilih tab → pilih pencarian/filter → request view=items → tampil tabel → ubah halaman/sort → buka detail.

**Flow Ringkasan transaksi:** pilih tab → request view=transactions → backend group menurut ID → tampil satu baris per transaksi → pengguna melihat keranjang utuh.

Pencarian pada view transactions mempertahankan produk lain di dalam transaksi yang cocok. Tidak ada input file pengguna untuk mengganti dataset pada halaman ini. Informasi feature engineering per model serta evaluasi berada di Model Analytics.

---

## 11. Persyaratan fungsional Pola Belanja — Clustering

### 11.1 Selector dan workflow bersama

- URL /clustering memiliki tab Profil kelompok, Input manual, Simulasi keranjang, Unggah file.
- Mode pengujian dapat memilih ["kmeans"], ["agglomerative"] atau ["kmeans", "agglomerative"] jika capability terkait tersedia.
- Saat algoritma berubah, ambil schema sesuai mode dan algoritma. Tampilkan field relevan serta status kesiapan tiap model.
- Profil kelompok menampilkan hasil training. Pengujian transaksi baru melalui fungsi inference yang telah diverifikasi.
- Seluruh mode sebelum inferensi membentuk representasi input identik secara semantik sesuai pipeline setiap algoritma.

### 11.2 Profil kelompok — FR-CL-PROFILE

| ID | Isi dan interaksi |
| --- | --- |
| CLP-01 | Pilih model, tampilkan jumlah cluster dan jumlah transaksi referensi jika tersedia. |
| CLP-02 | Grafik distribusi cluster dengan label, count, dan proporsi yang benar. |
| CLP-03 | Kartu profil cluster dengan ID, nama interpretatif jika dapat diturunkan, fitur utama dan cakupan transaksi. |
| CLP-04 | Tinjau karakteristik dan contoh transaksi jika keterkaitan ID diketahui. |
| CLP-05 | Tombol Analisis transaksi membuka tab manual; Simulasi keranjang menjadi opsi alternatif. |
| CLP-06 | Jika profil belum tersedia, tampilkan cluster ID atau status ketersediaan berdasarkan artefak, tanpa mengarang nama. |

**Flow:** pilih algoritma → GET /clustering/profiles → tampilkan ringkasan, distribusi dan profil → pilih cluster → baca penjelasan → buka fitur pengujian.

### 11.3 Input manual — FR-CL-MANUAL

**UI:** panel input di kiri, hasil di kanan (desktop). Pada mobile, hasil di bawah form. Jenis kontrol ditentukan oleh schema, dengan label, helper, satuan, pilihan metode, tombol Analisis transaksi, Reset, serta opsi bandingkan model.

| ID | Persyaratan |
| --- | --- |
| CLM-01 | GET /clustering/schema dengan mode=manual dan pilihan algoritma. |
| CLM-02 | Render field actual sesuai schema. Contoh dari rancangan awal hanya digunakan dalam dokumentasi/test fixture. |
| CLM-03 | Validasi client, pengguna tetap dapat memperbaiki field. Backend menjadi validator akhir. |
| CLM-04 | POST /clustering/predict dengan mode=manual, algoritma, schema_version dan fields. |
| CLM-05 | Tampilkan hasil per algoritma, label cluster, nama/profil jika tersedia, serta ringkasan fitur yang digunakan. |
| CLM-06 | Bila dua metode dipilih, gunakan dua card atau tabel pembanding. Jangan menyamakan nomor cluster begitu saja. |
| CLM-07 | Tampilkan state loading, empty awal, error, dan hasil; pengguna dapat mengulang pengujian. |

**Contoh ilustrasi input:** jumlah item 3, jenis produk unik 2, waktu 09.15 dan hari kerja jika empat informasi tersebut memang diperlukan model.

**Flow:** pilih model → sistem menampilkan field yang benar → isi → tekan Analisis transaksi → validasi → backend menyiapkan fitur, menjalankan model → tampil hasil → ubah input/bandingkan.

**Output:** per model berupa status, cluster_id, cluster_name jika tersedia, fitur yang diproses, interpretasi yang terkait profil dan provenance hasil. Jangan menetapkan label probabilitas keyakinan jika model tidak menghasilkannya.

### 11.4 Simulasi keranjang — FR-CL-CART

**UI:** ProductPicker dengan pencarian katalog dan kartu produk, kontrol tambah/kurang, CartSummary, tanggal/jam/atribut tambahan yang diperlukan, pilihan metode, tombol Analisis keranjang dan hasil.

| ID | Persyaratan |
| --- | --- |
| CLC-01 | GET /catalog sesuai konteks clustering dan GET schema mode=cart. Tampilkan produk dari katalog terverifikasi. |
| CLC-02 | Pengguna dapat memilih semua produk yang dapat diproses dan didukung katalog, dengan pencarian. Coffee, Bread dan Cake bukan batas daftar. |
| CLC-03 | Kuantitas nonnegatif pada kontrol; produk berkuantitas nol dihapus dari payload. Duplikasi produk digabung sesuai key yang sah. |
| CLC-04 | Tampilkan total item, jenis produk dan informasi tambahan sesuai definisi yang dapat dihitung. Jika jumlah unit pada training tidak diketahui, label ringkasan menjelaskan definisinya. |
| CLC-05 | POST /clustering/predict mode=cart berisi items dan context schema. Backend membentuk fitur final dari input, bukan mempercayai jumlah agregat client. |
| CLC-06 | Tampilkan hasil yang sama dengan input manual jika fitur model identik. |
| CLC-07 | Cegah keranjang kosong dan berikan pesan untuk produk yang tidak kompatibel atau field tambahan yang kurang. |

**Flow:** cari/pilih → tambah/kurangi → lengkapi context → pilih model → Analisis keranjang → backend feature engineering → inferensi → tampil hasil. User dapat menyesuaikan dan menguji ulang.

Jika fitur asli tidak dapat dibentuk dari keranjang dan atribut tambahan yang wajar, audit menjelaskan penyebabnya dan capability cart dilaporkan tidak tersedia untuk model terkait sampai data pendukung dipenuhi.

### 11.5 Unggah file — FR-CL-BATCH

| ID | Persyaratan |
| --- | --- |
| CLB-01 | Unduh templat CSV/XLSX dari /templates untuk task=clustering dan algoritma yang dipilih. |
| CLB-02 | Pilih file atau drag-and-drop. Validasi file melalui /clustering/batch/preview. |
| CLB-03 | Tampilkan nama file, jumlah baris, transaksi unik, tabel pratinjau baris/keranjang, error dan status validasi. |
| CLB-04 | Pengguna memilih model, memperbaiki file jika diperlukan, dan melakukan preview ulang ketika file/model/schema berubah. |
| CLB-05 | POST /clustering/batch/predict setelah preview valid. Backend memvalidasi ulang file, membuat fitur per ID dan melakukan inferensi. |
| CLB-06 | Tampilkan total transaksi, sukses/gagal/parsial, tabel hasil per ID, distribusi cluster per algoritma dan uraian ringkas. |
| CLB-07 | Kolom hasil K-Means dan AH muncul sesuai model dipilih. Status per model mempertahankan informasi ketika salah satu model gagal pada transaksi. |
| CLB-08 | Pengguna dapat filter/search/pagination hasil, buka detail dan unduh CSV/XLSX. |
| CLB-09 | Pilih file lain menghapus hasil yang tidak lagi sesuai file saat ini atau mempertahankan hasil lama dengan label jelas sampai analisis baru selesai. |

Templat target memakai satu baris per produk dan ID transaksi yang sama untuk produk dalam keranjang. Jika data aktual model membutuhkan format feature-only atau field lain, schema templat generasi backend menyesuaikan kebutuhan yang sudah diverifikasi.

**Flow:** pilih metode → unduh templat → unggah → preview → perbaiki bila invalid → analisis → hasil per ID → unduh. Tidak ada training baru.

**Contoh ilustrasi tabel hasil (bukan hasil model):**

| ID transaksi | Isi | K-Means | AH | Status |
| --- | --- | --- | --- | --- |
| T001 | Coffee, Bread | Cluster 1 | Cluster 2 | Berhasil |
| T002 | Tea | Cluster 0 | Cluster 0 | Berhasil |

---

## 12. Persyaratan fungsional Rekomendasi Produk — Asosiasi

### 12.1 Aturan dasar UI dan bahasa

Menu /association memiliki empat tab. Gunakan ECLAT, FP-Growth, atau kedua metode. Produk diambil dari katalog yang kompatibel dengan aturan tersimpan. Tampilkan keterangan jika katalog hanya mencakup item yang terwakili oleh hasil mining.

| Metrik | Label pengguna | Nilai yang dipakai API |
| --- | --- | --- |
| Support | Porsi seluruh transaksi | Proporsi 0–1 |
| Confidence | Porsi transaksi pemicu yang juga memuat pasangan | Proporsi 0–1 |
| Lift | Kekuatan hubungan | Rasio |

Filter lanjutan menampilkan istilah teknis dan bantuan. Nilai default dan batas hasil mining berasal dari metadata bila tersedia. Filter menyaring artefak yang sudah ada. Input persentase UI dikonversi ke proporsi API sebelum dikirim. Jangan menyatakan slider mampu menemukan aturan yang belum tersimpan.

Jika data contoh terdiri dari 100 transaksi, 20 memuat Pastry, 50 memuat Coffee, dan 12 memuat keduanya, maka support Pastry → Coffee 0,12, confidence 0,60, lift 1,20. UI menjelaskan "12 dari 20 transaksi yang memuat Pastry juga memuat Coffee." Gunakan jumlah tersebut hanya untuk fixture contoh; hasil asli berasal dari rules dan denominator yang diketahui.

### 12.2 Pola pembelian — FR-AS-PATTERNS

| ID | Persyaratan |
| --- | --- |
| ASP-01 | Pilih satu atau beberapa produk pemicu dari katalog, metode, serta urutan hasil. |
| ASP-02 | Filter lanjutan minimum support/confidence/lift sesuai artefak dan unit yang jelas. |
| ASP-03 | Klik Tampilkan pola → POST /association/rules/query. |
| ASP-04 | Backend menampilkan aturan yang antecedent-nya sesuai pilihan pemicu. Jika mode pencocokan subset dipakai, seluruh syarat antecedent tetap terlihat. |
| ASP-05 | Tabel/cards memuat produk pemicu/pasangan, tiga metrik, algoritma sumber, penjelasan, pencarian, sort/pagination. |
| ASP-06 | Detail aturan menampilkan antecedent, consequent, count bila diketahui, support, confidence dan lift. |
| ASP-07 | Tidak ada hasil → jelaskan filter/aturan yang tidak tersedia; user dapat reset atau memilih produk lain. |

Default mode query exact untuk pilihan pemicu tunggal/kombinasi; pengguna dapat memilih mode subset untuk menemukan aturan yang dipenuhi oleh pilihan produk. Mode exact mencegah syarat produk tambahan tersembunyi. Pada kedua mode, daftar antecedent selalu terlihat.

**Flow:** pilih produk awal + metode → pilih filter/urut → Tampilkan pola → aturan hasil query → lihat alasan → beralih ke Satu keranjang atau Paket produk sesuai kebutuhan.

### 12.3 Satu keranjang — FR-AS-SINGLE

| ID | Persyaratan |
| --- | --- |
| ASS-01 | ProductPicker dengan pencarian, multi-select dan removable chip. Kuantitas umumnya tidak diperlukan ketika aturan menggunakan keberadaan produk. |
| ASS-02 | GET /catalog konteks association serta /association/config untuk metadata filter. |
| ASS-03 | POST /association/recommend berisi daftar product_key, algoritma dan filter. |
| ASS-04 | Backend mencocokkan aturan yang seluruh antecedent-nya subset keranjang. |
| ASS-05 | Kandidat rekomendasi berupa consequent yang belum ada pada keranjang. Dedup kandidat dengan menyimpan aturan sumber. |
| ASS-06 | Urutan default menggunakan confidence menurun, lift menurun, support menurun, lalu key stabil untuk tie-break. Nilai yang tidak tersedia ditempatkan terakhir. |
| ASS-07 | Kartu hasil menunjukkan produk, metode sumber, ranking, alasan, dan Lihat alasan. User dapat menambah rekomendasi ke keranjang sebagai simulasi, lalu mencari ulang. |
| ASS-08 | Produk tanpa aturan, produk yang tidak dikenal, dan keranjang kosong memiliki pesan berbeda. Tidak memaksakan rekomendasi. |

Aturan ranking merupakan keputusan implementasi awal yang bisa direvisi setelah audit hasil mining. Gunakan satu fungsi ranking yang sama untuk single dan batch dan jelaskan dasar peringkat. Jika beberapa aturan menghasilkan kandidat sama, pilih aturan terbaik berdasarkan sort sebagai alasan utama, simpan sumber lainnya. Bila kedua algoritma dipilih, tampilkan kandidat gabungan beserta evidence per metode; jangan merata-ratakan confidence atau lift seenaknya.

**Flow:** pilih isi keranjang → pilih metode → Cari rekomendasi → match aturan → keluarkan produk yang sudah dipilih → ranking → hasil & alasan → ubah keranjang.

Untuk aturan dengan consequent multi-item, hanya saran bagian produk yang belum ada. Pada detail, tunjukkan bahwa nilai confidence/support/lift mengukur aturan utuh. Jangan mengatributkan nilai tersebut seolah-olah aturan khusus masing-masing produk.

### 12.4 Banyak keranjang — FR-AS-BATCH

| ID | Persyaratan |
| --- | --- |
| ASB-01 | Unduh templat association (ID keranjang dan produk, format aktual dari schema). |
| ASB-02 | Unggah CSV/XLSX, preview melalui /association/batch/preview. |
| ASB-03 | Normalisasi produk, cek ID dan kolom, group per ID keranjang, tampilkan preview/validasi. |
| ASB-04 | Pilih metode dan filter, jalankan /association/batch/recommend setelah valid. |
| ASB-05 | Panggil fungsi recommendation yang sama dengan single untuk setiap keranjang. |
| ASB-06 | Tabel per ID memuat isi, rekomendasi per metode, status, alasan/detail. |
| ASB-07 | Ringkasan jumlah keranjang valid, keranjang dengan/tanpa rekomendasi dan kegagalan teknis. No match merupakan hasil valid. |
| ASB-08 | Search/filter, lihat alasan per baris, unduh hasil CSV/Excel. |

**Flow:** unduh templat → unggah → preview → perbaiki error jika ada → pilih algoritma → Cari rekomendasi → tabel per ID + ringkasan → unduh.

**Contoh ilustrasi:**

| ID keranjang | Isi keranjang | ECLAT | FP-Growth | Status |
| --- | --- | --- | --- | --- |
| K01 | Pastry | Coffee | Coffee | Ada rekomendasi |
| K02 | Coffee, Bread | — | — | Tidak ada aturan cocok |

Pertahankan K02 dalam output unduhan. Jika algoritma tertentu tidak tersedia, beri status unavailable untuk algoritma tersebut, bukan no match.

### 12.5 Paket produk — FR-AS-BUNDLES

| ID | Persyaratan |
| --- | --- |
| ASU-01 | Pilih produk anchor opsional, ukuran paket, metode dan filter yang relevan. Ukuran yang tersedia berasal dari itemsets/aturan yang valid. |
| ASU-02 | POST /association/bundles/query. |
| ASU-03 | Ambil frequent itemsets atau union antecedent+consequent yang tervalidasi sebagai kandidat. |
| ASU-04 | Dedup berdasarkan himpunan produk, sehingga Coffee + Bread tidak muncul dua kali sebagai Bread + Coffee. |
| ASU-05 | Porsi seluruh transaksi menggunakan support itemset atau support joint aturan yang konsisten. Jika kedua sumber tidak tersedia/kompatibel, jangan mengarang support. |
| ASU-06 | Urutkan paket berdasarkan support menurun, kemudian kunci stabil. Jika pengguna memilih sort lain, gunakan metrik dengan definisi jelas dan ketersediaan tepat. |
| ASU-07 | Card/tabel paket menampilkan kombinasi, asal metode, support/count bila ada, alasan dan aturan berarah yang mendukung. |
| ASU-08 | Pengguna dapat mengunduh daftar paket hasil query atau reset filter. |

Confidence dan lift tidak menjadi metrik simetris sebuah paket. Jika ditampilkan, labeli sebagai ukuran aturan berarah yang mendukung paket. Tidak ada penetapan harga promo otomatis, klaim keuntungan, atau pasangan produk yang tidak didukung data mining.

**Flow:** tentukan anchor/ukuran → Cari paket → filter kandidat → dedup → hasil paket dan alasan → unduh.

---

## 13. Persyaratan fungsional Model Analytics

Model Analytics menggabungkan model information dan model evaluation. Menu ini menjelaskan data, feature engineering, konfigurasi, hasil, dan evaluasi aktual. Jangan meniru nilai skor ilustrasi pada presentasi.

### 13.1 Tab Clustering — FR-MOD-CL

| ID | Isi |
| --- | --- |
| MAC-01 | Kartu K-Means dan AH, deskripsi cara kerja dan tujuan |
| MAC-02 | Daftar fitur beserta tipe, definisi, urutan, preprocessing, dan versi environment |
| MAC-03 | Konfigurasi aktual, jumlah cluster, linkage/jarak atau parameter terkait jika tersedia |
| MAC-04 | Distribusi, profil cluster dan data evaluasi yang terverifikasi |
| MAC-05 | Silhouette Score, Davies–Bouldin Index dan metrik lain jika benar-benar tersedia atau dihitung dari data serta label yang sah |
| MAC-06 | Tabel dan chart perbandingan per metrik dengan informasi kesetaraan data/preprocessing |
| MAC-07 | Informasi strategi prediksi transaksi baru dan status kesiapan AH |
| MAC-08 | Lihat profil/pengujian → Pola Belanja |

Silhouette yang lebih tinggi dan Davies–Bouldin yang lebih rendah merupakan indikator yang arahnya berbeda. Perbandingan langsung hanya jika konteks evaluasi sebanding. Jangan memberi kesimpulan berupa akurasi klasifikasi untuk clustering tanpa label acuan atau evaluasi yang sesuai.

### 13.2 Tab Asosiasi — FR-MOD-AS

| ID | Isi |
| --- | --- |
| MAA-01 | Kartu ECLAT dan FP-Growth, penjelasan cara kerja masing-masing |
| MAA-02 | Jumlah transaksi mining, representasi data dan threshold yang sebenarnya |
| MAA-03 | Frequent itemsets, jumlah aturan dan ringkasan distribusi yang benar-benar tersedia |
| MAA-04 | Detail support, confidence, lift beserta cara memahami nilai |
| MAA-05 | Perbandingan jumlah itemsets/aturan, kesamaan aturan dan perbedaan jika data/threshold setara |
| MAA-06 | Runtime hanya jika ada pengukuran yang sebanding; rincian kondisi evaluasi |
| MAA-07 | Lihat aturan → Pola pembelian atau tabel detail yang memakai service query asosiasi |

**Flow Model Analytics:** pilih tab → GET /models?category=... → tampilkan status dan metadata → baca fitur/konfigurasi → lihat skor dan grafik → gunakan fitur pengujian yang terkait.

Jika rules kedua metode identik dan sumber setara, tampilkan bahwa hasilnya dapat sama. Jangan membuat ranking metode berdasarkan hanya jumlah aturan. Nilai yang belum tersedia diberi tanda — (belum tersedia), disertai sumber yang belum ditemukan.


---

## 14. Kontrak REST API Flask

API menggunakan prefix /api/v1. Semua contoh berikut mendefinisikan kontrak aplikasi yang diusulkan. Field model-specific pada schema dan nilai hasil menggunakan isi model terverifikasi. Contoh respons bertanda ilustratif dipakai untuk menerangkan struktur JSON dan fixture test; jangan dimasukkan sebagai respons produksi.

### 14.1 Standar HTTP dan serialisasi

- Gunakan JSON UTF-8 untuk request biasa dan response data.
- Gunakan multipart/form-data khusus upload. Client membangun FormData dan membiarkan browser menentukan boundary Content-Type.
- Gunakan HTTP status yang tepat. Respons sukses dan gagal menggunakan satu envelope yang konsisten.
- Serialisasikan ndarray, scalar NumPy, timestamp, NaN, Infinity dan tipe Pandas menjadi bentuk JSON yang valid. NaN/Infinity pada metrik tak tersedia menjadi null dengan alasan status. Input angka non-finite ditolak.
- Semua ID transaksi/keranjang berupa string; jangan mengonversi ID menjadi integer.
- Persentase pada API berupa proporsi 0–1. Format tampilan dengan Intl.NumberFormat id-ID. Lift berupa rasio.
- request_id berguna untuk debugging. Metadata internal, path absolut file, stack trace dan informasi sensitif tidak dikirim ke browser.
- Data yang sama ditangani secara deterministik. Urutan tie-break dan pagination stabil.

**Success JSON**

```json
{
  "ok": true,
  "data": {},
  "request_id": "example-request-id",
  "warnings": []
}
```

**Error JSON**

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa data yang dimasukkan.",
    "details": [
      {
        "field": "field_id_dari_schema",
        "row": null,
        "message": "Nilai wajib diisi."
      }
    ]
  },
  "request_id": "example-request-id"
}
```

| HTTP status | Kapan digunakan |
| --- | --- |
| 200 | Request berhasil, termasuk hasil kosong atau preview dengan status validasi yang terstruktur |
| 400 | JSON/query tidak valid, field request wajib tidak ada |
| 404 | Resource atau identifier tertentu tidak ditemukan |
| 409 | Schema versi tidak cocok atau file analisis berbeda dari file preview |
| 413 | Ukuran request/file melampaui batas |
| 415 | Format file atau media type tidak didukung |
| 422 | Payload terbaca namun nilai tidak valid untuk operasi, termasuk batch run yang gagal validasi |
| 429 | Batas beban/rate limit tercapai jika diterapkan |
| 503 | Capability/data/model yang diminta tidak tersedia |
| 500 | Kesalahan internal yang tak terduga |

Status preview dengan file yang terbaca tetapi memiliki kesalahan pada baris dapat tetap 200 karena preview berhasil dan siap=false. Request analisis file yang tidak valid dikembalikan 422. Kesalahan jaringan dibedakan dari kosongnya data.

Untuk request perbandingan yang valid dengan minimal satu model siap, respons dapat berisi hasil tiap algoritma secara eksplisit dengan status dan reason. Jika semua algoritma yang diminta tidak tersedia, gunakan 503. Inferensi parsial tidak direpresentasikan sebagai keberhasilan total.

### 14.2 Daftar endpoint

Semua path di bawah relatif terhadap /api/v1.

| Method | Endpoint | Tujuan |
| --- | --- | --- |
| GET | /health | Status API dan kesiapan per resource/capability |
| GET | /catalog | Produk untuk picker, pencarian/pagination dan cakupan katalog |
| GET | /dashboard | KPI, filter aktif, chart dan ringkasan data historis |
| GET | /dataset/info | Metadata dataset dan schema kolom |
| GET | /dataset/rows | Tabel items atau transactions dengan filter, sort, pagination |
| GET | /dataset/transactions/<transaction_id> | Detail isi transaksi historis |
| GET | /clustering/schema | Schema input berdasarkan mode dan algoritma |
| GET | /clustering/profiles | Distribusi dan profil kelompok |
| POST | /clustering/predict | Inferensi satu transaksi manual atau keranjang |
| POST | /clustering/batch/preview | Pratinjau dan validasi file clustering |
| POST | /clustering/batch/predict | Inferensi sejumlah transaksi dalam file |
| GET | /association/config | Schema keranjang/templat dan batas mining per metode |
| POST | /association/rules/query | Query rules sesuai produk dan filter |
| POST | /association/recommend | Saran untuk satu keranjang |
| POST | /association/batch/preview | Pratinjau dan validasi file keranjang |
| POST | /association/batch/recommend | Saran untuk banyak keranjang |
| POST | /association/bundles/query | Query paket berdasarkan itemsets/rules |
| GET | /models | Informasi, konfigurasi dan evaluasi per kategori/model |
| GET | /templates | Unduh templat CSV/XLSX sesuai task serta schema |
| POST | /exports/<kind> | Ekspor snapshot hasil yang sedang ditampilkan |

### 14.3 Health dan catalog

GET /health selalu menunjukkan kondisi resource yang dapat dijangkau dari API, walaupun beberapa fitur belum siap. Contoh isi data:

```json
{
  "service": "bakalytics-api",
  "status": "degraded",
  "dataset": { "status": "unavailable", "reason": "Dataset acuan belum ditemukan." },
  "algorithms": [
    {
      "id": "kmeans",
      "status": "degraded",
      "capabilities": {
        "manual": { "status": "ready", "reason": null },
        "cart": { "status": "ready", "reason": null },
        "batch": { "status": "ready", "reason": null },
        "profiles": { "status": "unavailable", "reason": "Profil kelompok belum tersedia." }
      }
    }
  ]
}
```

Contoh di atas ilustratif. Implementasi menampilkan keempat algoritma, dan status model dihitung dari capability. Status root dapat ready atau degraded; jika proses tidak berjalan, frontend menghadapi network error.

GET /catalog?purpose=association&algorithms=eclat,fpgrowth&q=cof&page=1&page_size=20

- purpose dapat clustering atau association.
- algorithms ID valid dalam kategori; default metode yang siap sesuai purpose.
- Respons data berisi items [{key, label, supported_algorithms}], coverage (full atau partial), source_label, page, page_size, total.
- Sumber katalog menentukan cakupan. Jika hanya satu metode mengenal produk, pilih strategi eligibility per metode dan selalu tandai metode yang didukung. Jangan mengubah nama produk tanpa aturan yang diverifikasi.

### 14.4 Dashboard dan dataset

GET /dashboard?from=2017-03-01&to=2017-03-07&day_type=weekday (tanggal ilustratif).

Respons data memuat:

```json
{
  "source": {"name": "The Bread Basket", "period_start": null, "period_end": null},
  "filters": {"from": null, "to": null, "day_type": "all"},
  "kpis": {
    "transactions": 0,
    "unique_products": 0,
    "average_items": null,
    "item_definition": null
  },
  "charts": {
    "transactions_by_date": [],
    "transactions_by_period": [],
    "top_products": []
  },
  "insights": []
}
```

Nilai nol di atas struktur untuk subset benar-benar kosong. Bila dataset tidak tersedia, gunakan 503 dengan reason; jangan mengembalikan nol seolah-olah dataset berhasil dimuat. Chart data menggunakan pasangan key date/period/product dan value count, beserta kategori yang tidak diketahui bila ada. API /dataset/info memberi source, kolom [{source_name, canonical_name, data_type, description}], statistik, rentang tanggal/kategori aktual dan provenance.

GET /dataset/rows:

| Query | Default/aturan |
| --- | --- |
| view | items atau transactions |
| q | String pencarian ID/produk |
| from, to | YYYY-MM-DD, opsional |
| day_type, time_period | Sesuai pilihan kategori yang tersedia dari API |
| sort, direction | Kolom yang diizinkan untuk view, asc/desc |
| page, page_size | Default 1 dan 20, batas ukuran sesuai konfigurasi |

Respons data berisi rows, columns [{key,label,type}], page, page_size, total; total adalah jumlah item pada view/filter. Untuk view=transactions, rows menyertakan transaction_id dan produk yang dikelompokkan. GET /dataset/transactions/<transaction_id> memakai ID yang telah di-URL-encode dan mengembalikan rincian transaksi lengkap.

### 14.5 Schema dan profil clustering

GET /clustering/schema?algorithms=kmeans,agglomerative&mode=manual

Contoh struktur data schema, dengan field ilustratif:

```json
{
  "schema_version": "example-schema-v1",
  "algorithms": ["kmeans"],
  "mode": "manual",
  "input_fields": [
    {
      "id": "total_items",
      "label": "Jumlah item",
      "type": "integer",
      "required": true,
      "min": 1,
      "max": null,
      "step": 1,
      "options": [],
      "help": "Sesuai definisi jumlah item pada training.",
      "required_by": ["kmeans"]
    }
  ],
  "feature_order_by_algorithm": {"kmeans": ["actual_feature_name"]},
  "capabilities": {"kmeans": {"status": "ready", "reason": null}},
  "template_fields": []
}
```

schema_version merupakan versi/hash mapping yang ditetapkan backend. GET dengan mode=cart mengembalikan input_fields untuk context tambahan, sedangkan daftar items dibentuk dari katalog. Mode=batch mengembalikan template_fields berisi spesifikasi kolom file per baris. Jika kombinasi metode membutuhkan field tambahan, schema menggabungkan hanya field input yang memiliki definisi sama dan memisahkan field yang berbeda makna.

GET /clustering/profiles?algorithm=kmeans mengembalikan algorithm, source/reference scope, total_transactions, clusters [{cluster_id, cluster_name, count, share, feature_summary, description}], dan projection jika terverifikasi. Semua metrik tak tersedia berupa null/array kosong dengan reason.

### 14.6 Single clustering request

POST /clustering/predict, contoh bentuk JSON mode manual:

```json
{
  "mode": "manual",
  "algorithms": ["kmeans", "agglomerative"],
  "schema_version": "example-schema-v1",
  "fields": {
    "total_items": 3,
    "unique_items": 2
  }
}
```

Field dan versi nyata diambil dari GET schema. Contoh concrete di atas belum tentu sesuai dengan model yang tersedia.

Mode cart:

```json
{
  "mode": "cart",
  "algorithms": ["kmeans", "agglomerative"],
  "schema_version": "example-schema-v1",
  "items": [
    {"product_key": "coffee", "quantity": 2},
    {"product_key": "bread", "quantity": 1}
  ],
  "context": {
    "date_time": "2017-03-01T09:15:00"
  }
}
```

product_key, konteks dan tipe field mengikuti katalog/schema aktual. Date_time contoh merupakan waktu lokal yang terdefinisi. Backend mengubah menjadi fitur sesuai adapter. Client tidak mengirim feature vector scaled atau label prediksi yang akan dipercaya backend.

Respons data ilustratif:

```json
{
  "mode": "manual",
  "schema_version": "example-schema-v1",
  "results": [
    {
      "algorithm": "kmeans",
      "status": "success",
      "cluster_id": 1,
      "cluster_name": null,
      "features_used": {"total_items": 3, "unique_items": 2},
      "description": null,
      "inference_strategy": "kmeans_predict",
      "reason": null
    },
    {
      "algorithm": "agglomerative",
      "status": "unavailable",
      "cluster_id": null,
      "cluster_name": null,
      "features_used": {},
      "inference_strategy": null,
      "description": null,
      "reason": "Referensi inferensi belum terverifikasi."
    }
  ]
}
```

Label 1 pada contoh bukan hasil nyata. features_used berisi fitur interpretable sebelum scaling atau informasi relevan yang sudah terverifikasi. Jika cluster_name atau description tidak tersedia, UI memakai Cluster <label> dengan penjelasan keterbatasan profil.

### 14.7 Association config dan rule query

GET /association/config?algorithms=eclat,fpgrowth mengembalikan schema_version, metadata per metode, batas mining yang diketahui, satuan, ukuran itemsets yang tersedia, template_fields untuk batch dan capability.

POST /association/rules/query:

```json
{
  "algorithms": ["eclat", "fpgrowth"],
  "antecedents": ["pastry"],
  "match": "exact",
  "filters": {"min_support": null, "min_confidence": null, "min_lift": 1.0},
  "sort": "confidence_desc",
  "page": 1,
  "page_size": 20
}
```

match dapat exact atau subset. Jika filter null artinya tidak menambahkan batas baru terhadap aturan yang tersimpan. Allowlist sort mencakup confidence_desc, support_desc, lift_desc. Tolak parameter tidak dikenal atau tidak sesuai tipe. Pada pilihan kedua metode dengan threshold berbeda, respons menyertakan warning yang menjelaskan batas masing-masing sumber.

Respons data berisi rows, page, page_size, total, filters, warnings/model statuses yang relevan. Setiap row berisi rule_id, algorithm, antecedents, consequents, support, confidence, lift, count jika tersedia, dan explanation. Aturan identik dapat ditampilkan bersama evidence per metode pada UI, tetapi API tidak melebur metrik antar sumber tanpa pemeriksaan kesetaraan.

### 14.8 Single recommendation

POST /association/recommend:

```json
{
  "algorithms": ["fpgrowth"],
  "schema_version": "example-association-v1",
  "products": ["pastry"],
  "filters": {"min_support": null, "min_confidence": null, "min_lift": null},
  "limit": 10
}
```

products adalah himpunan product_key yang dipilih, tanpa quantity jika representasi rules biner. Limit merupakan jumlah kandidat unik, default awal 10 dan dapat diatur sesuai pengalaman pengguna. Response data ilustratif:

```json
{
  "products": ["pastry"],
  "status_by_algorithm": {"fpgrowth": "success"},
  "recommendations": [
    {
      "product_key": "coffee",
      "label": "Coffee",
      "algorithms": ["fpgrowth"],
      "rank": 1,
      "explanation": "12 dari 20 transaksi Pastry juga memuat Coffee.",
      "evidence": [
        {
          "rule_id": "illustrative-rule",
          "algorithm": "fpgrowth",
          "antecedents": ["pastry"],
          "consequents": ["coffee"],
          "support": 0.12,
          "confidence": 0.60,
          "lift": 1.20,
          "support_count": 12,
          "antecedent_count": 20,
          "transaction_count": 100
        }
      ]
    }
  ],
  "message": null
}
```

Contoh numeric hanya untuk pengujian fixture. Bila fungsi match tidak menemukan kandidat, recommendations berupa array kosong; status no_match untuk algoritma yang berjalan dan message menjelaskan keadaan. Produk telah ada dalam consequent keranjang yang utuh menghasilkan no_match jika tidak ada kandidat lain.

Untuk hasil gabungan, response menyimpan evidence bagi tiap algoritma dan status per metode. UI dapat menampilkan tab/mode pembanding serta hasil yang sama dan berbeda.

### 14.9 Query paket produk

POST /association/bundles/query:

```json
{
  "algorithms": ["eclat", "fpgrowth"],
  "anchor_products": ["pastry"],
  "size": 2,
  "filters": {"min_support": null},
  "sort": "support_desc",
  "page": 1,
  "page_size": 20
}
```

anchor_products kosong berarti semua kandidat; jika terisi, kombinasi harus mencakup seluruh anchor. size mengikuti opsi yang ada. Response data berisi rows [{bundle_id, products, algorithms, support_by_source, count_by_source, supporting_rules, explanation}], pagination dan warning. Support/denominator antar metode ditampilkan terpisah bila konteks berbeda. Pengurutan gabungan memilih support terbesar yang tersedia sebagai kunci tampilan dengan sumber diungkapkan; pengguna dapat memilih metode tunggal untuk ranking yang lebih konsisten. Jika memakai filter confidence atau lift sebagai opsi tambahan di UI, filter tersebut berlaku eksplisit terhadap supporting_rules berarah, tidak terhadap bundle sebagai himpunan.

### 14.10 Model Analytics

GET /models?category=clustering atau category=association. Opsional algorithm untuk detail model tertentu. Response data memiliki models array. Setiap entri berisi algorithm, display_name, status/capabilities, source_dataset, feature/input_schema_summary atau basket_representation, preprocessing_summary, parameters, result_summary, metrics [{key,label,value,unit,scope,status,source}], versions, comparison_context, artifact_names, limitations. Artifact names berupa path relatif yang aman untuk informasi, tanpa akses download Joblib publik. 

Metrik tidak tersedia diberi status unavailable dan value null. Scope menjelaskan apakah metrik dihitung pada training, data uji, atau data yang ditentukan notebook. Comparison context menyatakan apakah metrik sebanding dan alasannya. Model Analytics menggunakan response yang sama sebagai sumber card dan chart, bukan daftar nilai hard-coded.

### 14.11 Batch preview dan run

Endpoint batch menerima multipart/form-data.

| Part | Jenis | Keterangan |
| --- | --- | --- |
| file | Binary CSV/XLSX | File pilihan pengguna |
| algorithms | JSON string | Array ID algoritma sesuai kategori |
| schema_version | String | Versi schema yang diambil dari API |
| filters | JSON string opsional | Untuk batch asosiasi |
| limit | String angka opsional | Batas kandidat per keranjang asosiasi |
| preview_digest | String | Pada run, hash SHA-256 file preview sebelumnya |

Preview menghitung SHA-256 file agar file yang dianalisis sama dengan yang dipratinjau, memvalidasi schema serta memberi ringkasan. Backend tidak perlu menyimpan file. Frontend menyimpan objek File selama halaman aktif dan mengirim ulang file saat pengguna menekan analisis. Preview ulang jika file, model, schema atau ketentuan yang memengaruhi validasi berubah.

Contoh bentuk response preview:

```json
{
  "ready": true,
  "schema_version": "example-schema-v1",
  "file_name": "transaksi.csv",
  "preview_digest": "example-digest",
  "row_count": 4,
  "transaction_count": 3,
  "valid_transactions": 3,
  "invalid_transactions": 0,
  "preview_rows": [],
  "preview_transactions": [],
  "errors": [],
  "warnings": [],
  "errors_total": 0
}
```

Error item minimal memiliki row, transaction_id (jika diketahui), field, code dan message. Preview row maksimum dikonfigurasi (default 20), sehingga jumlah keseluruhan dan subset preview dibedakan. Jika versi schema stale atau digest berbeda, kembalikan 409 dan minta preview ulang.

Run response data memakai struktur:

```json
{
  "task": "clustering",
  "schema_version": "example-schema-v1",
  "algorithms": ["kmeans", "agglomerative"],
  "summary": {
    "total_transactions": 3,
    "successful_transactions": 2,
    "partial_transactions": 1,
    "failed_transactions": 0
  },
  "rows": [
    {
      "transaction_id": "T001",
      "products": ["coffee", "bread"],
      "status": "partial",
      "by_algorithm": {
        "kmeans": {"status": "success", "cluster_id": 1, "cluster_name": null},
        "agglomerative": {"status": "unavailable", "reason": "Referensi tidak tersedia."}
      }
    }
  ],
  "charts": [],
  "warnings": []
}
```

Ringkasan contoh tidak merepresentasikan semua rows pada potongan JSON. Pada implementasi, rows lengkap satu row per ID, summary konsisten dengan seluruh rows. Definisi sukses berarti seluruh metode yang diminta diproses, partial berarti sebagian metode berhasil, failed berarti semua metode gagal. Pada asosiasi, no_match dihitung sebagai proses yang berhasil karena hasil valid memang kosong. Tambahkan recommended_transactions dan no_recommendation_transactions serta distribution per model yang relevan. Status unavailable/failed tetap dibedakan.

### 14.12 Template dan export

- GET /templates?task=clustering&algorithms=kmeans,agglomerative&format=xlsx (atau task=association dan format=csv). Backend membentuk file dari schema template hasil audit, dengan header canonical input file dan contoh yang jelas jika disediakan. Templat tidak boleh mengandung data pribadi pengguna.
- POST /exports/<kind> dengan kind yang diizinkan clustering-batch, association-batch, bundles, format csv/xlsx. Body mengandung format dan snapshot data hasil backend yang sedang ditampilkan di UI. Validasi type/kolom sesuai kind, jumlah rows dan batas ukuran. Backend menulis file berdasarkan whitelist kolom, tanpa menjalankan ulang inferensi.
- Export merupakan unduhan tampilan hasil, bukan sertifikat keaslian data yang dikirim client. Untuk versi awal tidak perlu database atau menyimpan seluruh hasil batch di server hanya untuk ekspor.
- Nama file aman dan deskriptif seperti bakalytics-clustering-hasil.csv. Kirim Content-Disposition attachment dan MIME type yang sesuai. Error ekspor menggunakan JSON error envelope.
- Frontend menerima blob, membuat object URL, memicu download, kemudian revoke URL. Jangan menampilkan sukses sebelum response berhasil dan file siap disediakan.

---

## 15. Implementasi backend per layanan dan algoritma

### 15.1 App factory dan wiring

Buat Flask create_app pada backend/app.py. App factory memuat konfigurasi dengan root path yang benar, menginisialisasi registry, mendaftarkan blueprint semuanya di prefix /api/v1, mengatur batas upload serta error handler.

Contoh alur skeleton konseptual:

```python
def create_app():
    app = Flask(__name__)
    # Load configuration and set MAX_CONTENT_LENGTH.
    # Build registry with explicit ARTIFACTS.
    # Load verified metadata/adapters and register readiness.
    # Initialize dataset repository if configured.
    # Register blueprints under /api/v1.
    # Register JSON error handlers and request IDs.
    return app
```

Skeleton di atas menunjukkan urutan tanggung jawab. Import dan implementasi sesungguhnya dibuat agent sesuai modul yang ada. Gunakan context aplikasi/service injection (misalnya app.extensions) agar test dapat memberikan fixture, tanpa memuat model produksi di unit test. Hindari melakukan training atau load file berulang pada setiap request. Caching objek yang bersifat read-only per proses Flask diperbolehkan; worker yang berbeda dapat memiliki instance model masing-masing.

### 15.2 Model registry

1. Baca manifest eksplisit dan metadata.
2. Periksa versi runtime yang relevan. Jika tidak cocok, tandai capability yang dilayani model dan diagnosa sebelum menggunakan model tersebut.
3. Muat objek Joblib tepercaya melalui adapter masing-masing.
4. Muat reference AH dan scaler yang sesuai.
5. Muat serta normalisasi rules/itemsets ECLAT dan FP-Growth melalui parser tervalidasi.
6. Validasi konsistensi feature order, dimensi, dtype, label dan tipe objek.
7. Buat registry capability, catat alasannya bila ada masalah.
8. Sediakan object/service siap pakai untuk route. Jika metadata profil/evaluasi tidak ada, model prediksi yang telah terbukti tetap dapat berfungsi.
9. Log informasi diagnostik lokal tanpa mencetak data sensitif atau stack trace ke API publik.

Registry tidak boleh mengganti kmeans.joblib dengan agglomerative.joblib ketika salah satu bermasalah. Jika proses startup dapat lanjut dalam mode degraded, /health menampilkan statusnya dan data masih dapat digunakan oleh fitur lain.

### 15.3 Dataset service

- Membaca dataset mentah sekali per proses atau melalui cache yang sesuai. Terapkan mapping kolom kanonis dan preprocessing yang diperlukan untuk tampilan historis, dengan provenance jelas.
- Menyediakan metadata, katalog produk, statistik dasar, filter periode/hari/waktu, dan pengelompokan keranjang.
- Menghitung KPI berdasarkan definisi pada bagian 7. Bandingkan ringkasan terhadap sumber data.
- Menyediakan query baris/transaksi dengan search, sort, pagination, dan detail per ID.
- Menjaga data historis immutable selama operasi batch dan filter. Pandas groupby, pivot atau agregasi hanya digunakan bila logika terverifikasi.

### 15.4 Preprocessing service clustering

Sediakan fungsi terpisah untuk mode manual, cart, dan batch yang mengembalikan feature values sesuai mapping masing-masing model. Ketiganya bermuara pada satu fungsi assembly vector/transform model-specific.

```text
manual fields / cart items+context / grouped batch rows
      ↓
validasi sumber input dan mapping schema
      ↓
feature engineering sesuai notebook per algoritma
      ↓
ordered raw feature vector (kolom dan tipe sesuai training)
      ↓
encoder/scaler transform dari artefak yang tepat, jika memang diperlukan
      ↓
inferensi model yang dipilih
      ↓
label + profil/evidence yang tersedia
```

- Periksa apakah pipeline estimator sudah menerima raw feature vector atau memerlukan preprocessing terpisah.
- Pakai scaler.transform, bukan fit atau fit_transform pada input pengguna.
- Jika scaler/estimator menuntut DataFrame dengan nama kolom, bentuk DataFrame dengan nama dan urutan asli. Jika membutuhkan array, bentuk array pada urutan yang benar.
- Validasi dimensi raw dan pascatransform serta tipe nilai finite. Jangan menambah nol, dummy feature, atau mengabaikan field wajib agar model bisa dipanggil.
- Fitur yang memerlukan kategori/produk yang tidak tercakup encoder mengikuti perilaku preprocessing asli. Jika tidak didukung, hentikan inferensi untuk input tersebut dengan pesan jelas.

### 15.5 K-Means

- Muat metadata, estimator dan scaler dari model/kmeans_models/.
- Verifikasi estimator fitted dan kecocokan preprocessing.
- Pada kasus model biasa yang dilatih pada data terstandar, bentuk fitur mentah dengan kolom training, panggil scaler.transform, lalu estimator.predict satu/banyak vektor. Jika notebook menggunakan pipeline gabungan, panggil pipeline yang tepat tanpa double scaling.
- Konversi label ke format JSON. Gunakan profile mapper yang bersumber dari label dan fitur referensi. ID cluster dipertahankan.
- Jangan menjalankan fit, fit_predict, penentuan k baru atau training ulang ketika request masuk.

### 15.6 Agglomerative Hierarchical

AgglomerativeClustering tidak menyediakan metode predict standar untuk sampel baru. Ikuti materi hands-on yang memakai nearest neighbor dari data referensi berlabel, jika implementasi data yang sudah diekspor mendukung.

1. Baca metadata AH, estimator, scaler dan agglo_reference.joblib dari model/agglomerative_models/.
2. Verifikasi struktur objek reference, key/nama field, array data dan label yang benar. Ukuran jumlah referensi harus sama dengan ukuran label, dan ruang feature vector harus sesuai input inferensi.
3. Pastikan reference sudah scaled/encoded atau masih raw. Gunakan transformasi yang benar pada reference dan input baru sehingga berada di ruang yang sama. Jangan scaling ulang reference yang sudah ditransform.
4. Cocokkan metrik jarak dan strategi neighbor dengan notebook atau kode hands-on. Jika menggunakan satu tetangga terdekat, cari jarak minimum dari vektor transaksi baru ke setiap reference lalu ambil label pada indeks yang sesuai. Untuk implementasi lain, ikuti strategi yang benar-benar dikonfirmasi.
5. Gunakan aturan tie-break deterministik yang sejalan dengan referensi.
6. Uji beberapa input yang label referensinya telah dihitung pada Colab. Hasil offline/backend/frontend harus konsisten.
7. Catat inference_strategy sebagai nearest_neighbor_reference atau nama strategi aktual yang diverifikasi.

Pseudo-code ilustrasi untuk nearest neighbor Euclidean (hanya jika audit menunjukkan metrik tersebut):

```python
# x and reference_x must be in the same verified feature space.
distances = np.linalg.norm(reference_x - x, axis=1)
index = int(np.argmin(distances))
cluster_id = reference_labels[index]
```

Jangan memanggil agglomerative.predict() yang tidak tersedia, menjalankan fit_predict untuk transaksi baru, memakai centroid K-Means sebagai pengganti AH, atau menebak reference key. Jika strategi inferensi tambahan belum dapat diverifikasi, tampilkan status yang tepat di fitur prediksi AH. Profil historis masih dapat berjalan bila artefaknya mendukung.

### 15.7 ECLAT dan FP-Growth

Kedua adapter membentuk representasi itemsets/rules kanonis dari CSV masing-masing. ECLAT.py dan notebook ECLAT dapat dibaca sebagai sumber preprocessing/format hasil. Jangan menjalankan seluruh script yang menyebabkan mining ulang saat pengguna meminta rekomendasi.

Langkah:

1. Baca metadata dan header CSV.
2. Parse serta periksa data itemset dan rule. Validasi bahwa antecedent/consequent berupa kumpulan produk yang bermakna, support/confidence sesuai unit, nilai lift valid, dan tidak menciptakan hubungan dari string yang salah dipecah.
3. Normalisasi nama/kunci produk sesuai training. Simpan label display asli dan index aturan untuk pencarian.
4. Jangan melakukan eval pada string rule. Jika representasi CSV menggunakan frozenset(...), buat parser aman yang memahami format terbatas sesuai data aktual; jangan mengevaluasi pemanggilan fungsi dari CSV.
5. Simpan index aturan per metode. Query rule serta match rekomendasi dilakukan berdasarkan filter yang diberikan dan aturan tersimpan.
6. Untuk single/batch, gunakan fungsi yang sama. Pengecekan kandungan antecedent harus menerapkan subset seluruh produk pemicu.
7. Untuk bundling, gunakan itemset atau union berarah yang telah tersedia, dedup berdasarkan set, dan tampilkan support yang sah. Jangan membuat kombinasi baru hanya karena dua pasangan independen muncul.
8. Sertakan source method dan rule_id untuk setiap evidence.

Pseudo-code konseptual:

```python
def recommend_for_basket(basket_keys, rules, criteria):
    basket = set(basket_keys)
    candidates = []
    for rule in rules:
        if not passes_filter(rule, criteria):
            continue
        if not set(rule.antecedents).issubset(basket):
            continue
        for product in set(rule.consequents) - basket:
            candidates.append((product, rule))
    return deduplicate_and_rank(candidates)
```

Implementasi nyata menjaga evidence dari semua metode, sorting deterministik, validasi input dan cakupan katalog. Untuk kinerja yang memadai, gunakan index berdasarkan antecedent jika jumlah aturan besar. Tetap uji hasil terhadap filtering yang benar.

### 15.8 Analytics service

- Baca metadata/hasil evaluasi tersimpan yang terkait estimator atau rules bersangkutan.
- Jika menghitung metrik dari artefak, pastikan fitur/label yang dipakai berasal dari dataset dan preprocessing yang benar; catat scope dan formula.
- Untuk profil cluster, gunakan label dan data referensi yang memiliki keterkaitan baris yang bisa diverifikasi. Jangan memasangkan label dengan baris dataset dari urutan yang belum terbukti.
- Untuk count rules/itemsets, sebutkan sebelum atau sesudah filter penyimpanan sesuai cakupan CSV.
- Untuk perbandingan, bandingkan metode pada data, threshold dan definisi metrik yang sama. Jika tidak setara, tampilkan perbedaan konteks.
- Jangan mengukur runtime pembacaan CSV sebagai runtime mining. Runtime mining hanya dari catatan pengukuran yang benar dan dapat dibandingkan.


## 16. Upload, validasi, hasil batch, dan ekspor

### 16.1 Kontrak common batch

Gunakan parser dan validator bersama untuk preview dan run. Gunakan adapter kategori untuk membentuk transaksi/keranjang setelah parsing. Versi awal dapat memproses file secara sinkron pada ukuran demo yang wajar; batas di bawah adalah rekomendasi awal yang dapat disesuaikan melalui konfigurasi dan performance test.

| Pengaturan | Default usulan | Keterangan |
| --- | --- | --- |
| MAX_UPLOAD_BYTES | 10 MiB untuk file | Batas file; batas HTTP multipart sedikit lebih besar dengan overhead yang diperhitungkan |
| MAX_UPLOAD_ROWS | 20.000 | Batas baris data yang dikembangkan/diperiksa |
| MAX_TRANSACTIONS | 10.000 | Batas ID unik pada batch awal |
| PREVIEW_ROWS | 20 | Jumlah baris/keranjang yang ditampilkan per preview |
| PREVIEW_ERROR_LIMIT | 100 | Maksimum error yang dikembalikan beserta errors_total |
| DEFAULT_PAGE_SIZE | 20 | Ukuran page tabel dataset dan query |
| MAX_PAGE_SIZE | 100 | Batas pagination API |
| RECOMMENDATION_LIMIT | default 10, maksimum awal 50 per keranjang | Batas hasil kandidat unik |
| MAX_EXPORT_ROWS | 20.000 | Selaras dengan pembatasan hasil dan payload |

Batas di atas merupakan pilihan teknis awal untuk aplikasi akademik, bukan fakta dataset. Ukur respons dan memori aktual. Sesuaikan batas proxy/WSGI sesuai kebutuhan agar file valid tidak terhenti sebelum sampai ke Flask. Konfigurasi batas request ekspor mempertimbangkan payload hasil penuh, bukan hanya ukuran file input.

### 16.2 Templat file

Format resmi dihasilkan dari model_schema yang telah diverifikasi. Templat menampilkan header dan contoh penggunaan yang ditandai jelas. Untuk CSV, gunakan UTF-8 (boleh BOM). XLSX memakai sheet data yang jelas; bila lebih dari satu sheet, gunakan aturan pemilihan sheet yang terdokumentasi, default sheet pertama yang sesuai templat.

Contoh ilustrasi bentuk format clustering jika dataset menggunakan unit produk:

```csv
transaction_id,product,quantity,date_time
T001,Coffee,2,2017-03-01T09:15:00
T001,Bread,1,2017-03-01T09:15:00
T002,Tea,1,2017-03-01T13:20:00
```

Contoh ilustrasi association basket:

```csv
basket_id,product
K001,Pastry
K002,Coffee
K002,Bread
```

Nama canonical basket_id pada file diubah ke transaction_id internal dalam hasil batch association agar struktur rows konsisten. UI melabelinya sebagai ID keranjang. Perubahan nama kolom raw, representasi quantity, konteks date_time dan field lain harus dipastikan sebelum menerbitkan templat produksi. Templat tidak memberi janji bahwa produk contoh ada pada katalog model sebelum divalidasi.

### 16.3 Proses validasi

1. Cek media/file extension, ukuran, dan signature/kemampuan parsing. Dukung CSV dan XLSX. Tolak format tidak didukung, file kosong, rusak, encrypted, atau ekstensi macro-enabled yang tidak diperlukan.
2. Parsing CSV dengan UTF-8/UTF-8 BOM yang terdokumentasi. Parsing XLSX dengan pembatasan ukuran/row dan library spreadsheet yang sesuai. Batasi hasil dekompresi XLSX dan worksheet yang diakses sesuai kebutuhan; tolak input yang melampaui limit.
3. Pertahankan ID sebagai string. Jangan menganggap angka Excel yang sudah kehilangan nol awal dapat dipulihkan tanpa informasi dari file.
4. Validasi header, required columns, tipe, nilai kosong dan data finite. Header/kolom tambahan dapat diberi warning atau diabaikan sesuai mapping; jangan memperlakukannya sebagai fitur model otomatis.
5. Normalisasi product key sesuai training. Periksa pemakaian quantity dan date_time hanya jika relevan. Validasi kuantitas positif pada baris yang memang harus berisi unit.
6. Kelompokkan row per ID. Periksa konteks yang seharusnya konsisten pada satu transaksi, misalnya waktu atau jenis hari. Cara penanganan duplikat mengikuti preprocessing asli.
7. Cek validitas feature vector atau representasi basket per transaksi. Unknown product pada association harus memiliki kebijakan yang jelas. Pilihan awal untuk batch ialah menampilkan masalah produk asing sebelum analisis, sehingga pengguna dapat memperbaikinya. Jika audit mengizinkan penanganan produk parsial, tandai produk yang diabaikan dan jangan dianggap berhasil penuh.
8. Kembalikan pratinjau, jumlah baris dan transaksi valid/invalid, errors, warnings, digest, dan readiness.
9. Run harus mengulang validasi. Frontend hanya mengirim file yang sudah ditinjau dan sesuai schema. Jika satu transaksi tidak lolos validasi input yang memblokir, arahkan pengguna memperbaiki sebelum run, sesuai rancangan slide 17.
10. Setelah run dimulai, catat status setiap ID dan metode. Jika kegagalan teknis terjadi pada sebagian input yang valid, pertahankan baris tersebut dengan reason. Jangan menghilangkan ID.

Untuk forecast UI loading, tampilkan indikator sedang memproses, bukan persentase progres palsu. Jika ukuran batch melampaui kemampuan sinkron setelah pengukuran, pertimbangkan job queue atau streaming sebagai pengembangan dengan kontrak yang jelas.

### 16.4 Tabel dan unduhan

Gunakan satu row per ID pada hasil batch. Kolom per algoritma muncul secara kondisional sesuai pilihan. Sertakan field status serta reason. Item rekomendasi dalam multi-produk diekspor memakai pemisah/representasi yang terdokumentasi dan konsisten dengan UI.

Export CSV UTF-8 dengan escape standar CSV dan mitigasi spreadsheet formula injection untuk data teks yang berasal dari input pengguna (misalnya nilai berawalan =, +, -, @ atau karakter kontrol yang relevan). XLSX menulis nilai tak tepercaya sebagai teks, bukan formula. Perlakukan semua cell input sebagai data. Jangan mengekspor path absolut, objek Joblib, atau data yang tidak dibutuhkan.

File hasil berisi seluruh rows hasil yang diminta atau subset filter jika pengguna secara eksplisit memilih ekspor hasil terfilter. Pilihan default adalah seluruh hasil dari batch yang sedang ditinjau. Beri label jelas dan pertahankan nilai sumber. CSV/Excel yang kosong memiliki header dan pemberitahuan bahwa tidak ada baris bila pengguna meminta unduhan yang sah.

---

## 17. Implementasi frontend dan integrasi API

### 17.1 Konfigurasi proxy

Frontend memakai URL relatif /api/v1/... pada browser. Di Next.js, atur server-side environment FLASK_API_ORIGIN dan rewrites ke backend Flask. Contoh next.config.ts yang dapat disesuaikan dengan Next.js versi terpasang:

```ts
import type { NextConfig } from "next";

const flaskOrigin = (
  process.env.FLASK_API_ORIGIN || "http://127.0.0.1:5000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${flaskOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
```

Jangan menyediakan route handler Next.js lain pada prefix yang menyebabkan konflik dengan proxy. Jika deployment menggunakan reverse proxy lain, jaga kontrak origin dan path yang sama serta dokumentasikan. CORS tidak diperlukan untuk browser same-origin melalui rewrites. Jika ada integrasi direct origin lintas port yang memang diperlukan, gunakan origin allowlist yang sesuai dan konfigurasi secara eksplisit. Hindari membuka semua origin tanpa kebutuhan.

### 17.2 API client

Buat src/lib/api.ts yang menangani JSON envelope, error status, request_id, timeout/cancellation dan parsing download. Gunakan TypeScript union atau interface pada src/types/api.ts. Schema dinamis adalah data JSON, bukan kode yang dieksekusi.

Contoh bentuk helper dasar:

```ts
type ApiSuccess<T> = {
  ok: true;
  data: T;
  request_id: string;
  warnings: string[];
};

type ApiFailure = {
  ok: false;
  error: { code: string; message: string; details?: unknown[] };
  request_id?: string;
};

export async function apiJson<T>(
  path: string,
  init?: RequestInit
): Promise<ApiSuccess<T>> {
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    cache: "no-store",
  });
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("json")) {
    throw new Error(`Respons API tidak valid (HTTP ${res.status}).`);
  }
  const body = (await res.json()) as ApiSuccess<T> | ApiFailure;
  if (!res.ok || !body.ok) {
    // Bentuk ApiError terstruktur yang membawa code, details,
    // HTTP status, dan request_id pada implementasi produksi.
    throw new Error(!body.ok ? body.error.message : `HTTP ${res.status}`);
  }
  return body;
}
```

Contoh menunjukkan envelope dan URL relatif. Pada implementasi, validasi bentuk response runtime untuk struktur penting; TypeScript type assertion saja tidak menjamin isi JSON. Tambahkan class ApiError, handling res.json gagal, AbortController, dan pesan retry. JSON body diatur dengan Content-Type application/json hanya pada request JSON. FormData tidak menerima Content-Type manual.

### 17.3 Data fetching dan state per halaman

| Halaman/komponen | Saat dibuka | Saat aksi |
| --- | --- | --- |
| AppShell | GET /health, nama/status fitur | Tampilkan indikasi layanan unavailable bila relevan |
| Dashboard | GET /dashboard | Apply/reset filter, fetch ulang |
| DatasetExplorer | GET /dataset/info dan /dataset/rows | Pencarian/filter, sort, pagination, detail |
| ClusterProfiles | GET /clustering/profiles | Ubah model/cluster, buka pengujian |
| ManualForm | GET /clustering/schema | Submit POST /clustering/predict |
| CartClustering | GET catalog dan schema | Update ringkasan, submit |
| ClusterBatch | GET schema mode batch | Unduh templat, preview, run, export |
| RuleExplorer | GET catalog, config | POST /association/rules/query |
| SingleBasket | GET catalog, config | POST /association/recommend |
| AssociationBatch | GET config dan template | Preview, run, export |
| Bundles | GET catalog dan config | POST bundles/query, export |
| ModelAnalytics | GET /models | Pilih kategori/metrik, buka detail |

- Aksi search dapat memakai debounce 250–350ms untuk mengurangi request bila sesuai. Filter berat dijalankan setelah tombol Terapkan atau Cari.
- Simpan filter/tab dalam URL ketika bermanfaat untuk back/forward; isi keranjang, pilihan File, dan hasil berada pada state sementara, tidak disimpan permanen sebagai histori pengguna.
- Ubah metode → ambil schema baru → reset field yang tidak kompatibel → pertahankan field yang masih sama maknanya.
- Jika input berubah setelah hasil diperoleh, tandai hasil lama sebagai hasil input sebelumnya atau bersihkan secara konsisten. Jangan mengganti label hasil tanpa request baru.
- Abort atau abaikan respons request lama jika pengguna berganti tab/input. File besar tidak boleh dikirim ulang karena render React biasa.
- Tabel historis menggunakan pagination server. Hasil batch pada batas sinkron dapat difilter/paginasi pada client dari snapshot hasil.
- GET resource statis yang stabil dapat dicache secara terkontrol. Hasil prediksi dan unduhan serta filter dinamis tidak boleh tercampur antarpengguna.

### 17.4 Penanganan status dan kesalahan

| State | UI frontend |
| --- | --- |
| Initial / idle | Panduan atau form belum dijalankan |
| Loading | Skeleton/spinner, label aksi, ukuran layout stabil |
| Success | Kartu hasil, tabel/chart, dan feedback |
| Empty/no match | Pesan contextual, reset/filter/pilih ulang |
| Validation | Pesan pada field/baris dan error summary |
| Unavailable | Reason yang jelas untuk dataset/model/capability |
| Network/server error | Retry yang relevan, input dipertahankan |
| Partial | Hasil ready ditampilkan serta status metode/transaksi yang gagal |
| Disabled | Tombol tidak aktif selama proses atau ketika input tidak sah, alasan terlihat |

Gunakan aria-live untuk status hasil dan role alert bila cocok. Loading tidak menggunakan angka progress atau hasil mock. Ketika server offline, frontend tetap menampilkan shell/pesan koneksi; halaman landing dapat dibuka.

### 17.5 Visualisasi dan rendering

Recharts menyediakan komponen chart dengan data props yang diambil dari API. Buat container dengan lebar responsif serta tinggi minimum sesuai DESIGN.md, gunakan warna semantik model/cluster, tooltip yang menampilkan label/unit, dan ringkasan data bila chart kompleks. Tentukan animationDuration/easing sesuai versi dependency yang dipakai. Animasi menggunakan Client Component; hormati prefers-reduced-motion melalui MotionConfig/useReducedMotion dan properti animasi chart yang sesuai.

Aturan:

- Chart tidak boleh menunjukkan nilai target sebelum response data ada.
- Count-up berhenti pada nilai aktual. Tooltip dan export memuat nilai benar.
- Bar dari baseline ke nilai; donut berisi komposisi kategori yang eksklusif pada scope yang benar; line menampilkan waktu aktual; scatter hanya dari koordinat yang sah.
- Chart dengan dataset besar menggunakan agregasi yang sudah dibuat backend atau jumlah titik yang dijelaskan.
- Foto produk boleh digunakan jika asetnya cocok dengan produk yang benar-benar dikenal. Produk tanpa gambar dapat memakai ikon dan nama. Katalog tidak boleh dibatasi ke tiga foto contoh.
- Footer/label menjelaskan sumber dataset dan status yang relevan.

---

## 18. Persyaratan nonfungsional dan keamanan

### 18.1 Konsistensi dan keandalan — NFR-01

- Semua inference reproducible pada input, artifact, preprocessing, strategi serta versi environment yang identik; perbedaan yang tidak dapat dihindari dijelaskan dan diuji.
- Schema input profile dan metadata menggunakan satu sumber mapping yang terverifikasi.
- Route menggunakan service/adapter secara konsisten. Input manual, cart dan batch mempergunakan pipeline yang sama per metode.
- Bug pada satu model tidak menghilangkan status metode yang lain.
- API traceable melalui request_id dan source/provenance.

### 18.2 Responsivitas dan aksesibilitas — NFR-02

Ikuti DESIGN.md. Uji viewport 360, 768, 1024 dan 1440 px; zoom 200%; keyboard Tab, Enter/Space dan Escape untuk dialog/menu. Focus ring terlihat. Label input, alternative text, kontras AA untuk teks, legenda chart serta status tambahan nonwarna. Tabel lebar dapat digulir dalam card. Animasi visual dikurangi ketika pengguna memilih reduced motion.

### 18.3 Performa — NFR-03

- Load model dan rules satu kali per proses backend, bukan setiap request.
- Agregasi historis menggunakan filter/groupby yang efisien. Cache agregasi yang aman berdasarkan sumber dan filter bila diperlukan.
- Gunakan pagination untuk dataset/rules. Hindari merender puluhan ribu row sekaligus.
- Ukur latency actual setelah audit. Target awal lokal yang dapat diukur adalah load data dashboard dan pengujian satu transaksi/keranjang sekitar beberapa detik setelah model siap, tanpa tenggat yang mengorbankan akurasi. Untuk batch, ukur pada 100, 1.000 dan ukuran lebih besar hingga batas yang disepakati.
- Jika terjadi timeout sinkron, ukur bottleneck, perkecil scope sesuai kebutuhan, atau usulkan mekanisme job yang sesuai. Jangan merekayasa output agar respons terlihat cepat.

### 18.4 Keamanan dan privasi — NFR-04

- Joblib dapat menjalankan kode ketika deserialisasi; gunakan hanya file model dari sumber kelompok tepercaya. Jangan menerima upload Joblib/pickle dari pengguna.
- File upload hanya CSV dan XLSX yang sah. Batasi ukuran request, jumlah row, penggunaan memori, dan input yang diekstrak. Validasi kembali di server.
- Gunakan objek file/BytesIO yang dibaca aman atau tempfile dengan nama internal unik. Jika menyimpan sementara, path dibuat server, tidak dari filename pengguna; hapus setelah selesai.
- Jangan simpan file pengguna, model, metadata internal atau secret pada frontend/public. Tidak ada akses filesystem dari parameter API.
- Seluruh string dari CSV/input ditangani sebagai data. Hindari eval, rendering HTML mentah yang tidak perlu, dan spreadsheet formula injection.
- Konfigurasi environment berada di .env lokal yang tidak dikomit. Gunakan .env.example tanpa data sensitif.
- Jalankan Flask development hanya pada host lokal. Deployment yang diakses orang lain memerlukan WSGI server yang sesuai, HTTPS dan pembatasan beban/upload pada proxy. Jangan menyalakan debug pada endpoint publik.
- Karena versi awal tanpa login, hindari menyimpan data pribadi atau memberi akses pada data sensitif. Jika menerapkan penyimpanan sementara, tetapkan masa hidup dan mekanisme pembersihan; rekomendasi utama preview/run stateless mengurangi penyimpanan.
- API menolak input invalid dan memberikan pesan keterbatasan layanan yang aman. Jangan menuliskan stack trace publik.

### 18.5 Compatibilitas dan maintainability — NFR-05

Gunakan modul yang mudah diuji, typed API contracts, komponen reusable, penamaan konsisten, dependency lock dan README perintah menjalankan proyek. Dukung Windows sebagai lingkungan pengguna serta Linux bila digunakan untuk deployment. Hindari hard-coded path drive Windows, akun tertentu, atau alamat IP komputer anggota. Uji lokal tanpa bergantung pada Colab ketika semua artefak yang diperlukan sudah ada.

---

## 19. Setup environment, menjalankan aplikasi, dan deployment

### 19.1 Persiapan data dan dependency

1. Buka root tubes_ildat menggunakan VS Code atau terminal.
2. Periksa manifest pada bagian 4 dan isi metadata sesuai tahap audit. Pastikan model, scaler, reference dan CSV tersedia.
3. Verifikasi versi Python serta sklearn/NumPy/Joblib/Pandas/SciPy pada metadata training. Pilih versi runtime yang kompatibel. Jangan mengabaikan InconsistentVersionWarning tanpa memeriksa hasil.
4. Buat backend/requirements.txt dengan versi yang tepat. Minimum komponen yang relevan adalah Flask, pandas, numpy, scipy bila digunakan, scikit-learn, joblib, openpyxl, pytest sebagai dependency development. Dependency tambahan mengikuti implementasi dan versi yang dibuktikan.
5. Jika K-Means/AH membutuhkan environment sklearn/Python yang berbeda dan tidak dapat berjalan dalam satu environment yang tervalidasi, catat konflik dan pilihan solusi. Gunakan adapter worker terisolasi dengan environment yang sesuai atau minta anggota mengekspor ulang artefak secara kompatibel berdasarkan notebook. Flask tetap menjadi interface API. Jangan memuat silang versi tidak kompatibel sebagai jalan pintas.
6. Untuk ECLAT/FP-Growth yang sudah mengekspor CSV/JSON, tidak wajib menginstal library mining jika backend hanya membaca hasil jadi. Jika parser/source membutuhkan library tertentu, tambahkan berdasarkan kebutuhan nyata.

### 19.2 Konfigurasi lingkungan

Contoh konfigurasi backend pada .env.example atau konfigurasi yang dibaca server:

```dotenv
BAKALYTICS_MODEL_ROOT=./model
BAKALYTICS_DATASET_PATH=
BAKALYTICS_MAX_UPLOAD_BYTES=10485760
BAKALYTICS_MAX_UPLOAD_ROWS=20000
BAKALYTICS_MAX_TRANSACTIONS=10000
```

Resolve path relatif terhadap PROJECT_ROOT, bukan working directory yang berubah-ubah. Isi BAKALYTICS_DATASET_PATH setelah menemukan file aktual. Jika .env dibaca menggunakan dependency seperti python-dotenv, dokumentasikan dependency dan metode pemuatan, atau gunakan environment variables dari shell. Jangan berasumsi .env terbaca oleh semua Python entrypoint tanpa konfigurasi.

Contoh konfigurasi frontend/.env.example:

```dotenv
FLASK_API_ORIGIN=http://127.0.0.1:5000
```

Salin konfigurasi yang relevan ke frontend/.env.local saat menjalankan Next.js. Origin backend adalah server-side setting. Browser memanggil /api/v1 secara relatif.

### 19.3 Menjalankan Flask di Windows (PowerShell)

Dari root proyek, gunakan Python yang versinya telah dipastikan cocok dengan artefak:

```powershell
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
& .\.venv\Scripts\python.exe -m pytest backend/tests
& .\.venv\Scripts\python.exe -m flask --app backend.app:create_app run --host 127.0.0.1 --port 5000
```

Jika Python default berbeda, pilih executable/launcher Python versi sesuai audit terlebih dahulu. Perintah menggunakan executable langsung agar tidak bergantung pada aktivasi venv atau kebijakan PowerShell.

Untuk Linux/macOS gunakan .venv/bin/python dengan argumen yang sama.

Cek API di terminal terpisah:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:5000/api/v1/health"
```

Status degraded memperlihatkan resource yang belum siap. Selesaikan verifikasi model yang dapat dimuat, dan pastikan fitur yang tidak membutuhkan sumber tersebut tetap berjalan.

### 19.4 Menjalankan Next.js

Jika frontend/ belum ada, scaffold Next.js App Router dengan TypeScript dan src directory berdasarkan versi Node.js yang didukung. Gunakan CSS Modules/global token. Jangan menimpa frontend yang sudah ada. Instal dependency frontend yang dipilih, antara lain motion, recharts, lucide-react, serta dependency testing sesuai kebutuhan. Pertahankan lockfile.

Dari terminal terpisah:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Jika lockfile belum dibuat pada scaffold baru, gunakan npm install terlebih dahulu lalu simpan lockfile. Setelah dependency terkunci, npm ci menjadi perintah setup yang reproducible. Aplikasi dev tersedia di http://localhost:3000 secara default kecuali port disesuaikan. Backend masih aktif pada port 5000 atau origin yang ditetapkan.

Cek integrasi proxy melalui browser/terminal:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/v1/health"
```

Setelah API dapat dibaca, uji dashboard, schema form, prediksi satu transaksi, rekomendasi, preview/run file dan download.

### 19.5 Build dan deployment

- Frontend: jalankan typecheck, lint sesuai konfigurasi, test komponen, lalu npm run build. Gunakan npm run start untuk hasil production build jika deployment memakai server Next.js.
- Backend: jalankan pytest, pastikan environment sesuai metadata. Untuk deployment publik gunakan WSGI server yang sesuai dengan OS (misalnya Waitress pada Windows atau server WSGI yang sesuai pada Linux), tanpa debug.
- Gunakan konfigurasi origin, batas request dan reverse proxy yang selaras. Pastikan endpoint Flask reachable dari proses Next.js, sementara browser menggunakan URL same-origin.
- Dataset dan artefak tetap server-side dan tersedia pada runtime. External host, apabila dipilih, perlu mendukung proses Python bersama Node atau dua layanan yang saling terhubung.
- Simpan panduan setup di README.md, termasuk versi dependency yang dipilih, dua server, langkah troubleshooting, health check dan penempatan dataset. Jangan hard-code URL Kaggle sebagai API runtime untuk mengambil data setiap kali membuka dashboard.

---

## 20. Rencana implementasi bertahap

Urutan implementasi berorientasi verifikasi. Setiap tahap menghasilkan sesuatu yang dapat diperiksa. Tahap independen boleh berjalan bersamaan ketika ada model yang menunggu data tambahan.

| Tahap | Pekerjaan | Hasil |
| --- | --- | --- |
| 0 | Audit filesystem, file model, metadata, notebook, dataset, runtime dan golden examples | MODEL_AUDIT.md, mapping schema, manifest, daftar capability |
| 1 | Scaffold atau sesuaikan folder, environment, Flask app factory, registry, error envelope, /health | Backend dapat dijalankan dan status resource benar |
| 2 | Dataset repository, catalog, dashboard, dataset explorer API | Statistik dan tabel dari sumber nyata |
| 3 | Adapter K-Means, preprocessing, verifikasi offline | Single inference cocok dengan Colab |
| 4 | Adapter AH, reference dan strategi inferensi hands-on | Single inference cocok atau capability diberi alasan terverifikasi |
| 5 | Adapter asosiasi, parse itemsets/rules, filter, ranking, bundle | Rule query dan rekomendasi deterministic dari artefak |
| 6 | Schema form, template, upload preview/run, batch dan export | Input valid/invalid dan hasil per ID teruji |
| 7 | Analytics service, informasi model, metrik, profil cluster | Data evaluasi terhubung dengan provenance |
| 8 | Frontend shell, landing, navbar dan token desain | Layout responsif sesuai DESIGN.md |
| 9 | Dashboard, dataset, Pola Belanja dan Rekomendasi Produk | Semua tab dan aksi terhubung endpoint |
| 10 | Model Analytics, chart, Motion, loading/error/empty/success | Tampilan, visualisasi dan interpretasi selesai |
| 11 | Test integrasi, cross-check Colab, E2E, review responsive | Bukti testing, bug diperbaiki |
| 12 | Build, README, demo dan dokumentasi keterbatasan | Aplikasi siap ditinjau/didemokan |

Jangan membangun frontend penuh dengan dummy data sebagai produk final sambil menunda seluruh backend. Skeleton UI dapat dibuat sejak awal, tetapi setiap fitur dinyatakan selesai setelah terhubung API dan diuji pada sumber aktual.

### 20.1 Urutan implementasi paling penting untuk coding agent

Mulai dari audit artefak, karena desain form dan inference bergantung pada definisi fitur model. Untuk area yang jelas independen (brand, navbar, shell, upload validator generic, envelope API), agent dapat membuat implementasi sambil melakukan verifikasi tersebut.

Minta informasi tambahan yang spesifik hanya ketika berkas di project tidak menyediakan informasi yang dibutuhkan, contohnya versi training, urutan fitur AH, file dataset mentah, atau struktur reference yang ambigu. Catat hasil audit dan jangan menghentikan pembangunan fungsi yang lain.

---

## 21. Pengujian, acceptance criteria, dan definition of done

### 21.1 Unit test backend

| ID | Kasus | Hasil yang benar |
| --- | --- | --- |
| UT-01 | Path manifest dari working directory berbeda | Model dari subfolder yang tepat, scaler tidak tertukar |
| UT-02 | Metadata/schema tidak lengkap | Capability terkait unavailable dengan reason, tanpa menebak fitur |
| UT-03 | Mapping transaksi identik manual/cart/batch | Feature vector per metode identik jika informasi sumber setara |
| UT-04 | Feature order berbeda K-Means/AH | Adapter menyusun urutan masing-masing dengan benar |
| UT-05 | Scaler fitted | Transform sesuai artefak, tidak ada fit ulang |
| UT-06 | AH reference valid atau mismatch shape/label | Inferensi benar pada fixture; mismatch ditangani tanpa label palsu |
| UT-07 | Multi-item antecedent | Match hanya bila seluruh antecedent ada dalam keranjang |
| UT-08 | Produk pasangan sudah ada | Produk tersebut tidak direkomendasikan lagi |
| UT-09 | Duplicate kandidat dari beberapa aturan/metode | Satu kandidat dengan evidence per metode, ranking stabil |
| UT-10 | No rule match | Hasil kosong berstatus no_match, tanpa exception |
| UT-11 | Paket identik dari aturan berlawanan arah | Satu kombinasi unik dan support yang benar |
| UT-12 | Parser frozenset/array rules | Parse aman dan mempertahankan nama produk; malformed input ditolak |
| UT-13 | KPI dan grouping ID | Jumlah transaksi unik, produk populer dan rata-rata sesuai fixture |
| UT-14 | Product filter transaksi | Keranjang cocok tetap membawa seluruh produk |
| UT-15 | NaN/NumPy scalar | Serialisasi JSON sah, nilai unavailable null |
| UT-16 | CSV/XLSX invalid, oversized, header salah | Error code tepat, tanpa melakukan inferensi |
| UT-17 | ID berawalan nol dan input teks formula | ID terjaga jika sumber menyediakannya, export aman |
| UT-18 | Input sama dua kali | Output deterministic selain request_id/timestamp yang wajar |

Gunakan fixture sintetis terpisah di backend/tests/fixtures untuk unit test parser, algoritma service, dan respons. Fixture tidak disalin menjadi data dashboard produksi. Tambahkan regression tests dari golden cases Colab menggunakan model asli setelah dependency cocok.

### 21.2 Integration test REST API

| ID | Pengujian | Kriteria diterima |
| --- | --- | --- |
| API-T01 | GET health langsung dan lewat Next.js | Prefix dan proxy benar, status model/resource aktual |
| API-T02 | Dashboard/filter dan dataset views | KPI, pagination, filter dan grouping benar |
| API-T03 | Schema manual/cart/batch untuk setiap algoritma | Field serta urutan yang terverifikasi, tidak ada field ilustrasi yang tidak dipakai |
| API-T04 | K-Means single, AH single dan compare | Label sesuai golden case atau unavailable reason jika artefak memang belum valid |
| API-T05 | Batch preview valid | Count per ID, pratinjau dan digest benar |
| API-T06 | Batch preview invalid | Error baris/field yang dapat ditindaklanjuti |
| API-T07 | Schema/digest berubah | 409 dan instruksi preview ulang |
| API-T08 | Batch clustering dua metode | Satu row per ID, status dan hasil setiap metode, summary konsisten |
| API-T09 | Query rules exact/subset | Filter, pagination, sort, dan metadata sumber benar |
| API-T10 | Single/batch recommendation setara | Produk dan evidence konsisten |
| API-T11 | No match dan unknown product | Status dibedakan dan reason jelas |
| API-T12 | Bundles query | Kombinasi unik, support yang sah, ukuran paket sesuai sumber |
| API-T13 | Model Analytics | Metrik nyata/null, comparison_context dan provenance tersedia |
| API-T14 | Templates dan exports CSV/XLSX | File bisa dibuka, header benar, ID/hasil sesuai data UI |
| API-T15 | Model/data unavailable | Error 503 atau partial status yang tepat; fitur independen tetap berjalan |
| API-T16 | Invalid API request | 400/415/422/413 yang sesuai dan envelope JSON aman |

### 21.3 End-to-end test frontend

| ID | Skenario | Kriteria diterima |
| --- | --- | --- |
| E2E-01 | Landing → Dashboard | Tanpa auth, CTA dan navbar berfungsi |
| E2E-02 | Filter Dashboard dan reset | Grafik/KPI berubah sesuai data, empty state benar |
| E2E-03 | Eksplorasi Dataset | Tab, search, grouping, sort dan pagination berfungsi |
| E2E-04 | Profil cluster dan pilihan model | Kartu, label, jumlah/proporsi dari sumber yang benar |
| E2E-05 | Input manual | Field dinamis, error inline, label hasil dan repeat test |
| E2E-06 | Simulasi keranjang | Cari produk di katalog, +/−, ringkasan, model dan hasil setara |
| E2E-07 | Upload clustering | Unduh templat, preview, run, tabel, chart dan download |
| E2E-08 | Pola pembelian | Pilih produk serta filter, detail metrik, hasil kosong |
| E2E-09 | Satu keranjang | Multi-select, saran tambahan, alasan, no match |
| E2E-10 | Banyak keranjang | Preview, hasil per ID, rekomendasi dan unduhan |
| E2E-11 | Paket produk | Filter anchor/ukuran, kartu paket, alasan, export |
| E2E-12 | Model Analytics | Tab, informasi model, metrik, grafik dan status metrik unavailable |
| E2E-13 | API gagal | Error dan retry benar, tidak memalsukan hasil |
| E2E-14 | Responsif/a11y | Viewport uji, keyboard, focus, tooltip, reduced motion, tanpa overflow halaman |
| E2E-15 | Navigasi tab/race condition | Back/forward, response lama tidak menimpa state baru |
| E2E-16 | Branding | Logo asli, warna/font/radius/hover/chart mengikuti DESIGN.md |

Untuk E2E, gunakan Playwright atau mekanisme test browser yang sesuai dengan environment agent. Apabila otomatisasi browser tidak tersedia, lakukan manual test terstruktur, catat keterbatasannya dan hasil yang benar-benar diuji.

### 21.4 Golden cases dari hands-on

Untuk membuktikan konsistensi deployment:

1. Ambil contoh input yang benar-benar dimasukkan ke notebook K-Means dan catat hasil label.
2. Ambil contoh input yang diuji pada strategi AH nearest neighbor sesuai notebook/hands-on.
3. Gunakan artefak dan environment yang sama untuk menguji backend secara offline dan API.
4. Uji input tersebut melalui form website. Periksa vektor/features_used dan label tiap metode.
5. Siapkan keranjang dengan aturan ECLAT dan FP-Growth yang nyata serta keranjang tanpa rule. Catat antecedent/consequent, nilai support/confidence/lift dan hasil rekomendasi.
6. Cocokkan hasil single dengan hasil batch untuk input yang ekuivalen.
7. Simpan laporan verifikasi aktual dan bukti test yang relevan. Jika golden case tidak tersedia, nyatakan pengujian reproduksi Colab belum selesai; uji independen fixture dan property yang tersedia.

### 21.5 Acceptance criteria tingkat produk

| ID | Kriteria penerimaan |
| --- | --- |
| AC-01 | Semua route dan tab yang ditetapkan memuat halaman yang sesuai tanpa login. |
| AC-02 | File model aktif berasal dari path eksak pada bagian 4 dan runtime kompatibel. |
| AC-03 | Dataset historis dibaca dari sumber yang diverifikasi; statistik tidak direkayasa. |
| AC-04 | Form input dan templat sesuai fitur masing-masing model aktual. |
| AC-05 | Single, simulasi, dan batch clustering menggunakan adapter yang sama dan hasil konsisten. |
| AC-06 | Inferensi AH menggunakan strategi referensi yang tervalidasi, bukan training ulang. |
| AC-07 | Asosiasi menggunakan rules/itemsets yang tersimpan, dengan produk tambahan yang belum ada. |
| AC-08 | Paket unik didukung pola yang benar dan ukuran/porsi dapat dijelaskan. |
| AC-09 | Setiap ID batch tercatat, termasuk no_match, partial dan failed. |
| AC-10 | CSV/XLSX dapat dipratinjau, divalidasi, dan hasil dapat diunduh sesuai isi UI. |
| AC-11 | Model Analytics berisi informasi dan nilai evaluasi yang bersumber jelas; unavailable dibedakan. |
| AC-12 | API memiliki schema/error/validation konsisten dan dapat diakses melalui Next.js proxy. |
| AC-13 | UI serta animasi mengikuti DESIGN.md dan responsif, dengan reduced motion yang benar. |
| AC-14 | README, environment example, versi dependency dan bukti pengujian memungkinkan menjalankan proyek. |
| AC-15 | Colab, backend dan UI menghasilkan hasil yang konsisten pada golden cases yang terverifikasi. |

### 21.6 Definition of done

Fitur dianggap selesai ketika UI, fungsi backend terkait, integrasi API, validation states, dan acceptance criteria yang relevan telah diimplementasikan serta diuji. Dalam review final, coding agent membedakan:

- **Lulus** — sudah diimplementasikan dan diuji dengan bukti yang tersedia.
- **Gagal** — sudah diuji, ditemukan hasil yang tidak sesuai, perlu perbaikan.
- **Belum diverifikasi** — artefak, data, lingkungan, atau contoh acuan yang diperlukan benar-benar belum tersedia. Tuliskan file/informasi tepat yang kurang dan bagian yang tetap telah diselesaikan.

Jangan menyatakan seluruh aplikasi siap dipresentasikan jika fitur model utama masih memakai fixture ilustratif atau belum bisa berjalan. Jika ada blocker nyata, serahkan fitur independen yang sudah selesai dan sertakan diagnosis serta langkah penyelesaian spesifik.

---

## 22. Keputusan yang menunggu audit dan referensi

### 22.1 Daftar keputusan

| Keputusan | Status/tindakan |
| --- | --- |
| Stack, menu, tanpa login, logo, token visual | Disetujui. Gunakan DESIGN.md |
| Nama folder dan artefak | Dipetakan sesuai screenshot, verifikasi filesystem saat implementasi |
| API prefix, endpoint dan envelope | Usulan teknis PRD untuk integrasi Next.js–Flask |
| Schema field manual/cart/batch | Tetapkan dari metadata/notebook hasil audit |
| Data raw dan processed aktual | Identifikasi file yang dirujuk pengolahan; konfigurasi path |
| Environment Python/sklearn/NumPy/Joblib | Tetapkan sesuai kebutuhan model setelah audit |
| Data referensi dan strategi AH | Periksa isi agglo_reference.joblib, ruang fitur, metrik dan label; uji golden case |
| Label cluster, interpretasi, metrik evaluasi | Ambil hasil nyata atau turunkan dari data valid dengan provenance |
| Format CSV asosiasi dan threshold | Parse sesuai exporter; verifikasi unit, produk, denominator dan rule quality |
| Ranking rekomendasi awal | Confidence → lift → support; uji relevansi dengan hasil dan kebutuhan kelompok |
| Batas upload dan jumlah kandidat | Default awal teknis; atur berdasarkan uji performa demo |
| Logo/foto produk | Pakai docs/logo.png yang sudah ada; foto tambahan relevan dan fallback bila tidak tersedia |

PRD menentukan seluruh perilaku produk serta kontrak integrasi yang dibutuhkan. Data yang belum dapat dikonfirmasi diselesaikan melalui audit sebelum agent mengaktifkan fitur yang bergantung padanya. Dokumentasikan keputusan teknis setelah audit sebagai perubahan terarah pada model schema dan laporan audit; tidak perlu mengulang desain/kesepakatan fitur yang masih berlaku.

### 22.2 Referensi

- docs/APP_OVERVIEW.md — deskripsi aplikasi dan alur penggunaan.
- docs/DESIGN.md — design system Bakalytics v1.0.
- docs/Pekan12-ClusteringDeployment-Compress.pdf — Hands-on Ilmu Data Lanjut, deployment clustering menggunakan model Joblib, strategi AH nearest neighbor, Flask REST API, single dan batch prediction.
- docs/ECLAT_Muhammad_Nabil_Al_Fatih.ipynb dan model/eclat/ECLAT.py — referensi preprocessing/code ECLAT yang masih perlu diperiksa.
- Empat direktori artefak pada model/ — sumber inferensi dan association rule mining.
- [Bakery Sales Dataset, Kaggle](https://www.kaggle.com/datasets/akashdeepkuila/bakery) — sumber studi kasus.
- [Next.js — Rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) — penerusan request dari frontend ke Flask.
- [Flask — Uploading Files](https://flask.palletsprojects.com/en/stable/patterns/fileuploads/) — parsing file dan batas ukuran request.
- [Scikit-learn — Model persistence](https://scikit-learn.org/stable/model_persistence.html) — kecocokan versi runtime dan pemuatan artefak tepercaya.
- [Motion — Reduced motion](https://motion.dev/docs/react-use-reduced-motion) dan [Recharts — Animations](https://recharts.github.io/en-US/guide/animations/) — aksesibilitas dan animasi chart sesuai design system.

---

**Akhir dokumen PRD Bakalytics v1.0**

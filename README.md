# Bakalytics — Better Insights, Better Baskets.

Website analisis transaksi bakery (*The Bread Basket*) menggunakan 4 model terverifikasi di folder `model/`:
- **K-Means** (`model/kmeans_models/`) — `k=3`, mapping label dikoreksi di `backend/config/model_schema.json` (`0 = Pagi item sedikit`, `1 = Sore item sedikit`, `2 = Siang item banyak`).
- **Agglomerative Hierarchical / AH** (`model/agglomerative_models/`) — `k=3`, Ward, inferensi `nearest_neighbor_reference` (1-NN Euclidean pada `agglo_reference.joblib`), label asli `Cluster 0/1/2`.
- **ECLAT** (`model/eclat/`) — 61 itemsets, 19 aturan (`N = 9.464`, tanpa `Adjustment`).
- **FP-Growth** (`model/fpgrowth/`) — 61 itemsets, 19 aturan (`N = 9.465`, rentang lift `0,7308–1,4724`).

Seluruh file sumber asli di `model/` dan `docs/` tidak diubah maupun dihapus. Detail audit lengkap ada di [docs/MODEL_AUDIT.md](docs/MODEL_AUDIT.md).

## Persyaratan
- **Python 3.13** (sudah disiapkan pada `backend/.venv` dengan `scikit-learn==1.6.1`).
- **Node.js 20+** (terdeteksi `v24.11.0`) & npm.

## Menjalankan Aplikasi (2 Terminal)

### 1. Backend Flask (`http://127.0.0.1:5000`)
```powershell
backend\.venv\Scripts\python.exe backend\run.py
```
Untuk produksi di Windows (Waitress WSGI):
```powershell
$env:USE_WAITRESS="1"; backend\.venv\Scripts\python.exe backend\run.py
```

### 2. Frontend Next.js (`http://localhost:3000`)
```powershell
cd frontend
npm run dev
```
Untuk build produksi:
```powershell
cd frontend
npm run typecheck
npm run build
npm run start
```

## Variabel Lingkungan Opsional
- `BAKALYTICS_MODEL_ROOT` (default: `./model`)
- `BAKALYTICS_DATASET_PATH` (default: `./model/dataset/bakery_sales_revised.csv`)
- `BAKALYTICS_MAX_UPLOAD_BYTES` (default: `10485760` — 10 MiB)
- `BAKALYTICS_MAX_UPLOAD_ROWS` (default: `20000`)
- `FLASK_API_ORIGIN` (default: `http://127.0.0.1:5000`, dipakai proxy Next.js `rewrites` `/api/v1/:path*`)

## Verifikasi & Pengujian
```powershell
# Unit & API tests (semua 20 endpoint, UT-01..UT-18)
backend\.venv\Scripts\pytest.exe backend\tests -v

# Health check
curl http://127.0.0.1:5000/api/v1/health
```

# Bakalytics — Written Design Specification

**Date:** 2026-12-24  
**Status:** Approved (2026-12-24 — all 6 builder-check decisions confirmed by user)  
**Primary Source Docs:** [APP_OVERVIEW.md](../../APP_OVERVIEW.md), [PRD.md](../../PRD.md), [DESIGN.md](../../DESIGN.md), [ECLAT_Muhammad_Nabil_Al_Fatih.ipynb](../../ECLAT_Muhammad_Nabil_Al_Fatih.ipynb)  
**Visual Reference Only (not design spec):** [BreadInsight.pdf](../../BreadInsight.pdf)

---

## 1. Intent & The Why

Build **Bakalytics** (*Better Insights, Better Baskets.*), a public, no-login web analytics application for *The Bread Basket* bakery dataset that deploys 4 pre-trained/pre-mined data mining models already in `model/`:

1. **K-Means** (`model/kmeans_models/`) — transaction clustering (`k=3`)
2. **Agglomerative Hierarchical / AH** (`model/agglomerative_models/`) — transaction clustering (`k=3`, Ward)
3. **ECLAT** (`model/eclat/`) — frequent itemsets & association rules (`N=9.464`)
4. **FP-Growth** (`model/fpgrowth/`) — frequent itemsets & association rules (`N=9.465`)

Users can explore historical sales, inspect raw rows and whole baskets, predict shopping-pattern clusters (manual, cart, or batch file), get product pairing / bundle recommendations (single or batch), and inspect model specs/evaluations — all transparently grounded in the verified artifacts with zero silent data fabrication.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- Complete Tahap 0 runtime audit with Python 3.13 + `scikit-learn==1.6.1`, producing `docs/MODEL_AUDIT.md` and `backend/config/model_schema.json`.
- Implement a Flask REST API (`/api/v1`) covering all 20 endpoints specified in `PRD.md §14.2`, tested with `pytest` (including UT-01 to UT-18).
- Implement a Next.js App Router frontend strictly faithful to `docs/DESIGN.md` (*The Patisserie Field Notebook*), using `docs/logo.png` copied to `frontend/public/brand/logo.png`.
- Connect live data from `model/dataset/bakery_sales_revised.csv` so `/dashboard`, `/dataset`, and the full 94-item `/catalog` work out of the box.
- Keep clustering and association clearly separated with honest per-capability status (`ready` / `degraded` / `unavailable`).

### Non-Goals
- No authentication, login, register, or user accounts.
- No personal database or persistent history of uploaded files/predictions.
- No model retraining from user uploads (`PAMI` and `mlxtend` are **not** needed in the backend).
- No pricing, margin, inventory, or payment features on bundles/recommendations.
- No redesign away from `docs/DESIGN.md` (do not mimic `BreadInsight.pdf` visuals).

### Anti-Goals (would count as failure even if app runs)
- **Deleting or modifying any existing source file** in `model/` or `docs/` (including `model/kmeans_models/metadata.json`, `model/fpgrowth/metadata.json`, and `docs/logo.png`).
- **Using raw `model/kmeans_models/metadata.json` labels** (indices 1 and 2 are swapped — would mislabel 5.112 / 9.465 = 54% of transactions).
- **Hiding FP-Growth rules with `lift < 1.2`** or inventing fake rules for the 13 `no_match` frequent items.
- **Using `eval()`** on CSV rule strings or allowing CSV formula injection on exports.
- **Calling `agglomerative.predict()`** (does not exist) or substituting K-Means centroids for AH.
- **Exposing `model/` under `frontend/public/`** or hard-coding backend origin in browser fetches.

---

## 3. Constraints

- **Immutability rule:** Existing files in `model/` and `docs/` remain untouched; new docs go in `docs/MODEL_AUDIT.md` and `docs/superpowers/`. Copy `docs/logo.png` to `frontend/public/brand/logo.png`.
- **Runtime & versions:**
  - Backend `.venv`: **Python 3.13** with `Flask`, `pandas`, `numpy` (2.x), `scikit-learn==1.6.1`, `joblib`, `openpyxl`, `pytest`, and `waitress` (for production WSGI on Windows, optional dev run via Flask).
  - Frontend: Node (`v24.11.0` available), Next.js App Router, React, TypeScript, CSS Variables + CSS Modules, `motion/react`, `recharts`, `lucide-react`, `next/font` (Georgia system/serif + Inter).
- **Environment config (paths relative to repo root, resolved safely from any CWD):**
  - `BAKALYTICS_MODEL_ROOT=./model` (actual folder is `model/`, NOT `models/` mentioned in one tree example of `DESIGN.md`).
  - `BAKALYTICS_DATASET_PATH=./model/dataset/bakery_sales_revised.csv`
  - `BAKALYTICS_MAX_UPLOAD_BYTES=10485760` (10 MiB)
  - `BAKALYTICS_MAX_UPLOAD_ROWS=20000`
  - `FLASK_API_ORIGIN=http://127.0.0.1:5000` (Next.js server-side proxy target)
- **Visual design (`docs/DESIGN.md` v1.0, approved):**
  - Light theme *The Patisserie Field Notebook*: background `#FFFAF2 → #FFF4E8 → #FDF7FF` + subtle pink/sky radial glows; ink `#2B211D` / prose `#65534B` / muted `#74645D`.
  - Primary gradient Berry `#E85D8A` → Coral `#F2765C` (with Espresso Ink text `#2B211D`), or Berry Wine `#8F2F58` → Berry Deep `#C93F6F` if white text.
  - Algorithm colors: K-Means `#E85D8A`/`#8F2F58`, AH `#7C6BD9`/`#3D348B`, ECLAT `#159A8C`/`#07685E`, FP-Growth `#E79A2E`/`#9A5A12`.
  - Typography: Georgia (Hero/H1/H2/KPI) + Inter (UI/body/tables/charts) with `tabular-nums`, `id-ID` locale formatting.
  - Sticky floating glass navbar (`blur(18px)`), radii `16/20/28/34/999px`, `motion/react` wrapped in `<MotionConfig reducedMotion="user">`.
- **API security & contract:**
  - Same-origin browser requests to `/api/v1/...` proxied via Next.js `rewrites` to `FLASK_API_ORIGIN`.
  - Envelope: `{ ok: true, data, request_id, warnings }` / `{ ok: false, error: { code, message, details }, request_id }`.
  - Proportions `0–1` in JSON; transaction IDs always `string`; `NaN`/NumPy scalars serialized cleanly to JSON (`null` when unavailable).
  - Batch upload uses `preview_digest` SHA-256 (`200` on preview even when `ready: false`; `422` invalid run; `409` stale digest/schema).
  - Safe parsing of FP-Growth `frozenset({...})` via `ast.literal_eval` (no `eval()`), only permitting string literals inside a set/frozenset.
  - Export CSV/XLSX sanitizes leading `=`, `+`, `-`, `@`, `\t`, `\r` against formula injection.

---

## 4. Verified Data & Model Decisions (User-Approved)

1. **Dataset verified:** `model/dataset/bakery_sales_revised.csv` (`954.099 B`)
   - Columns: `Transaction, Item, date_time, period_day, weekday_weekend`
   - Rows: `20.507`, nulls: `0`, duplicate `(Transaction, Item)` pairs: `1.620`
   - Unique transactions: `9.465` (`9.464` excluding `Adjustment`)
   - Unique items: `94` (`93` excluding `Adjustment`; 1 `Adjustment` row: `Transaction=938`, `11/9/2016 19:49`, `evening`, `weekday`)
   - Date range: `2016-10-30 09:58` to `2017-04-09 15:04`
   - Because the raw dataset is now present, `/dashboard`, `/dataset/*`, and `/catalog` (full coverage) are active.
2. **K-Means label correction (in `backend/config/model_schema.json` only):**
   - Cluster `0` (`n=4.353`, `jumlah_item=1,63`, `jam=10,74`) → **`Pagi item sedikit`**
   - Cluster `1` (`n=3.121`, `jumlah_item=1,65`, `jam=15,04`) → **`Sore item sedikit`** *(original metadata wrongly says "Siang item banyak")*
   - Cluster `2` (`n=1.991`, `jumlah_item=4,14`, `jam=13,03`) → **`Siang item banyak`** *(original metadata wrongly says "Sore item sedikit")*
   - Verified mathematically: `inertia_=7161.282154553726` matches `X_scaled` with `0.0` error and `0/9.465` label mismatch.
3. **Clustering input features (both K-Means and AH share identical `StandardScaler` bytes):**
   - `jumlah_item`: total item rows/units per transaction (integer `1..11`, sum=`20.507`, **not** unique item count).
   - `jam_transaksi`: continuous decimal hour `hour + minute/60` (range `1.35`–`23.6333`, i.e., `01:21`–`23:38`).
   - **UI/API contract:** Manual mode accepts `HH:MM` (allowing `00:00`–`23:59`, 24-hour clock) and converts to `hour + minute/60` on the backend before scaling. **Batch clustering (Decision #1 — Option 1):** line-item format `transaction_id,product,quantity,date_time` grouped by `transaction_id`, computing `jumlah_item = sum(quantity)` and extracting `jam_transaksi = hour + minute/60` from `date_time` (conflicting timestamps within the same `transaction_id` fail preview). Cart mode computes `jumlah_item = sum(quantity)` identically.
   - **Out-of-range `jumlah_item > 11` (Decision #3):** Accept any integer `≥ 1` and run through `StandardScaler` + K-Means/AH with an explicit warning that the transaction is outside the training range (`1–11`), rather than rejecting with `422`.
   - **AH cluster names (Decision #4):** Keep original model IDs `Cluster 0`, `Cluster 1`, `Cluster 2` without inventing interpretive names; display characteristics and statistics derived from actual cluster metrics (K-Means uses the approved corrected Indonesian labels in §4.2).
4. **AH inference strategy:** **`nearest_neighbor_reference`** (`PRD.md §15.6` & `Pekan12` hands-on)
   - Scale input `x` once via `model/agglomerative_models/scaler.joblib`.
   - Compute Euclidean distances to `agglo_reference['X_scaled']` (`(9465, 2)`).
   - Pick `idx = int(np.argmin(distances))` (deterministic tie-break) and return `agglo_reference['labels'][idx]`.
   - Optional P1 dendrogram in `/model-analytics`: `agglomerative.joblib` has `children_` (`9464×2`) with `compute_distances=False`; if rendered, merge heights are recomputed from `X_scaled` + `children_` rather than blocking core features.
5. **Association rules transparency:**
   - ECLAT (`N=9.464`, `Adjustment` dropped) and FP-Growth (`N=9.465`) produce equivalent 61 frequent itemsets (`k=1:30, k=2:28, k=3:3`) and 19 rules (`min_confidence=0.30`, `max_len=3`; consequent `18× Coffee`, `1× Bread`).
   - Only **17/30** frequent items appear in `*_rules.csv`; the remaining **13 items** validly return `status: "no_match"` with a plain explanation that no rule meets `min_confidence = 0.30`.
   - `model/fpgrowth/metadata.json` lists `"min_lift": 1.2`, while the actual CSV contains 19 rules spanning lift `0.7308–1.4724` (only 2 rules have `lift ≥ 1.2`). **Keep all 19 rules**, and surface this discrepancy transparently in `MODEL_AUDIT.md` and `/model-analytics`.
   - Document the `N=9.464` vs `N=9.465` difference (1 `Adjustment` transaction) transparently in `MODEL_AUDIT.md` and `/model-analytics`.
   - Bundles are derived strictly from unique itemsets (28 size-2 bundles, 3 size-3 bundles, deduplicated as unordered sets).
   - **`/catalog` scope & batch unknown products (Decision #2):** `/catalog?purpose=association` exposes all **93 verified real bakery items** (excluding `Adjustment`), annotated with rule/frequent-itemset availability (`in_frequent_itemsets`, `has_rules`, `supported_algorithms`). Valid products without rules still pass and can be processed; if a basket also contains another product with matching rules, those recommendations are still returned. Unknown/typo products outside the 93 verified items are flagged in batch preview with explicit error messages (`ready: false` for invalid batch runs).
   - **Artifact-only verification (Decision #5):** Do not fabricate Colab test results or missing metrics. Verify against available `.joblib`/`.csv`/dataset artifacts only; mark missing K-Means/AH/FP-Growth notebooks and external golden cases as *"Belum diverifikasi"* per `PRD.md §21.6`.
   - **Audit documentation (Decision #6):** Record all 6 approved decisions in `docs/MODEL_AUDIT.md` alongside runtime audit results.
6. **Logo:** Copy `docs/logo.png` (`1254×1254` RGBA) → `frontend/public/brand/logo.png`.

---

## 5. Approaches Considered

| Approach | Description | Trade-offs | Decision |
| --- | --- | --- | --- |
| **A. Vertical phased build (PRD §20)** | Tahap 0 `.venv` + audit → Flask API + `pytest` (all 20 endpoints) → Next.js UI connected to real API → E2E & build. | Slightly more disciplined upfront; zero API contract rework and verified models before UI. | **Chosen by user** |
| **B. Parallel mock-first frontend/backend** | Build UI on mocked payloads while backend is unfinished. | Faster visual preview early, but high risk of contract mismatches once real `.joblib` profiles/IDs/metrics are audited. | Rejected |

---

## 6. Architecture & Scope Summary

### Repository Layout (new files only; existing `model/` & `docs/` untouched)
- `docs/MODEL_AUDIT.md` — Runtime audit from Python 3.13 + `scikit-learn==1.6.1` (joblib hashes, exact Silhouette / Davies–Bouldin / Calinski–Harabasz scores, K-Means full profile including weekend % & unique-item avg from CSV, Transaction-ID alignment check against `X_scaled`, ECLAT vs FP-Growth diff, `min_support` experiment table from notebook, known limitations).
- `backend/`
  - `requirements.txt`, `.venv/` (Python 3.13)
  - `config/model_schema.json` — Single source of truth for corrected K-Means labels, AH `nearest_neighbor_reference`, feature specs, threshold caveats (`min_lift`, `N=9464` vs `9465`), and manifest paths.
  - `app/` — Flask app factory (`create_app()`), registry & capability status, envelope & error handlers, dataset repository, clustering adapters (K-Means + AH), association adapters (ECLAT + FP-Growth with safe `frozenset` parser), batch validator/preview/digest/export (formula-injection safe), analytics service, routes blueprint under `/api/v1`.
  - `tests/` — `pytest` suite covering UT-01 through UT-18 and all 20 endpoints.
- `frontend/`
  - Next.js App Router, TypeScript, CSS Variables + CSS Modules implementing `docs/DESIGN.md` tokens.
  - `public/brand/logo.png` (copied from `docs/logo.png`).
  - `next.config.*` with `rewrites` forwarding `/api/v1/:path*` → `${FLASK_API_ORIGIN}/api/v1/:path*`.
  - Routes:
    1. `/` — Landing (hero, features, 3 steps, CTA "Buka dashboard")
    2. `/dashboard` — Historical KPIs, filters (`from`, `to`, `day_type`), line trend, time bar, top products bar, insight cards
    3. `/dataset` — Schema & preprocessing, `view=items` & `view=transactions` (whole-basket preservation on search), sort, server pagination, transaction detail modal/drawer
    4. `/clustering` — Algorithm selector (`kmeans`, `agglomerative`, both), tabs: `profiles`, `manual`, `cart`, `batch`
    5. `/association` — Algorithm selector (`eclat`, `fpgrowth`, both), tabs: `patterns`, `single`, `batch`, `bundles`
    6. `/model-analytics` — Tabs: `clustering` (features, params, metrics, AH inference note, cross-tab) & `association` (thresholds, `min_support` table, ECLAT vs FP-Growth comparison, `min_lift`/`N` audit notes)
- `README.md` — Setup guide for both servers, `.venv` Python 3.13, env vars, health check, troubleshooting, and documented limitations.

### 20 API Endpoints (`/api/v1`)
`GET /health`, `GET /catalog`, `GET /dashboard`, `GET /dataset/info`, `GET /dataset/rows`, `GET /dataset/transactions/<transaction_id>`, `GET /clustering/schema`, `GET /clustering/profiles`, `POST /clustering/predict`, `POST /clustering/batch/preview`, `POST /clustering/batch/predict`, `GET /association/config`, `POST /association/rules/query`, `POST /association/recommend`, `POST /association/batch/preview`, `POST /association/batch/recommend`, `POST /association/bundles/query`, `GET /models`, `GET /templates`, `POST /exports/<kind>`.

---

## 7. What's Left to the Builder

- Exact Python module/file split inside `backend/app/` and React component/CSS module split inside `frontend/src/`.
- Exact copy/microcopy in Indonesian (matching Bakalytics tone in `APP_OVERVIEW.md` and `DESIGN.md`).
- Whether to include the optional P1 AH dendrogram in `/model-analytics` (only add if clean and fast; otherwise document `compute_distances=False` transparently).
- Sample transaction examples per cluster in `profiles` (populate from `bakery_sales_revised.csv` only after Tahap 0 confirms exact 1-to-1 alignment between dataset transactions and `X_scaled`).
- Dev runner convenience scripts and final `npm run build` / `pytest` / Playwright visual smoke check.
- **Note for plan/execution:** `Transaction` ID in `bakery_sales_revised.csv` is numeric string; preserve string representation everywhere (including leading zeros in uploaded batch CSV/XLSX).

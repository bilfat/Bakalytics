# Bakalytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline execution) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Bakalytics (*Better Insights, Better Baskets.*), a public full-stack bakery analytics website deploying the 4 verified models in `model/` (K-Means, Agglomerative Hierarchical, ECLAT, FP-Growth) on `model/dataset/bakery_sales_revised.csv`.

**Architecture:** Python 3.13 Flask REST API (`/api/v1`, 20 endpoints) reading read-only artifacts from `model/` via explicit manifest + `backend/config/model_schema.json`, paired with a Next.js (App Router, TypeScript) frontend styled strictly with `docs/DESIGN.md` tokens and proxying `/api/v1/:path*` to `FLASK_API_ORIGIN` via Next.js `rewrites`.

**Tech Stack:** Python 3.13, Flask, Pandas, NumPy 2.x, Scikit-learn `1.6.1`, Joblib, OpenPyXL, Waitress, pytest | Node `v24.11.0`, Next.js App Router, React, TypeScript, CSS Variables + CSS Modules, `motion/react`, Recharts, Lucide React.

**Spec:** [2026-12-24-bakalytics-design.md](../specs/2026-12-24-bakalytics-design.md)

## Global Constraints

- Never delete or modify any existing file in `model/` or `docs/` (`docs/logo.png` is copied to `frontend/public/brand/logo.png`).
- Actual model root is `./model` (`BAKALYTICS_MODEL_ROOT=./model`); dataset is `./model/dataset/bakery_sales_revised.csv` (`BAKALYTICS_DATASET_PATH`).
- K-Means labels MUST be corrected in `backend/config/model_schema.json` only: `0 = Pagi item sedikit`, `1 = Sore item sedikit`, `2 = Siang item banyak`.
- AH uses `nearest_neighbor_reference` (1-NN Euclidean on `X_scaled` with deterministic `np.argmin`); cluster names stay `Cluster 0`, `Cluster 1`, `Cluster 2` with stats-based descriptions.
- Clustering input features: `jumlah_item` (total line-item quantity per transaction, integer `>= 1`, warning if `> 11`), `jam_transaksi` (continuous `hour + minute/60`, full `00:00–23:59`).
- Batch clustering upload uses line-item format: `transaction_id,product,quantity,date_time`, grouped by `transaction_id`; conflicting timestamps inside one `transaction_id` fail preview.
- `/catalog?purpose=association` lists all 93 verified real items (excluding `Adjustment`) annotated with rule/frequent-itemset flags; valid items without rules pass as `no_match`; unknown/typo items outside the 93 items are flagged in batch preview (`ready: false`).
- FP-Growth retains all 19 rules (`lift` `0.7308–1.4724`); `min_lift: 1.2` metadata mismatch and `N=9464` vs `9465` difference are surfaced transparently in `MODEL_AUDIT.md` and `/model-analytics`.
- Security: no `eval()` (`ast.literal_eval` only for `frozenset`), `BAKALYTICS_MAX_UPLOAD_BYTES=10485760`, `BAKALYTICS_MAX_UPLOAD_ROWS=20000`, `preview_digest` SHA-256 (`409` on mismatch, `422` on invalid run), CSV/XLSX formula-injection sanitization, `model/` never inside `frontend/public/`.
- Visual authority is strictly `docs/DESIGN.md` (*The Patisserie Field Notebook*: Georgia + Inter, Berry `#E85D8A` / Coral `#F2765C` with Espresso Ink `#2B211D` text, sticky glass navbar, `motion/react` with `reducedMotion="user"`, `id-ID` formatting, `tabular-nums`).

## Review Focus

1. Leading-zero `transaction_id` strings (e.g. `"00123"`) in uploaded CSV/XLSX must stay strings through preview, grouping, predict, and export — never coerced to `123`.
2. Conflicting `date_time` values across two line-items sharing the same `transaction_id` in clustering batch upload must block preview (`ready: false`) with an actionable row error.
3. Mixed basket in association batch containing one valid item with rules (`Toast`) and one valid item without rules (`Coke`) must still pass and return Toast's recommendations; an unknown typo (`Croisnt`) must flag `ready: false`.
4. `jumlah_item > 11` in manual, cart, or batch clustering must succeed (`ok: true`) and attach an explicit out-of-range warning noting the training range `1–11`.
5. Exported CSV/XLSX containing strings starting with `=`, `+`, `-`, `@`, `\t`, or `\r` must be sanitized against spreadsheet formula injection without corrupting normal numbers or product names.

---

### Task 1: Tahap 0 — Runtime Environment & Model Audit

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/scripts/audit_models.py`
- Create: `docs/MODEL_AUDIT.md`
- Create: `backend/config/model_schema.json`

**Interfaces:**
- Produces: verified `backend/.venv` (Python 3.13 + `scikit-learn==1.6.1`), `docs/MODEL_AUDIT.md`, and single-source-of-truth `backend/config/model_schema.json` consumed by Flask registry and adapters.

- [ ] **Step 1: Create `backend/requirements.txt` and `backend/.venv` using Python 3.13**
- [ ] **Step 2: Write and run `backend/scripts/audit_models.py`** (read-only over `model/`) to load all 5 `.joblib` files with `joblib.load()`, verify `inertia_`, label alignment with `bakery_sales_revised.csv`, compute exact Silhouette / Davies–Bouldin / Calinski–Harabasz scores, K-Means & AH full profiles (including weekend %, unique-item avg, sample `Transaction` IDs if 1-to-1 aligned), ECLAT vs FP-Growth diffs, 93-item coverage stats, and `min_support` experiment table.
- [ ] **Step 3: Write `docs/MODEL_AUDIT.md`** documenting all computed metrics, hashes, all 6 approved user decisions, and *"Belum diverifikasi"* items (missing K-Means/AH/FP-Growth notebooks, Colab golden cases, mining runtime benchmark).
- [ ] **Step 4: Write `backend/config/model_schema.json`** with corrected K-Means labels, AH `nearest_neighbor_reference` spec, clustering feature bounds (`jumlah_item` `min=1`, `train_max=11`, warning threshold `>11`; `jam_transaksi` `00:00–23:59`), association thresholds/caveats, and manifest relative paths.

---

### Task 2: Flask App Factory, Registry, Envelope & `/health`

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/config.py`
- Create: `backend/app/errors.py`
- Create: `backend/app/json_utils.py`
- Create: `backend/app/registry.py`
- Create: `backend/app/routes/health.py`
- Create: `backend/run.py`
- Test: `backend/tests/test_health_and_registry.py`

**Interfaces:**
- Produces: `create_app(config_overrides: dict | None = None) -> Flask`, `ok_response(data, warnings, status)`, `error_response(code, message, details, status)`, `AppRegistry` with per-algorithm capability statuses (`ready`/`degraded`/`unavailable`).

- [ ] **Step 1: Write failing tests** for CWD-independent manifest loading (UT-01), incomplete metadata degradation (UT-02), NaN/NumPy JSON serialization (UT-15), and `GET /api/v1/health` envelope shape.
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement config, safe JSON serializer, envelope/error handlers, registry, and `/health` route.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 3: Dataset Repository, `/catalog`, `/dashboard`, & `/dataset/*`

**Files:**
- Create: `backend/app/services/dataset_repo.py`
- Create: `backend/app/services/dashboard_service.py`
- Create: `backend/app/routes/dataset.py`
- Test: `backend/tests/test_dataset_and_dashboard.py`

**Interfaces:**
- Produces: `GET /api/v1/catalog`, `GET /api/v1/dashboard`, `GET /api/v1/dataset/info`, `GET /api/v1/dataset/rows`, `GET /api/v1/dataset/transactions/<transaction_id>`.

- [ ] **Step 1: Write failing tests** covering KPI/grouping accuracy (UT-13), whole-basket preservation when searching by product (UT-14), `/catalog?purpose=association` returning 93 real items excluding `Adjustment` with `in_frequent_itemsets` & `has_rules` flags, pagination/sorting, and `404` on unknown transaction ID.
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement `DatasetRepository` (loaded once, string IDs preserved), `DashboardService`, and routes.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 4: Clustering Adapters (K-Means & AH) & Single/Profile Endpoints

**Files:**
- Create: `backend/app/services/clustering_service.py`
- Create: `backend/app/routes/clustering.py`
- Test: `backend/tests/test_clustering.py`

**Interfaces:**
- Produces: `GET /api/v1/clustering/schema`, `GET /api/v1/clustering/profiles`, `POST /api/v1/clustering/predict` (single `manual` & `cart` modes; `kmeans`, `agglomerative`, or both).

- [ ] **Step 1: Write failing tests** verifying corrected K-Means labels (`0/1/2`), identical vector across manual/cart/batch (UT-03), feature ordering per model (UT-04), no scaler refit (UT-05), AH `nearest_neighbor_reference` + shape-mismatch fallback (UT-06), AH names strictly `Cluster 0/1/2`, `jumlah_item > 11` accepted with warning, `00:00–23:59` decimal conversion, and determinism (UT-18).
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement K-Means & AH adapters, schema builder, profiles endpoint (with metrics & aligned sample transactions if verified in Tahap 0), and `/clustering/predict`.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 5: Association Adapters (ECLAT & FP-Growth) & Query/Recommend/Bundle Endpoints

**Files:**
- Create: `backend/app/services/association_service.py`
- Create: `backend/app/routes/association.py`
- Test: `backend/tests/test_association.py`

**Interfaces:**
- Produces: `GET /api/v1/association/config`, `POST /api/v1/association/rules/query`, `POST /api/v1/association/recommend`, `POST /api/v1/association/bundles/query`.

- [ ] **Step 1: Write failing tests** covering safe `frozenset` parser rejecting malformed/code-injection strings (UT-12), multi-item antecedent subset matching (UT-07), excluding items already in cart (UT-08), cross-method deduplication with per-method evidence and stable default ranking `confidence DESC → lift DESC → support DESC` (UT-09), `no_match` valid response (UT-10), unordered bundle dedup returning 28 size-2 & 3 size-3 bundles (UT-11), and all 19 FP-Growth rules preserved.
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement safe parser, ECLAT & FP-Growth adapters, rule query (`exact`/`subset`), recommend, and bundles query.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 6: Templates, Batch Upload Preview/Run, Digest Validation, & Safe Export

**Files:**
- Create: `backend/app/services/batch_service.py`
- Create: `backend/app/services/export_service.py`
- Create: `backend/app/routes/batch_export.py`
- Test: `backend/tests/test_batch_and_export.py`

**Interfaces:**
- Produces: `GET /api/v1/templates`, `POST /api/v1/clustering/batch/preview`, `POST /api/v1/clustering/batch/predict`, `POST /api/v1/association/batch/preview`, `POST /api/v1/association/batch/recommend`, `POST /api/v1/exports/<kind>`.

- [ ] **Step 1: Write failing tests** covering line-item clustering batch (`transaction_id,product,quantity,date_time`), conflicting timestamps blocking preview, leading-zero `transaction_id` preservation (UT-17), mixed basket (valid rule + valid no-rule) passing while unknown typo flags `ready: false`, `jumlah_item > 11` warning in batch, `preview_digest` mismatch returning `409`, invalid file/header/oversize returning `422` (UT-16), and CSV/XLSX formula-injection sanitization (UT-17).
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement template generator, batch validator/preview/run, SHA-256 `preview_digest`, and safe CSV/XLSX exporter.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 7: Model Analytics Endpoint (`GET /api/v1/models`)

**Files:**
- Create: `backend/app/services/analytics_service.py`
- Create: `backend/app/routes/models.py`
- Test: `backend/tests/test_models_analytics.py`

**Interfaces:**
- Produces: `GET /api/v1/models` returning specs, parameters, exact audit metrics, K-Means vs AH cross-tab, AH `nearest_neighbor_reference` note, `min_support` experiment table from ECLAT notebook, ECLAT vs FP-Growth comparison, `min_lift`/`N` audit caveats, and explicit *"Belum diverifikasi"* statuses.

- [ ] **Step 1: Write failing test checking payload structure, zero fabricated metrics, and presence of all audit caveats.**
- [ ] **Step 2: Run pytest to verify failure.**
- [ ] **Step 3: Implement `AnalyticsService` reading from `model_schema.json` + live adapters + verified audit values.**
- [ ] **Step 4: Run pytest to verify pass.**

---

### Task 8: Frontend Scaffold, Design System Tokens, Logo, Shell & Landing (`/`)

**Files:**
- Create: `frontend/` (Next.js App Router + TypeScript + `motion/react` + `recharts` + `lucide-react`)
- Copy: `docs/logo.png` → `frontend/public/brand/logo.png`
- Create: `frontend/next.config.ts` (rewrites `/api/v1/:path*` → `${FLASK_API_ORIGIN}/api/v1/:path*`)
- Create: `frontend/src/app/globals.css` (exact `DESIGN.md` tokens, typography, gradients, radii, shadows)
- Create: `frontend/src/lib/api.ts`, `frontend/src/lib/format.ts` (`id-ID`, `tabular-nums`)
- Create: `frontend/src/components/Navbar.tsx`, `Footer.tsx`, `BrandLogo.tsx`, `MotionPrimitives.tsx`
- Create: `frontend/src/app/layout.tsx`, `frontend/src/app/page.tsx`

- [ ] **Step 1: Scaffold Next.js App Router TypeScript app in `frontend/`, install `motion`, `recharts`, `lucide-react`, copy `docs/logo.png`.**
- [ ] **Step 2: Configure `next.config.ts` API rewrite proxy and implement `DESIGN.md` CSS variables, fonts (Georgia + Inter), sticky glass navbar, footer, and `<MotionConfig reducedMotion="user">`.**
- [ ] **Step 3: Build Landing page (`/`) with hero, feature overview, 3-step usage flow, live `/api/v1/health` status indicator, and CTA "Buka dashboard".**

---

### Task 9: Dashboard (`/dashboard`) & Dataset Explorer (`/dataset`)

**Files:**
- Create: `frontend/src/app/dashboard/page.tsx` + CSS module
- Create: `frontend/src/app/dataset/page.tsx` + CSS module
- Create: `frontend/src/components/charts/SalesCharts.tsx`

- [ ] **Step 1: Build `/dashboard` with `from`/`to`/`day_type` filters, 4 KPI cards with count-up, Recharts daily trend line chart (`1200ms`), time-of-day bar chart (`1000ms`), top products bar chart, insight cards, and quick links.**
- [ ] **Step 2: Build `/dataset` with schema metadata panel, `view=items` & `view=transactions` tabs synced to URL, search/sort/server pagination, and transaction detail drawer/modal preserving full basket.**

---

### Task 10: Clustering (`/clustering`), Association (`/association`), & Model Analytics (`/model-analytics`)

**Files:**
- Create: `frontend/src/app/clustering/page.tsx` + components (`ProfilesTab`, `ManualTab`, `CartTab`, `BatchTab`)
- Create: `frontend/src/app/association/page.tsx` + components (`PatternsTab`, `SingleTab`, `BatchTab`, `BundlesTab`)
- Create: `frontend/src/app/model-analytics/page.tsx` + components (`ClusteringAnalyticsTab`, `AssociationAnalyticsTab`)
- Create: `frontend/src/components/ProductPicker.tsx`, `BatchUploadCard.tsx`

- [ ] **Step 1: Build `/clustering` with algorithm selector (`kmeans`, `agglomerative`, both) and 4 URL-synced tabs: `profiles` (corrected K-Means names, original AH `Cluster 0/1/2` + actual stats), `manual` (dynamic schema, `HH:MM` 24h, `jumlah_item > 11` warning banner), `cart` (ProductPicker + qty), and `batch` (template download, line-item upload/preview with error/warning rows, digest-bound run, results table, chart, CSV/XLSX export).**
- [ ] **Step 2: Build `/association` with algorithm selector (`eclat`, `fpgrowth`, both) and 4 URL-synced tabs: `patterns` (`exact`/`subset` + filters), `single` (93-item picker showing rule availability badge, `no_match` transparent empty state, evidence per method, default sort `confidence DESC`), `batch` (mixed-basket preview, typo error flags, run, export), and `bundles` (28 size-2 & 3 size-3 unique bundles, no pricing).**
- [ ] **Step 3: Build `/model-analytics` with `clustering` & `association` tabs covering features, preprocessing, params, exact Silhouette/DBI/CH metrics, cross-tab matrix, AH `nearest_neighbor_reference` note, `min_support` experiment chart/table, ECLAT vs FP-Growth comparison, `min_lift: 1.2` & `N=9464/9465` audit notes, and *"Belum diverifikasi"* badges.**

---

### Task 11: Verification, E2E Smoke Check, Production Build & README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Run full backend test suite** (`backend\.venv\Scripts\pytest.exe -v`).
- [ ] **Step 2: Run frontend typecheck, lint, and production build** (`npm run lint && npx tsc --noEmit && npm run build`).
- [ ] **Step 3: Boot Flask + Next.js, verify `/api/v1/health` through proxy, and run a Playwright visual/functional smoke check across all 6 routes (desktop + mobile viewport) verifying console errors = 0, logo rendering, chart rendering, and key interactive flows.**
- [ ] **Step 4: Write concise `README.md`** with setup steps for Python 3.13 `.venv` & Node, env vars, running both servers (including Waitress option), health check, and known limitations.
- [ ] **Step 5: Verify no existing files in `model/` or `docs/` were modified or deleted.**

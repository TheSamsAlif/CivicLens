# CivicLens — Phase 11 Production Readiness Report

> **Audit Scope:** Full read-only inspection of `README.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY_AUDIT_REPORT.md`, `docs/DEPLOYMENT_GUIDE.md`, `render.yaml`, `frontend/vercel.json`, `backend/Dockerfile`, `backend/.env.example`, `backend/app/core/config.py`, `backend/app/services/storage_service.py`, `backend/app/api/v1/health.py`, `frontend/.env.local.example`, and Alembic migrations.
>
> **No production changes were applied and no deployment was executed.** All items below await your approval.

---

## 1. Status Legend
- **Ready** — Configured and verified locally in the existing codebase.
- **Needs configuration** — Code exists; requires live environment variables or service provisioning.
- **Blocked** — Code or migration issue must be fixed before deploying to production.
- **Requires manual verification** — Must be checked on the live deployed infrastructure.

---

## 2. Production Readiness Matrix

| # | Area | Status | Factual Codebase Finding |
| --- | --- | --- | --- |
| 1 | Production build config (Frontend) | **Ready** | `frontend/vercel.json` sets `framework: "nextjs"`, `buildCommand: "npm run build"`, `installCommand: "npm install"`, and security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`). Local `next build` passed `21/21` routes. |
| 2 | Production build config (Backend) | **Ready** | `backend/Dockerfile` uses `python:3.12-slim`, installs `libpq5` + `requirements.txt`, exposes `8000`, and starts `uvicorn` on `${PORT:-8000}`. |
| 3 | Render Blueprint (`render.yaml`) | **Needs configuration** | Configured for `rootDir: backend`, `runtime: docker`, `healthCheckPath: /api/v1/healthz`, `APP_ENV=production`, `DEBUG="false"`, auto-generated `SECRET_KEY`, `COOKIE_SECURE="true"`, `COOKIE_SAMESITE=none`. Requires manual entry of `DATABASE_URL`, `CORS_ORIGINS`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. |
| 4 | Vercel Frontend Env (`NEXT_PUBLIC_API_URL`) | **Needs configuration** | Documented in `frontend/.env.local.example`; defaults to `http://localhost:8000/api/v1` in `src/lib/api.ts`. Must be set to the live Render HTTPS URL in Vercel Project Settings. |
| 5 | PostgreSQL + PostGIS Database | **Needs configuration** | Code uses native `Geometry(POINT, 4326)`, `GIST` index, and `ST_DWithin` / `ST_Distance` on PostgreSQL (`backend/app/db/types.py`, `backend/app/services/issue_service.py`). Live database must be provisioned with `CREATE EXTENSION IF NOT EXISTS postgis;` enabled. |
| 6 | Alembic Migrations on Fresh DB | **Blocked** | **Real bug found:** `0001_initial_schema.py` calls `Base.metadata.create_all(bind=bind)`, which creates columns from the **current** `AIDetectionResult` ORM model (already including `model_name`, `inference_status`, `confidence_tier`, `severity_breakdown`, `error_message`). Running `0002_ai_inference_fields.py` immediately afterward on a fresh DB will fail with a duplicate-column error unless `0002` checks column existence or `0001` uses explicit `op.create_table(...)`. |
| 7 | Database Seeding in Startup | **Needs configuration** | `backend/Dockerfile` runs `alembic upgrade head && uvicorn ...` but does **not** run `python -m app.db.seed`. On a fresh production DB, `roles`, `permissions`, and `issue_categories` will be empty until `seed` is executed manually (or safely added to deployment). |
| 8 | Persistent Image Storage (R2 / S3) | **Blocked** | `backend/app/services/storage_service.py` writes files directly to local disk (`UPLOAD_DIR=./uploads`). Render container filesystems are ephemeral and wipe uploads on redeploy/restart. `boto3` is not yet in `requirements.txt` and no S3/R2 env vars exist in `app/core/config.py`. |
| 9 | CORS, Cookies & Production Security | **Ready** | `backend/app/main.py` enforces strict startup checks when `APP_ENV=production`: requires `DATABASE_URL`, `SECRET_KEY` (≥32 chars), `COOKIE_SECURE=true`, and rejects wildcard `*` in `CORS_ORIGINS`. Adds `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS`. |
| 10 | Rate Limiting (Multi-Instance) | **Needs configuration** | `app/core/rate_limit.py` uses `InMemoryRateLimiter` (works for single Render instance). Replace with Redis if scaling beyond 1 instance/worker. |
| 11 | Structured Logging & Error Monitoring | **Needs configuration** | `app/core/errors.py` returns clean JSON errors (`INTERNAL_SERVER_ERROR`), but `handle_unexpected_error` does **not** log exception tracebacks yet, and no structured logger or Sentry/error tracker is configured. |
| 12 | Health Check Endpoint | **Ready** | `GET /api/v1/healthz` runs real `SELECT 1` against the DB and returns `{"status":"ok","database":"connected","dialect":"..."}` or `503 DATABASE_UNAVAILABLE`. |
| 13 | AI Model (YOLO + OpenCV) | **Blocked (Intentionally Unavailable)** | `AI_MODEL_PATH` is empty; `ultralytics` and `opencv-python-headless` are not in `backend/requirements.txt`. `GET /api/v1/ai/status` honestly reports `production_ready: false` (`model_unavailable`). **Keep explicitly marked unavailable** until trained Dhaka `.pt` weights are validated. |
| 14 | Secrets & `.gitignore` Hygiene | **Ready** | `.gitignore` blocks `.env`, `.env.local`, `.venv/`, `uploads/`, `backend/uploads/`, `*.db`, `*.sqlite3`, `*.pt`, `*.onnx`, `runs/`, `node_modules/`, `.next/`. No hardcoded secrets in source. |
| 15 | Production Smoke Tests (Live Hosts) | **Requires manual verification** | Cannot be executed until Render, Vercel, and PostgreSQL+PostGIS are provisioned. Checklist provided in Section 5 below. |

---

## 3. Exact Environment Variables From Existing Codebase

### Backend (`backend/app/core/config.py` & `render.yaml`)
- `APP_NAME` (default: `"CivicLens API"`)
- `APP_ENV` (set to `production`)
- `DEBUG` (set to `false`)
- `API_V1_PREFIX` (default: `/api/v1`)
- `DATABASE_URL` (**required** — PostgreSQL + PostGIS connection URL)
- `SECRET_KEY` (**required**, ≥32 chars — auto-generated by `render.yaml`)
- `JWT_ALGORITHM` (default: `HS256`)
- `ACCESS_TOKEN_EXPIRE_MINUTES` (default: `30`)
- `REFRESH_TOKEN_EXPIRE_DAYS` (default: `7`)
- `COOKIE_SECURE` (must be `true` in production)
- `COOKIE_SAMESITE` (set to `none` in `render.yaml` for cross-origin Vercel ↔ Render HTTPS)
- `CORS_ORIGINS` (exact comma-separated frontend origins, e.g., `https://civiclens.vercel.app`)
- `UPLOAD_DIR` (default: `./uploads` — **ephemeral until R2/S3 adapter is added**)
- `MAX_UPLOAD_SIZE_BYTES` (default: `10485760`)
- `ALLOWED_IMAGE_TYPES` (default: `image/jpeg,image/png,image/webp`)
- `AI_MODEL_PATH` (default: `""` — keep empty until trained weights exist)
- `AI_MODEL_NAME` (default: `civiclens-yolo-unconfigured`)
- `AI_MODEL_VERSION` (default: `untrained`)
- `AI_CONFIDENCE_HIGH` (default: `0.75`)
- `AI_CONFIDENCE_MEDIUM` (default: `0.45`)
- `AI_MAX_IMAGE_DIM` (default: `1280`)
- `AI_AUTO_RUN_ON_UPLOAD` (default: `true`)
- `BOOTSTRAP_ADMIN_EMAIL` (optional first-time admin seed email)
- `BOOTSTRAP_ADMIN_PASSWORD` (optional first-time admin seed password; clear after initial seed)

### Frontend (`frontend/.env.local.example` & `src/lib/api.ts`)
- `NEXT_PUBLIC_API_URL` (e.g., `https://<render-service>.onrender.com/api/v1`)

*(No R2/S3 env vars exist in `backend/app/core/config.py` yet — adding them requires your approval before modifying code.)*

---

## 4. Exact Pre-Deployment & Deployment Commands

### A. Verify PostGIS on Managed PostgreSQL
```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Full_Version();
```

### B. Run Migrations & Seed (After fixing the `0002` fresh-DB blocker)
```bash
alembic upgrade head
python -m app.db.seed
```

### C. Run Backend Tests Against Real PostGIS Staging DB
```powershell
cd "e:\AI TEST FOLDER\civiclens\backend"
$env:TEST_DATABASE_URL="postgresql+psycopg2://USER:PASS@HOST:5432/DBNAME?sslmode=require"
.\.venv\Scripts\pytest.exe
```

### D. Verify Frontend Build
```powershell
cd "e:\AI TEST FOLDER\civiclens\frontend"
npm.cmd run build
```

---

## 5. Production Smoke Test Plan (Run After Live Deployment)
1. **Health & DB dialect**: `curl -sS https://<api>/api/v1/healthz` → expect `{"status":"ok","database":"connected","dialect":"postgresql"}`.
2. **AI honest status**: `curl -sS https://<api>/api/v1/ai/status` → expect `"production_ready": false`.
3. **Auth & RBAC**: Register citizen → login → confirm `/citizen` loads → confirm `/api/v1/admin/overview` returns `403`.
4. **Admin login & workflow**: Log in as bootstrap admin → verify `/admin` KPIs, `/admin/map` markers & heatmap, status transition, audit log entry, and CSV export (`_csv_safe`).
5. **Upload persistence across restart**: Upload a PNG via `/citizen/report` → trigger Render restart/redeploy → confirm image still renders *(will FAIL until R2/S3 storage is implemented)*.
6. **CORS & security headers**: Confirm Vercel origin succeeds with credentials, unknown origins are rejected, and `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` headers are present.

---

## 6. Recommended Fixes Before Deploying (Awaiting Approval)
1. **Fix `0002_ai_inference_fields.py`** to inspect existing columns (`sa.inspect(bind).get_columns(...)`) before calling `op.add_column(...)`, so fresh PostgreSQL databases migrate cleanly without duplicate-column failure.
2. **Add Cloudflare R2 / S3-compatible persistent storage** behind `storage_service.py` (using `boto3` and env-configured bucket credentials) so uploaded images survive Render restarts/redeploys.
3. **Add structured exception logging** in `backend/app/core/errors.py` (`handle_unexpected_error`) using Python's `logging` module (never logging secrets/passwords/tokens).
4. **Run `python -m app.db.seed` idempotently** as part of deployment or initial release command.

**Waiting for your approval before modifying any code or deploying.**

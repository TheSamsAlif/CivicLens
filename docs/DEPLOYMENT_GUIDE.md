# CivicLens — Production Deployment Guide

> **Deployment Status:** Configuration files (`render.yaml`, `frontend/vercel.json`, `backend/Dockerfile`, `.gitignore`) are prepared and ready. **Live cloud deployment has NOT yet been executed** — do not mark deployment complete until every production verification check below passes against your live hosts.

---

## 1. Architecture Overview
- **Frontend**: **Vercel** (Next.js App Router, HTTPS automatic)
- **Backend API**: **Render** (Dockerized FastAPI via `render.yaml`)
- **Database**: **Managed PostgreSQL with PostGIS** (verify `CREATE EXTENSION postgis;` is enabled on the chosen provider, e.g., Neon, Supabase Postgres, Render Postgres with PostGIS, or RDS)
- **Object Storage (Required for permanent uploads)**: S3-compatible bucket (e.g., Cloudflare R2 or AWS S3) — **do not rely on Render's temporary local disk** for permanent citizen photographs.
- **AI Worker (Optional Phase 4)**: Dedicated Python container with `ultralytics`, `opencv-python-headless`, and trained `.pt` weights.

---

## 2. Environment Variables Reference

### Backend (`Render` / `backend/.env`)
| Variable | Required | Production Example / Rule |
| --- | :---: | --- |
| `APP_ENV` | Yes | `production` (activates strict secret/CORS/HSTS checks) |
| `DEBUG` | Yes | `false` |
| `DATABASE_URL` | Yes | `postgresql+psycopg2://USER:PASS@HOST:5432/DBNAME?sslmode=require` |
| `SECRET_KEY` | Yes | Generate 64-hex secret (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `COOKIE_SECURE` | Yes | `true` (enforced in production) |
| `COOKIE_SAMESITE` | Yes | `none` (when frontend & backend are on different HTTPS domains) |
| `CORS_ORIGINS` | Yes | Exact Vercel origin, e.g., `https://civiclens.vercel.app` (never `*`) |
| `STORAGE_BACKEND` | Yes | `s3` for Cloudflare R2 / S3 (`local` for dev only) |
| `S3_ENDPOINT_URL` | R2/Custom | `https://<account_id>.r2.cloudflarestorage.com` |
| `S3_BUCKET_NAME` | When `s3` | Private bucket name |
| `S3_ACCESS_KEY_ID` | When `s3` | Storage API access key ID |
| `S3_SECRET_ACCESS_KEY` | When `s3` | Storage API secret key |
| `S3_REGION` | When `s3` | `auto` (R2) or AWS region |
| `S3_SIGNED_URL_EXPIRE_SECONDS` | No | `300` (5 minutes) |
| `AI_MODEL_PATH` | No | Leave empty until trained Dhaka YOLO weights are mounted |
| `AI_MODEL_NAME` | No | e.g., `civiclens-yolo11s` |
| `AI_MODEL_VERSION` | No | e.g., `1.0.0` |
| `MAX_UPLOAD_SIZE_BYTES` | No | `10485760` (10 MB) |
| `BOOTSTRAP_ADMIN_EMAIL` | First run | Admin login email (clear after initial seed if desired) |
| `BOOTSTRAP_ADMIN_PASSWORD` | First run | Strong unique password (never reuse dev passwords) |

### Frontend (`Vercel`)
| Variable | Required | Example |
| --- | :---: | --- |
| `NEXT_PUBLIC_API_URL` | Yes | `https://civiclens-api.onrender.com/api/v1` |

---

## 3. Database Setup & Migrations (PostgreSQL + PostGIS)
1. Provision a PostgreSQL 15+ instance and confirm PostGIS support:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   SELECT PostGIS_Full_Version();
   ```
2. Run Alembic migrations and idempotent seeding (automatically executed by `backend/Dockerfile` CMD on startup, or manually):
   ```bash
   alembic upgrade head
   python -m app.db.seed
   ```
3. Verify tables & GIST index exist:
   ```sql
   \dt
   \di ix_civic_issues_location_gist
   ```

---

## 4. Deploy Backend (Render)
1. Push the repository to GitHub (confirm `.env`, `uploads/`, `*.db`, `*.pt` are ignored by `.gitignore`).
2. In Render, click **New → Blueprint** and select this repository (`render.yaml`).
3. Populate `DATABASE_URL`, `CORS_ORIGINS`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`. (`SECRET_KEY` auto-generates securely.)
4. Health check hits `GET /api/v1/healthz` and confirms live DB connectivity (`SELECT 1`).

---

## 5. Deploy Frontend (Vercel)
1. Import the repository in Vercel with **Root Directory** set to `frontend`.
2. Set `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/api/v1`.
3. `frontend/vercel.json` automatically configures security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`).
4. Deploy and update `CORS_ORIGINS` on Render to match the exact production Vercel domain.

---

## 6. Post-Deployment Verification Checklist
- [ ] `GET https://<api>/api/v1/healthz` returns `{"status":"ok","database":"connected","dialect":"postgresql"}`.
- [ ] Citizen registration, login, logout, and `/citizen` route guard work over HTTPS.
- [ ] Issue submission + photo upload persists properly (switch to S3/R2 for permanent durability).
- [ ] `/api/v1/geo/markers` and `/api/v1/geo/heatmap?mode=reported|verified` return real PostGIS data with privacy rounding.
- [ ] Non-admin citizen receives `403` on `/api/v1/admin/overview` and `/admin` UI.
- [ ] Admin can verify, update status, correct category/severity, export sanitized CSV, and inspect audit logs.
- [ ] `GET /api/v1/ai/status` honestly reflects whether trained YOLO weights are active.

---

## 7. Maintenance & Backups
- Schedule daily automated PostgreSQL backups on your managed database host.
- Rotate `SECRET_KEY` periodically (note: invalidates active JWTs).
- Monitor `/api/v1/healthz` with an external uptime check.
- Re-run `pytest` against a staging PostGIS database (`TEST_DATABASE_URL`) before every release.

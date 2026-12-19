# CivicLens — Technical Security, QA & Performance Audit Report

> **Honesty Statement:** No software system can be guaranteed 100% secure or bug-free. This report documents the actual automated checks executed locally, the real issues discovered and fixed, and the remaining limitations that must be addressed before full public production launch.

## 1. Automated Test Execution Summary (Actually Executed)
- **Backend Test Suite (`pytest`)**: **24 tests executed locally** against an isolated real SQLAlchemy database (SQLite fallback with Haversine distance when `TEST_DATABASE_URL` is not set).
  - Covers: Health check, Auth (register/login/duplicate email/wrong password/unauthenticated blocks), Citizen Portal workflow (profile update, Bangla submission, photo upload, owner-only photo download `200` vs other-user `403`, My Reports, Details), Coordinate & category validation, Image upload validation (valid PNG + disallowed MIME `415` + spoofed non-image bytes `400`), Geospatial nearby query, AI module (confidence tiers, resize & corrupt image handling, transparent severity estimator, honest `model_unavailable`, confusion matrix math, `/ai/status` & `/ai/issues/{id}/analyze`), GIS privacy/rounding & reported vs verified heatmap density, Admin overview/status workflow/AI correction/audit logs/CSV export, Duplicate detection (`auto_merged: false`), Priority score math, Bilingual assistant, City insights, CSV formula injection sanitization, and Security headers.
- **Frontend Production Build (`next build`)**: **21/21 routes compiled, TypeScript type-checked, and prerendered cleanly with 0 errors**.

### Not Executed in This Local Audit
- Live PostgreSQL + PostGIS execution (`ST_DWithin` / `GIST` index tested via SQL compilation & dialect branch; run `TEST_DATABASE_URL=postgresql+psycopg2://... pytest` against a live PostGIS server before launch).
- Automated headless browser E2E / visual regression screenshots (Playwright).
- Live YOLO inference against a real trained `.pt` weights file and held-out Dhaka test dataset.
- Load/stress testing under concurrent traffic.

---

## 2. Security Findings & Fixes Applied

| Severity | Finding | Status | Fix / Details |
| --- | --- | --- | --- |
| **High** | CSV Formula Injection risk in `GET /api/v1/admin/reports/export` | **Fixed** | Added `_csv_safe()` sanitizer neutralizing leading `=`, `+`, `-`, `@`, `\t`, `\r` characters before CSV output (`test_csv_formula_injection_sanitized`). |
| **High** | Missing request rate limiting on auth & issue creation endpoints | **Fixed (Single-Instance)** | Added sliding-window `InMemoryRateLimiter` middleware in `app/core/rate_limit.py` (20/min login, 10/min register, 60/min issue writes). *Note: upgrade to Redis-backed limiter for multi-replica production.* |
| **High** | Production startup lacked strict `SECRET_KEY` / `COOKIE_SECURE` / wildcard CORS guard | **Fixed** | `create_app()` now fails fast when `APP_ENV=production` if `SECRET_KEY` is missing/<32 chars, `COOKIE_SECURE` is false, or `CORS_ORIGINS` contains `*`. |
| **Medium** | Missing `Strict-Transport-Security` and `Permissions-Policy` headers | **Fixed** | Added `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and production `HSTS` in both FastAPI (`app/main.py`) and `frontend/vercel.json`. |
| **Low** | Pillow `Image.getdata()` deprecation warning in perceptual hash | **Fixed** | Updated `app/intelligence/duplicates.py` to prefer `get_flattened_data()` with fallback. |

### Verified Security Controls
- **SQL Injection**: All database operations use SQLAlchemy ORM parameterized queries; PostGIS `ST_DWithin` uses bound parameters (`:lng`, `:lat`, `:radius`).
- **Password Storage**: Argon2id hashing (`argon2-cffi`).
- **Authorization (RBAC)**: Every `/api/v1/admin/*` and privileged `/api/v1/intelligence/*` endpoint enforces `require_role("administrator")`; citizens cannot view or edit another user's issues or uploaded photos (`403 Forbidden`).
- **Privacy**: `/api/v1/geo/markers` omits reporter identities/emails/phones and rounds coordinates to 4 decimal places (~11m).
- **File Uploads**: Strictly checks MIME allowlist, 10 MB size cap, actual Pillow-decoded format (rejects spoofed extensions), SHA-256 hash, and resolved path containment.

---

## 3. Performance Findings & Notes
- **Indexes in place**: Composite index on `civic_issues(city_code, complaint_status, category_id, created_at)`, lat/lng B-tree index, and PostGIS `GIST` spatial index on `civic_issues.location`.
- **Async AI execution**: Image uploads trigger AI analysis via FastAPI `BackgroundTasks` so upload requests return immediately.
- **Map clustering**: Zoom-aware Leaflet clustering prevents DOM marker overload when zoomed out.
- **Future optimization**: Move `overview` and `insights` aggregations from Python in-memory loops to SQL `GROUP BY` / materialized views once record count exceeds ~50,000 issues.

---

## 4. Remaining Production Limitations (Must Resolve Before Public Launch)
1. **Ephemeral local file storage (`./uploads`)**: Render containers reset disk on redeploy. Replace `storage_service.py` persistence with S3-compatible object storage (Cloudflare R2 / AWS S3) using signed URLs.
2. **Trained AI model not yet supplied**: `AI_MODEL_PATH` is unset; detection honestly reports `model_unavailable` until trained Dhaka weights (`pothole`, `garbage`, `road_damage`, `waterlogging`, `broken_streetlight`) are evaluated and deployed.
3. **In-memory rate limiter**: Sufficient for single instance; switch to Redis for multi-worker/multi-instance scaling.
4. **CSRF with `SameSite=None`**: Cross-origin cookie auth uses Bearer tokens alongside cookies; ensure exact `CORS_ORIGINS` allowlist and add double-submit CSRF tokens if relying solely on cookies in production.
5. **No password-reset email provider connected yet**: Forgot-password UI is frontend-only pending SMTP/Resend integration.

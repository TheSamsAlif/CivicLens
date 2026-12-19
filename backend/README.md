# CivicLens Backend API (FastAPI + PostgreSQL/PostGIS)

Production-minded RESTful API for **CivicLens — AI-Powered Smart City Intelligence Platform**.

## Features Implemented
- **9 SQLAlchemy ORM Entities**: `users`, `roles`, `permissions`, `role_permissions`, `civic_issues`, `issue_categories`, `uploaded_images`, `ai_detection_results`, `issue_status_history`, `notifications`, `administrative_actions`.
- **PostgreSQL + PostGIS**: `civic_issues.location` uses `Geometry(POINT, 4326)` with a `GIST` spatial index and `ST_DWithin` / `ST_Distance` queries in `/api/v1/issues/nearby` (with an accurate Haversine fallback when running unit tests on SQLite).
- **Security & RBAC**: Argon2id password hashing, JWT tokens (Bearer header & `HttpOnly` cookie), `citizen` and `administrator` roles with permission links, strict owner-only editing/viewing checks, security response headers, CORS allowlist, and Pillow-verified image uploads (MIME + decoded format + size limit + SHA-256 + path traversal guard).
- **Workflow Enforcement**: Validated state machine `submitted → under_review → verified → in_progress → resolved`, plus `rejected` and `duplicate` (reason and `duplicate_of_issue_id` required).
- **OpenAPI Docs**: Available at `/api/v1/docs` and `/api/v1/redoc`.

## Local Setup (Windows PowerShell)

### 1. Create `.env` from example
```powershell
cd "e:\AI TEST FOLDER\civiclens\backend"
Copy-Item .env.example .env
```
Generate a strong secret key and set `DATABASE_URL` and `SECRET_KEY` inside `.env`:
```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

### 2. Provision PostgreSQL with PostGIS
```sql
CREATE DATABASE civiclens_db;
CREATE USER civiclens_user WITH PASSWORD 'YOUR_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE civiclens_db TO civiclens_user;
\c civiclens_db
CREATE EXTENSION IF NOT EXISTS postgis;
```

### 3. Run Alembic Migrations & Seed
```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.db.seed
```

### 4. Start FastAPI Server
```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```
Open: `http://localhost:8000/api/v1/docs`

## Run Automated Tests
Runs against an isolated real SQLAlchemy database (SQLite by default, or PostgreSQL/PostGIS when `TEST_DATABASE_URL` is set):
```powershell
.\.venv\Scripts\pytest.exe
```

# CivicLens — AI-Powered Smart City Intelligence Platform

A Dhaka-first, multi-city civic intelligence platform built with **Next.js (TypeScript)**, **Tailwind CSS**, **FastAPI**, **PostgreSQL + PostGIS**, **Leaflet + OpenStreetMap**, **Recharts**, and a modular **YOLO + OpenCV** detection interface.

## Repository Structure
```text
civiclens/
├── frontend/          # Next.js App Router + TypeScript + Tailwind CSS + Leaflet + Recharts
├── backend/           # FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL/PostGIS + AI module
├── docs/
│   ├── ARCHITECTURE.md            # Complete system blueprint & ER diagram
│   ├── SECURITY_AUDIT_REPORT.md   # QA, security & performance audit findings
│   └── DEPLOYMENT_GUIDE.md        # Vercel + Render + PostGIS deployment instructions
├── render.yaml        # Render Blueprint for FastAPI Docker service
└── .gitignore         # Prevents committing secrets, uploads, DBs, and model weights
```

## Key Capabilities
- **Citizen Portal (`/citizen`)**: Registration/login/logout, profile management, 3-step bilingual report submission (Bangla/English), interactive OpenStreetMap pin picker with permission-gated browser geolocation, photo upload with progress bar, My Reports tracking, authenticated Issue Details, and Notifications.
- **Admin Dashboard (`/admin`)**: Role-protected (`administrator` only) real-DB KPI overview, issue management with photo viewer & full status workflow (`Submitted → Under Review → Verified → In Progress → Resolved`, plus `Rejected` / `Duplicate`), category/severity correction, user management with confirmation dialogs, read-only audit logs, date-based reports, and formula-safe CSV export.
- **Interactive City Map & Heatmap (`/admin/map`)**: Category-styled markers, zoom-aware clustering, reported vs. verified density heatmap, category/status/severity/date filters, rounded coordinates (~11m) for privacy, and OpenStreetMap attribution.
- **AI Image Detection (`backend/app/ai/`)**: Verified YOLO + OpenCV/Pillow inference wrapper, transparent heuristic severity estimator, async `BackgroundTasks` integration, and evaluation script (`app/ai/evaluate.py`). Honestly reports `model_unavailable` until trained Dhaka weights are supplied via `AI_MODEL_PATH`.
- **Advanced Intelligence (`backend/app/intelligence/`)**: Non-auto-merging duplicate detection (proximity + category + time + SHA-256 / aHash), explainable `0–100` priority scoring, documentation-grounded Bangla/English assistant widget, and real City Insights.
- **Bilingual UI**: English & বাংলা toggle with **Hind Siliguri** Unicode font.

## Quick Local Start

### Backend
```powershell
cd "e:\AI TEST FOLDER\civiclens\backend"
Copy-Item .env.example .env
# Edit .env with your PostgreSQL/PostGIS DATABASE_URL and a 64-hex SECRET_KEY
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.db.seed
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
OpenAPI docs: `http://localhost:8000/api/v1/docs`

### Frontend
```powershell
cd "e:\AI TEST FOLDER\civiclens\frontend"
Copy-Item .env.local.example .env.local
npm.cmd run dev
```
App: `http://localhost:3000`

### Automated Tests
```powershell
cd "e:\AI TEST FOLDER\civiclens\backend"
.\.venv\Scripts\pytest.exe
```

## Important Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [AI Model & Dataset Guide](backend/docs/AI_MODEL_AND_DATASET_GUIDE.md)
- [Security & QA Audit Report](docs/SECURITY_AUDIT_REPORT.md)
- [Production Deployment Guide](docs/DEPLOYMENT_GUIDE.md)

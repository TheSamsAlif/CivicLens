# CivicLens — System Architecture & Technical Blueprint

> **Status Notice:** This blueprint defines the complete production architecture for **CivicLens — AI-Powered Smart City Intelligence Platform** (Dhaka-first, multi-city ready).
> Currently **implemented**: Next.js TypeScript frontend UI with clearly labeled demo/mock data (`frontend/`).
> Currently **planned (not yet implemented)**: FastAPI backend, PostgreSQL/PostGIS database, live YOLO/OpenCV inference, real authentication, duplicate detection service, and Bangla AI Assistant.

---

## 1. Complete System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (Vercel — Next.js + TypeScript)"]
        LP["Landing & Public Pages"]
        CP["Citizen Portal"]
        AD["Admin Dashboard"]
        AIP["AI Intelligence Panel"]
        MAP["Leaflet + OpenStreetMap"]
    end

    subgraph API["Backend API (Render — Python FastAPI)"]
        GW["API Router /api/v1"]
        AUTH["Auth & RBAC Service (JWT HttpOnly Cookies)"]
        ISSUES["Issues & Tracking Service"]
        GEO["Geospatial & Heatmap Service"]
        DUP["Duplicate Detection Engine"]
        CAT["Category & City Config Service"]
        BN["Bangla AI Assistant (Planned)"]
        NOTIF["Notifications Service"]
    end

    subgraph AI["AI Inference Pipeline (Python Worker)"]
        PRE["OpenCV Preprocessing"]
        YOLO["YOLO Object Detection Model"]
        POST["Severity & Confidence Scoring"]
        HASH["Perceptual Image Hashing"]
    end

    subgraph Data["Data & Storage Layer"]
        PG[("PostgreSQL + PostGIS")]
        OBJ[("Object Storage (S3/R2 compatible)")]
        REDIS[("Redis Cache / Job Queue")]
    end

    Client -->|HTTPS REST / JSON| GW
    GW --> AUTH
    GW --> ISSUES
    GW --> GEO
    GW --> DUP
    GW --> CAT
    GW --> BN
    GW --> NOTIF

    ISSUES --> PG
    ISSUES --> OBJ
    ISSUES -->|Enqueue Image| REDIS
    REDIS --> AI
    PRE --> YOLO --> POST --> PG
    PRE --> HASH --> DUP
    GEO --> PG
    DUP --> PG
    AUTH --> PG
    NOTIF --> PG
```

### Multi-City Scalability Design
- Every city-scoped entity (`wards`, `issues`, `heatmaps`, `categories_config`, `admin_scopes`) references `city_id`.
- **Phase 1 Seed**: Dhaka (`DAC`), split into Dhaka North City Corporation (DNCC) and Dhaka South City Corporation (DSCC) zones/wards.
- **Future Cities**: Chattogram, Sylhet, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh can be added via database rows and GeoJSON boundary imports with zero code rewrites.

### Initial Issue Categories
1. Potholes & Road Damage (`pothole`)
2. Garbage Accumulation (`garbage`)
3. Waterlogging (`waterlogging`)
4. Broken Streetlights (`streetlight`)
5. Traffic Obstruction (`traffic`)

---

## 2. Module Dependency Map

| Module | Depends On | Notes |
| --- | --- | --- |
| Citizen Portal | Auth, Issues, Categories, Notifications, Map | Citizens submit reports and track status |
| Admin Dashboard | Auth (RBAC), Issues, Analytics, Users, Categories, Map | Role-scoped operational views |
| Civic Issue Reporting | Categories, Storage, AI Pipeline, Duplicate Detection | Photo upload triggers async AI + dedup |
| AI Image Detection | Storage, OpenCV, YOLO Model, Issues | Returns bounding boxes, class, confidence, severity |
| Duplicate Detection | PostGIS, Perceptual Hash, Text Similarity, Issues | Flags potential duplicates within configurable radius |
| Interactive City Map | PostGIS, Issues, Categories, Leaflet + OSM | Marker clustering & ward boundaries |
| Geographic Heatmap | PostGIS, Issues | Density aggregation by time window & category |
| Issue Tracking System | Issues, Notifications, Audit Logs | Status workflow transitions |
| Analytics & Reports | Issues, Categories, Wards, Recharts | Aggregated KPIs & exportable reports |
| Bangla AI Assistant | Issues, Knowledge Base, LLM Provider (TBD) | Planned Q&A and guided reporting in Bangla/English |

---

## 3. Folder Structure

### Frontend (`frontend/` — Next.js App Router + TypeScript)
```text
frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── layout.tsx                    # Root layout, dark navy theme, fonts
│   │   ├── globals.css                   # Tailwind v4 + design tokens
│   │   ├── page.tsx                      # Landing page
│   │   ├── (auth)/
│   │   │   ├── layout.tsx                # Auth shell layout
│   │   │   ├── login/page.tsx            # Login page
│   │   │   ├── register/page.tsx         # Registration page
│   │   │   └── forgot-password/page.tsx  # Password recovery UI
│   │   ├── citizen/
│   │   │   ├── layout.tsx                # Citizen sidebar & topbar shell
│   │   │   ├── page.tsx                  # Citizen overview
│   │   │   ├── report/page.tsx           # Report a Problem (with AI preview stub)
│   │   │   ├── reports/page.tsx          # My Reports list
│   │   │   ├── reports/[id]/page.tsx     # Issue Details & timeline
│   │   │   ├── notifications/page.tsx    # Notifications center
│   │   │   └── settings/page.tsx         # Profile Settings
│   │   └── admin/
│   │       ├── layout.tsx                # Admin sidebar & topbar shell
│   │       ├── page.tsx                  # Admin overview
│   │       ├── issues/page.tsx           # All Civic Issues table
│   │       ├── map/page.tsx              # Map Monitoring & Heatmap
│   │       ├── ai-detections/page.tsx    # AI Detection Results & Panel
│   │       ├── analytics/page.tsx        # Analytics & Recharts reports
│   │       ├── users/page.tsx            # User Management
│   │       ├── categories/page.tsx       # Category Management
│   │       └── settings/page.tsx         # System Settings
│   ├── components/
│   │   ├── ui/                           # Reusable shadcn-style primitives
│   │   ├── layout/                       # AppShell, Sidebar, Topbar, DemoBanner
│   │   ├── maps/                         # Leaflet interactive map & heatmap (client-only)
│   │   ├── charts/                       # Recharts wrappers
│   │   ├── ai/                           # AI Intelligence Panel & bbox preview
│   │   ├── issues/                       # Issue cards, status badges, severity pills
│   │   └── shared/                       # EmptyState, LoadingState, ErrorState, StatCard
│   ├── data/
│   │   └── mock-data.ts                  # Clearly labeled realistic Dhaka demo data
│   ├── lib/
│   │   └── utils.ts                      # Formatting, classnames, validators
│   └── types/
│       └── index.ts                      # Shared TypeScript interfaces
├── package.json
├── tsconfig.json
└── next.config.ts
```

### Backend (`backend/` — Planned, Python FastAPI)
```text
backend/
├── app/
│   ├── main.py                           # FastAPI app entrypoint, middleware, CORS
│   ├── core/
│   │   ├── config.py                     # Pydantic Settings from env
│   │   ├── security.py                   # Password hashing (Argon2), JWT signing
│   │   ├── dependencies.py               # DB session & RBAC dependencies
│   │   └── logging.py                    # Structured JSON logging
│   ├── db/
│   │   ├── base.py
│   │   ├── session.py
│   │   └── migrations/                   # Alembic migrations (incl. PostGIS)
│   ├── models/                           # SQLAlchemy ORM models
│   ├── schemas/                          # Pydantic request/response schemas
│   ├── api/v1/
│   │   ├── router.py
│   │   ├── auth.py
│   │   ├── users.py
│   │   ├── cities.py
│   │   ├── categories.py
│   │   ├── issues.py
│   │   ├── ai.py
│   │   ├── analytics.py
│   │   ├── notifications.py
│   │   └── assistant.py                  # Bangla AI Assistant endpoint
│   ├── services/
│   │   ├── issue_service.py
│   │   ├── duplicate_service.py
│   │   ├── geo_service.py
│   │   ├── storage_service.py
│   │   └── notification_service.py
│   └── ai/
│       ├── pipeline.py                   # OpenCV preprocessing + YOLO runner
│       ├── detector.py                   # Model loader & inference wrapper
│       ├── severity.py                   # Heuristic severity scoring
│       └── hashing.py                    # Perceptual hash for duplicates
├── tests/
├── requirements.txt
└── Dockerfile
```

---

## 4. Database Entity Relationship Design (PostgreSQL + PostGIS)

```mermaid
erDiagram
    CITIES ||--o{ WARDS : contains
    CITIES ||--o{ USERS : scopes
    CITIES ||--o{ ISSUES : locates
    WARDS ||--o{ ISSUES : assigns
    USERS ||--o{ ISSUES : reports
    USERS ||--o{ ISSUE_STATUS_LOGS : updates
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : triggers
    CATEGORIES ||--o{ ISSUES : classifies
    ISSUES ||--o{ ISSUE_MEDIA : attaches
    ISSUES ||--o{ AI_DETECTIONS : analyzed_by
    ISSUES ||--o{ ISSUE_STATUS_LOGS : tracks
    ISSUES ||--o{ DUPLICATE_LINKS : matches

    CITIES {
        uuid id PK
        string code UK "e.g., DAC"
        string name
        string country
        geometry boundary "MultiPolygon 4326"
        boolean is_active
    }
    WARDS {
        uuid id PK
        uuid city_id FK
        string zone_name "e.g., DNCC Zone 3"
        string ward_number
        geometry boundary "Polygon 4326"
    }
    USERS {
        uuid id PK
        uuid city_id FK
        string full_name
        string email UK
        string phone
        string password_hash
        string role "citizen|ward_officer|city_admin|super_admin"
        string status "active|suspended"
        timestamp created_at
    }
    CATEGORIES {
        uuid id PK
        string slug UK
        string name_en
        string name_bn
        string default_sla_hours
        boolean is_active
    }
    ISSUES {
        uuid id PK
        string tracking_code UK "CL-DAC-2026-0001"
        uuid city_id FK
        uuid ward_id FK
        uuid reporter_id FK
        uuid category_id FK
        string title
        text description
        string status "submitted|under_review|verified|in_progress|resolved|rejected|duplicate"
        string severity "low|medium|high|critical"
        geometry location "Point 4326 (GIST indexed)"
        string address_text
        timestamp created_at
        timestamp updated_at
    }
    ISSUE_MEDIA {
        uuid id PK
        uuid issue_id FK
        string storage_key
        string mime_type
        string phash "perceptual hash"
        int width
        int height
    }
    AI_DETECTIONS {
        uuid id PK
        uuid issue_id FK
        uuid media_id FK
        string model_version
        string predicted_label
        float confidence
        string suggested_severity
        jsonb bounding_boxes
        int inference_ms
        timestamp created_at
    }
    DUPLICATE_LINKS {
        uuid id PK
        uuid primary_issue_id FK
        uuid duplicate_issue_id FK
        float similarity_score
        float distance_meters
        string review_status "pending|confirmed|dismissed"
    }
    ISSUE_STATUS_LOGS {
        uuid id PK
        uuid issue_id FK
        uuid changed_by FK
        string from_status
        string to_status
        text note
        timestamp created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        uuid issue_id FK
        string type
        string title
        text body
        boolean is_read
        timestamp created_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string resource_type
        uuid resource_id
        jsonb metadata
        timestamp created_at
    }
```

Key indexes:
- `GIST` spatial index on `issues.location`, `wards.boundary`, and `cities.boundary`.
- Composite index on `issues(city_id, status, category_id, created_at DESC)`.
- Index on `issue_media(phash)` for fast duplicate candidate lookup.

---

## 5. API Endpoint Plan (REST `/api/v1` — Planned)

| Group | Method & Path | Auth / Role | Purpose |
| --- | --- | --- | --- |
| Auth | `POST /auth/register` | Public | Register citizen account |
| Auth | `POST /auth/login` | Public | Issue HttpOnly access/refresh cookies |
| Auth | `POST /auth/logout` | Authenticated | Revoke session / clear cookies |
| Auth | `POST /auth/forgot-password` | Public | Trigger password reset flow |
| Auth | `GET /auth/me` | Authenticated | Current user profile |
| Issues | `POST /issues` | Citizen+ | Create civic issue with media upload |
| Issues | `GET /issues` | Admin/Officer (or public sanitized) | Filter by city, ward, category, status, severity, bbox |
| Issues | `GET /issues/my` | Citizen+ | Citizen's own submitted issues |
| Issues | `GET /issues/{id}` | Owner or Admin/Officer | Full issue details + timeline + AI result |
| Issues | `PATCH /issues/{id}/status` | Ward Officer / Admin | Transition issue status with note |
| Issues | `POST /issues/{id}/duplicate-review` | Admin/Officer | Confirm or dismiss flagged duplicate |
| Map/Geo | `GET /geo/markers` | Public/Auth | Lightweight clustered markers in viewport bbox |
| Map/Geo | `GET /geo/heatmap` | Admin/Officer | Aggregated lat/lng/weight heatmap points |
| AI | `POST /ai/analyze` | Authenticated | Trigger/preview YOLO + OpenCV detection |
| AI | `GET /ai/detections` | Admin/Officer | Paginated AI detection results & confidence review |
| Analytics | `GET /analytics/summary` | Admin/Officer | KPI counts, resolution rate, avg time |
| Analytics | `GET /analytics/trends` | Admin/Officer | Time-series volume by category & ward |
| Users | `GET /users`, `PATCH /users/{id}` | City Admin / Super Admin | Manage roles and account status |
| Categories | `GET /categories`, `POST /categories`, `PATCH /categories/{id}` | Public GET / Admin write | Manage issue categories & SLA |
| Notifications | `GET /notifications`, `PATCH /notifications/{id}/read` | Authenticated | Citizen & admin notifications |
| Assistant | `POST /assistant/chat` | Authenticated | Planned Bangla AI Assistant |

---

## 6. User Roles & Permissions (RBAC)

| Capability | Citizen | Ward Officer | City Admin | Super Admin |
| --- | :---: | :---: | :---: | :---: |
| Submit civic issue | Yes | Yes | Yes | Yes |
| View own reports & status | Yes | Yes | Yes | Yes |
| View public map markers | Yes | Yes | Yes | Yes |
| View all issues in assigned ward | — | Yes | Yes | Yes |
| View all issues city-wide | — | — | Yes | Yes |
| Update issue status / resolve | — | Assigned Ward | City-wide | Global |
| Review AI detection flags | — | Assigned Ward | City-wide | Global |
| Manage categories & SLAs | — | — | City-wide | Global |
| Manage users & roles | — | — | Citizens/Officers | All Roles |
| Configure multi-city settings | — | — | — | Yes |

---

## 7. AI Model Integration Strategy (Planned)

1. **Image Validation & Preprocessing (OpenCV)**
   - Reject non-image files, enforce max size (10 MB), strip EXIF metadata except extracted GPS coordinates (with user consent).
   - Resize & normalize frames for YOLO input while preserving original aspect ratio for overlay rendering.
2. **Detection (YOLO)**
   - Initial model: fine-tuned YOLOv8/YOLOv11 weights trained on publicly licensed or locally collected urban infrastructure imagery covering the 5 target classes (`pothole`, `garbage`, `waterlogging`, `streetlight`, `traffic`).
   - Output: bounding boxes `[x1, y1, x2, y2]`, predicted class, confidence score `[0.0–1.0]`, and model version tag.
3. **Severity Estimation**
   - Combines detected bounding box area ratio, class base risk weight, and optional citizen-selected urgency.
   - Human-in-the-loop: Detections below confidence threshold (e.g., `0.65`) are automatically routed to `under_review` in the Admin AI Queue.
4. **Duplicate Issue Detection**
   - Spatial query via PostGIS `ST_DWithin(location, new_point, radius_meters)` (e.g., 50m–100m).
   - Same category filter + perceptual hash (`phash`) Hamming distance + optional text similarity.
   - Never silently drops citizen reports — links as a candidate duplicate for officer review.
5. **Honesty Note**: No real YOLO weights, datasets, or live inference API are connected yet. The frontend UI displays clearly labeled mock detection previews.

---

## 8. Security Architecture

- **Authentication**: Argon2id password hashing; short-lived JWT access tokens + rotating refresh tokens stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- **Authorization**: Server-side RBAC dependency checks on every mutating and scoped read endpoint.
- **Input & Upload Security**: Strict Pydantic validation, MIME sniffing (not extension-only), image re-encoding to strip payloads, parameterized SQLAlchemy queries.
- **API Hardening**: Rate limiting (IP + user) on auth and report creation, strict CORS allowlist (Vercel domain only), security headers (CSP, HSTS, X-Content-Type-Options).
- **Privacy**: Mask citizen contact details on public map endpoints; full audit log of admin status changes and role updates.

---

## 9. Development Roadmap

1. **Phase 1 — Architecture & Frontend UI** *(Current)*
   - Approved blueprint, Next.js TypeScript design system, Landing page, Auth pages, Citizen Dashboard, Admin Dashboard, AI Intelligence Panel (mock data).
2. **Phase 2 — Core Backend & Database**
   - FastAPI scaffolding, Alembic + PostGIS migrations, real JWT Auth + RBAC, Cities/Wards/Categories CRUD, Issue CRUD + status workflow.
3. **Phase 3 — Geospatial & Live Maps**
   - PostGIS spatial queries, viewport marker clustering, dynamic heatmap aggregation, ward assignment automation.
4. **Phase 4 — AI Pipeline & Deduplication**
   - OpenCV preprocessing, YOLO model training/evaluation on curated dataset, async worker queue, perceptual hash duplicate detection.
5. **Phase 5 — Bangla AI Assistant & Production Launch**
   - Bangla/English guided reporting & analytics Q&A, monitoring/alerting, load testing, Vercel + Render production rollout.

---

## 10. Testing Strategy

- **Frontend**: TypeScript strict checks, ESLint, Next.js production build verification, component/unit tests (Vitest + React Testing Library), E2E flows (Playwright) for reporting and admin status updates.
- **Backend**: pytest unit tests for services & RBAC, PostGIS spatial integration tests, API contract tests via FastAPI `TestClient`.
- **AI Evaluation**: Track precision, recall, and mAP@0.5 per class on a held-out Dhaka validation set before promoting model versions; maintain human-in-the-loop fallback.

---

## 11. Deployment Architecture

- **Frontend**: Deployed on **Vercel** (automatic preview deployments, edge caching, strict CSP headers).
- **Backend API**: Deployed on **Render** (Dockerized FastAPI web service, health check `/healthz`, env-injected secrets).
- **Database**: Managed **PostgreSQL with PostGIS** extension enabled.
- **Object Storage**: S3-compatible bucket (e.g., Cloudflare R2 / AWS S3) with signed URLs for issue media.
- **AI Worker**: Separate background worker service (GPU-optional CPU ONNX runtime initially, scaling to dedicated inference container when traffic grows).

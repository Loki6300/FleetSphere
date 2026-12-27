# FleetSphere – Smart Fleet Management System

FleetSphere is a full-stack fleet and logistics management platform built with **React + Vite**, **FastAPI**, **SQLAlchemy**, **Alembic**, and **MySQL**.

## Key Features & Modules

- **Dashboard:** Fleet KPI summary cards, trip status statistics, fuel expense trends, and recent trips.
- **Vehicles Management:** Vehicle directory with status tracking (`Available`, `On Trip`, `In Maintenance`), search, filters, and CRUD modals.
- **Drivers Management:** Driver roster with license expiry warnings, vehicle assignment, and CRUD modals.
- **Trips Management:** Trip scheduling and dispatch log with vehicle/driver overlap validation and cancellation support.
- **Live Tracking:** Interactive Leaflet + OpenStreetMap view of stored vehicle coordinates, route details, and tracking log history.
- **Maintenance Management:** Service scheduling, overdue/upcoming highlights, and maintenance cost tracking.
- **Fuel Management:** Fuel fill-up records, automatic cost calculation, and fuel consumption charts.
- **Reports & Analytics:** Interactive Recharts analytics for trips, vehicle performance, fuel, and maintenance, plus CSV export.
- **Authentication & RBAC:** JWT authentication with role-based access control (`admin`, `dispatcher`, `viewer`).

## Tech Stack

- **Frontend:** React 19, Vite, Axios, Recharts, Leaflet
- **Backend:** Python 3.10+, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic Settings
- **Database:** MySQL 8
- **Auth:** OAuth2 Password Flow (JWT via `python-jose`) + `bcrypt` password hashing

## Local Setup

### 1. Database
Create a MySQL database named `fleetsphere_db`.

### 2. Backend Setup
```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Copy `backend/.env.example` to `backend/.env` and configure your local `DATABASE_URL`, `SECRET_KEY`, and `BACKEND_CORS_ORIGINS`.

Run database migrations:
```bash
alembic upgrade head
```

Optional — seed development sample data (requires `SEED_*_PASSWORD` variables in `backend/.env`):
```bash
python -m app.utils.seed_dev_data
```

Start the FastAPI server:
```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup
From the project root:
```bash
npm install
```

Copy `.env.example` to `.env` and verify `VITE_API_BASE_URL` (defaults to `http://localhost:8000/api`).

Start the Vite development server:
```bash
npm run dev
```

Build and lint:
```bash
npm run build
npm run lint
```

## Project Structure

```text
FleetSphere/
├── src/                    # React + Vite frontend (components, services, data, utils)
├── public/                 # Static assets
├── backend/
│   ├── app/
│   │   ├── core/           # Config, SQLAlchemy engine, JWT security, RBAC dependencies
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── routers/        # FastAPI route modules
│   │   ├── services/       # Shared backend service helpers
│   │   ├── utils/          # Utilities & dev-only seed script
│   │   └── main.py         # FastAPI app entrypoint & CORS configuration
│   ├── alembic/            # Database migration environment & versions
│   ├── alembic.ini
│   ├── requirements.txt
│   └── .env.example
├── .env.example
├── package.json
└── vite.config.js
```

## Security Guidance

- Keep all real database credentials, `SECRET_KEY`, and environment-specific secrets in local `.env` / `backend/.env` files (never commit them; `.gitignore` excludes `.env`, `backend/.env`, `backend/venv/`, `node_modules/`, and `dist/`).
- Only placeholder templates should exist in `.env.example` and `backend/.env.example`.
- In production (`APP_ENV=production`), `/docs`, `/redoc`, and `/openapi.json` are disabled automatically, `VITE_API_BASE_URL` is required at build time, and database TLS (`DB_SSL_ENABLED=True`) enforces `CERT_REQUIRED` and hostname verification.

## Production Deployment Overview

FleetSphere is structured for separated frontend, backend, and managed MySQL hosting (deployment itself is configured per environment):

- **Frontend (Vercel):** Deploy from repository root using `npm run build` (output `dist/`) with `VITE_API_BASE_URL` set to the HTTPS backend `/api` URL.
- **Backend (Render):** Deploy from `backend/` using `pip install -r requirements.txt` and `uvicorn app.main:app --host 0.0.0.0 --port $PORT` with health check `/health`, `APP_ENV=production`, `DEBUG=False`, `SECRET_KEY`, `DATABASE_URL`, and `BACKEND_CORS_ORIGINS`.
- **Database (MySQL / Proposed TiDB Cloud Starter):** Run `alembic upgrade head` against the target database and enable `DB_SSL_ENABLED=True` (with optional `DB_SSL_CA` if a custom CA bundle is required).

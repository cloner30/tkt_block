# Ticket Block Management System

A full-stack application for managing flight seat blocks, travel agents, and seat allocations.

## Tech Stack

- **Backend:** FastAPI + MongoDB (Beanie ODM)
- **Frontend:** React + Vite + TypeScript + Tailwind CSS
- **Auth:** JWT-based login with Admin and Staff roles

## Prerequisites

- Docker & Docker Compose
- Python 3.12 (recommended — Python 3.14 is not yet supported by all dependencies)
- Node.js 18+

## Quick Start

### 1. Start MongoDB

```bash
docker compose up -d
```

### 2. Backend

```bash
cd backend
cp .env.example .env
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs available at http://localhost:8000/docs

Default login: `admin` / `admin123` (Admin role). You will be prompted to change the default password on first login.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App available at http://localhost:5173

## Features

- **Dashboard** — Overview of blocks, seats allocated/available, city and status filters
- **Flight Blocks** — Create, edit, close, and manage flight seat blocks
- **Agent Master** — CRUD for travel agents with soft delete
- **Airline Master** — CRUD for airlines with soft delete
- **Allocations** — Assign block seats to agents with validation
- **Block Details** — Deep dive into a single block's allocations
- **User Management** (Admin only) — Create and manage staff login accounts
- **Audit Trail** (Admin only) — View who changed what across blocks, agents, allocations, requests, and users
- **Password Change** — All users can change their own password; default admin must change on first login
- **Auto-Expiry** — Blocks and allocations expire automatically based on travel/hold dates

## User Roles

| Role | Access |
|------|--------|
| **Admin** | Full access including user management and audit log viewing |
| **Staff** | Can manage blocks, agents, allocations, and requests; cannot access user management or audit logs |

Admins create staff accounts from the **Users** page. Staff log in with their own username and password.

## API Endpoints

| Module | Base Path | Access |
|--------|-----------|--------|
| Auth | `/api/auth` | Public login; authenticated `/me`, `/change-password` |
| Users | `/api/users` | Admin only |
| Audit | `/api/audit` | Admin only |
| Blocks | `/api/blocks` | Admin + Staff |
| Agents | `/api/agents` | Admin + Staff |
| Airlines | `/api/airlines` | Admin + Staff |
| Allocations | `/api/allocations` | Admin + Staff |
| Requests | `/api/requests` | Admin + Staff |
| Dashboard | `/api/dashboard` | Admin + Staff |

All endpoints except `/api/auth/login` require a Bearer token.

## Audit Trail

Business actions are automatically logged:

- **Blocks** — create, update, close
- **Agents** — create, update, deactivate
- **Airlines** — create, update, deactivate
- **Allocations** — create, update, delete
- **Requests** — create, update, fulfill, cancel
- **Users** — create, update, deactivate

Each log records the user, action type, entity, summary, and field-level changes where applicable.

## Security

- Set `ENVIRONMENT=production` and a strong `JWT_SECRET` (32+ characters) before deploying
- Login is rate-limited to 5 attempts per minute per IP
- Default admin password must be changed on first login
- `/health` verifies database connectivity

## Environment Variables

See `backend/.env.example` for configuration options.

| Variable | Description |
|----------|-------------|
| `ENVIRONMENT` | `development` or `production` |
| `MONGODB_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret key for JWT signing |
| `JWT_EXPIRE_HOURS` | Token lifetime in hours |
| `ADMIN_USERNAME` | Initial admin username |
| `ADMIN_PASSWORD` | Initial admin password |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |

## Docker (Full Stack)

Run MongoDB, backend, and frontend together:

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:8080 |
| Backend API | http://localhost:8000 |
| API docs | http://localhost:8000/docs |

Optional environment overrides (create a `.env` file in the project root):

```bash
JWT_SECRET=your-secure-secret-min-32-chars
ADMIN_PASSWORD=your-admin-password
```

## Testing

### Backend (requires MongoDB on port 27017)

```bash
cd backend
source venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
pytest -v
```

Tests use an isolated database (`tkt_block_test` by default).

### Frontend

```bash
cd frontend
npm install
npm run test    # unit tests (Vitest)
npm run build   # type-check + production build
```

## CI Pipeline

GitHub Actions workflow (`.github/workflows/ci.yml`) runs on push/PR to `main` or `master`:

1. **Backend Tests** — pytest with MongoDB service container
2. **Frontend Build & Tests** — Vitest + production build
3. **Docker Build** — validates backend and frontend Docker images

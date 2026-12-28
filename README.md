# HireFlow AI — AI-Powered Recruitment & Applicant Tracking SaaS

HireFlow AI is a full-stack, multi-role Applicant Tracking System (ATS) and AI Recruitment Platform built as a TypeScript + Python monorepo.

## Key Features

- **Public Website & Job Board**: 15-section SaaS marketing landing page, searchable/filterable job board with `pgvector` semantic search toggle, detailed job view, and a no-login **Interactive AI Match Sandbox**.
- **Authentication & RBAC**: JWT access + HttpOnly refresh token rotation (hashed in PostgreSQL), 1-click portfolio demo login buttons, role-based access (`CANDIDATE`, `RECRUITER`, `ADMIN`), company-level data isolation, email verification, and password reset.
- **Candidate Portal**: Live dashboard with profile completion, multi-record profile editor (experience, education, skills), PDF resume upload with versioning & signed downloads, AI extraction review, **AI Career Coach** (tailored resume bullets & interview prep), application tracking timeline, direct recruiter messaging, `.ics` calendar export, saved jobs, and personalized recommendations.
- **Recruiter ATS**: Company management, job posting lifecycle (draft, publish, pause, close, duplicate), table & **drag-and-drop Kanban** applicant pipeline, private recruiter notes, direct candidate messaging, conflict-aware interview scheduling with **weekly calendar view & `.ics` export**, and Recharts recruitment analytics.
- **Real-Time Notifications & Async Queues**: Server-Sent Events (SSE) notification stream with live toast alerts, plus BullMQ + Redis background processing with automatic in-process fallback when Redis is unavailable.
- **Explainable AI Service (FastAPI)**: PDF text extraction, skill synonym normalization, job structuring, vector embeddings, and multi-factor explainable matching (40% required skills, 15% preferred skills, 20% experience, 20% semantic similarity, 5% education) with neutral missing-skill reporting and learning topic recommendations. Includes a deterministic local development fallback when `LLM_API_KEY` is not set.
- **Admin Dashboard**: Platform metrics, user suspension/activation, reported job moderation, AI failure monitoring, and audit logs.

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons, React Hook Form, Zod, TanStack Query, Recharts
- **Backend**: NestJS 10, TypeScript, Prisma ORM, PostgreSQL (`pgvector`), Redis / BullMQ, Swagger/OpenAPI
- **AI Service**: Python 3.11+, FastAPI, Pydantic v2, pypdf, httpx, pytest
- **Infrastructure**: Docker, Docker Compose, MinIO (S3-compatible local storage), AWS-ready architecture

## Folder Structure

```
hireflow-ai/
├── apps/
│   ├── web/                 # Next.js App Router frontend
│   ├── api/                 # NestJS REST API + Prisma
│   └── ai-service/          # Python FastAPI AI microservice
├── packages/
│   ├── shared-types/        # Shared TS enums and DTO contracts
│   ├── shared-config/       # Shared TS base config
│   └── ui/                  # Shared UI utilities
├── infrastructure/
│   ├── docker/              # Dockerfiles & pgvector init SQL
│   └── aws/                 # AWS deployment guide
├── docs/                    # Implementation plan, architecture, AI methodology
├── docker-compose.yml
└── .env.example
```

## Quick Start (Docker Compose)

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start all services (PostgreSQL + pgvector, Redis, MinIO, AI Service, NestJS API, Next.js Web):
   ```bash
   docker compose up --build -d
   ```
3. Run database migrations & seed development data:
   ```bash
   npm run prisma:migrate
   npm run prisma:seed
   ```
4. Open:
   - Frontend: `http://localhost:3000`
   - API Swagger Docs: `http://localhost:4000/api/docs`
   - AI Service Health: `http://localhost:8000/health`

## Local Development (Without Docker for App Processes)

1. Install Node.js dependencies:
   ```bash
   npm install
   npm run prisma:generate
   ```
2. Install Python dependencies:
   ```bash
   python -m pip install -r apps/ai-service/requirements.txt
   ```
3. Run services in separate terminals:
   ```bash
   npm run dev:api
   npm run dev:web
   uvicorn app.main:app --reload --port 8000 --app-dir apps/ai-service
   ```

## Running Tests & Builds

```bash
# Build all TypeScript packages & apps
npm run build

# Run NestJS unit tests
npm test --workspace=@hireflow/api

# Run FastAPI AI service tests
cd apps/ai-service && python -m pytest -v
```

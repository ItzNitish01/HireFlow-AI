<div align="center">

# HireFlow AI

**AI-Powered Recruitment & Multi-Role Applicant Tracking SaaS**

*Connect exceptional candidates with the right roles through explainable AI matching, `pgvector` semantic search, real-time notifications, and end-to-end hiring pipelines.*

[![CI Pipeline](https://github.com/ItzNitish01/HireFlow-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/ItzNitish01/HireFlow-AI/actions/workflows/ci.yml)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![NestJS 10](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.11+-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Live Preview](#-visual-walkthrough) · [Features](#-features-by-portal) · [Architecture](#-system-architecture) · [Demo Accounts](#-demo-accounts) · [Quick Start](#-quick-start) · [Author](#-author)

</div>

---

## Executive Summary

**HireFlow AI** is a production-styled, full-stack **Applicant Tracking System (ATS)** and **AI Recruitment Platform** built as a polyglot monorepo (**Next.js 15 + NestJS 10 + Python FastAPI + PostgreSQL/`pgvector`**).

It was engineered to demonstrate end-to-end SaaS craftsmanship across frontend UX, secure multi-tenant backend design, microservice orchestration, explainable AI scoring, real-time event streaming, and automated CI testing.

### Why This Project Stands Out

- **Zero-Friction Evaluation**: Includes **1-click demo role login** (`Candidate`, `Recruiter`, `Admin`) on `/login` and a **no-login AI Resume-to-Job Match Sandbox** on every job detail page.
- **Explainable AI (Never a Black Box)**: Transparent 5-factor weighted scoring with neutral missing-skill reporting and actionable learning topic recommendations—plus a deterministic `local-fallback` engine when no external `LLM_API_KEY` is configured.
- **True `pgvector` Semantic Search**: Job embeddings (384-dim) are persisted in PostgreSQL and queried via cosine similarity (`<=>`), gracefully falling back to keyword search when embeddings are unavailable.
- **Production-Grade Security**: JWT access tokens + rotated, PostgreSQL-hashed `HttpOnly` refresh cookies (never stored in `localStorage`), RBAC with company-level tenant isolation, `X-AI-Service-Secret` internal microservice auth, Helmet headers, rate limiting, and strict DTO validation.
- **Real-Time & Resilient Async Architecture**: Live **Server-Sent Events (SSE)** notification stream with toast alerts, and a **BullMQ + Redis** background job queue with automatic in-process fallback when Redis is offline.
- **Quality & Verification**: Strict TypeScript typechecking across all 4 workspaces, full NestJS + Next.js production builds, Jest unit tests, FastAPI `pytest` suite, Playwright E2E smoke specs, and GitHub Actions CI.

---

## Visual Walkthrough

<p align="center">
  <img src="docs/screenshots/walkthrough.gif" alt="HireFlow AI walkthrough showing Landing Page, AI Match Sandbox, Candidate Dashboard, Recruiter Kanban Pipeline, and Admin Dashboard" width="900" />
</p>

| Landing Page | Interactive AI Match Sandbox (No Login) |
| :---: | :---: |
| ![HireFlow AI Landing Page](docs/screenshots/landing.png) | ![Interactive AI Match Sandbox with Recharts 5-factor breakdown](docs/screenshots/ai-sandbox.png) |

| Candidate Dashboard | Recruiter Drag-and-Drop Kanban Pipeline |
| :---: | :---: |
| ![Candidate Dashboard with profile completion and AI job recommendations](docs/screenshots/candidate-dashboard.png) | ![Recruiter Applicant Tracking Kanban Pipeline](docs/screenshots/recruiter-kanban.png) |

| Admin Platform Overview |
| :---: |
| ![Admin Platform Administration Dashboard](docs/screenshots/admin-dashboard.png) |

---

## Contents

- [Visual Walkthrough](#-visual-walkthrough)
- [System Architecture](#-system-architecture)
- [Features by Portal](#-features-by-portal)
- [Explainable AI Matching Formula](#-explainable-ai-matching-formula)
- [Demo Accounts](#-demo-accounts)
- [Technology Stack](#-technology-stack)
- [Repository Structure](#-repository-structure)
- [Quick Start](#-quick-start)
- [Testing & CI](#-testing--ci)
- [Engineering Decisions](#-engineering-decisions)
- [Author](#-author)

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser / Next.js 15 App<br/>(apps/web)"]
    API["NestJS 10 REST API + SSE<br/>(apps/api · /api/v1)"]
    AI["FastAPI AI Microservice<br/>(apps/ai-service · Internal Auth)"]
    PG[("PostgreSQL 16<br/>+ pgvector")]
    Redis[("Redis / BullMQ<br/>(Optional Fallback)")]
    S3[("MinIO / S3<br/>(or Local Disk)")]
    LLM["OpenAI / LLM Provider<br/>(or local-fallback)"]

    Browser -- "HTTPS + HttpOnly Cookies<br/>+ SSE /notifications/stream" --> API
    API -- "Prisma ORM + Vector <=>" --> PG
    API -- "Async Jobs" --> Redis
    API -- "Signed PDF Uploads" --> S3
    API -- "X-AI-Service-Secret" --> AI
    AI -- "Embeddings & Extraction" --> LLM
```

- **Strict Network Boundary**: The browser never talks directly to `apps/ai-service`; all AI calls are proxied through `apps/api` with shared-secret authentication, timeouts, and retries.
- **Shared Contracts**: Common TypeScript enums, DTOs, configs, and UI utilities live in `packages/shared-types`, `packages/shared-config`, and `packages/ui`.

---

## Features by Portal

| Area | Highlights |
| :--- | :--- |
| **Public Site & Job Board** | SaaS landing page, filterable job board, **`pgvector` AI Semantic Search** toggle with similarity badges, rich job detail view, and **no-login Interactive AI Match Sandbox** with sample resume loader & Recharts breakdown chart. |
| **Candidate Portal** | Profile completion tracking, multi-record editor (skills, experience, education), PDF resume upload with versioning & signed downloads, AI extraction review, **AI Career Coach** (tailored resume bullets & 5 interview prep questions), application timeline, direct recruiter messaging, `.ics` calendar export, and saved jobs. |
| **Recruiter ATS** | Company profile management, job lifecycle (`DRAFT`, `PUBLISHED`, `PAUSED`, `CLOSED`, duplicate), table & **drag-and-drop Kanban pipeline** with optimistic TanStack Query updates, private internal notes, direct candidate messaging, conflict-aware interview scheduling with **7-day calendar view & `.ics` export**, and Recharts hiring analytics. |
| **Admin Dashboard** | Platform-wide metrics, user activation/suspension controls, reported job moderation, AI failure visibility, and audit logs. |
| **Real-Time UX** | Server-Sent Events (`/api/v1/notifications/stream`) powering live notification bell badge updates and floating toast alerts across portals. |

---

## Explainable AI Matching Formula

Rather than outputting opaque scores, `apps/ai-service` decomposes every candidate–job fit into 5 weighted dimensions:

| Factor | Weight | Behavior |
| :--- | :---: | :--- |
| **Required Skills** | **40%** | Normalized skill overlap (handles synonyms like `JS` → `JavaScript`, `TS` → `TypeScript`). |
| **Experience** | **20%** | Compares evidenced years against role minimum; missing info scores neutrally (`0.5`) rather than punishing candidates. |
| **Semantic Similarity** | **20%** | Cosine similarity between candidate and job vector embeddings (384-dim). |
| **Preferred Skills** | **15%** | Bonus alignment on nice-to-have skills. |
| **Education** | **5%** | Degree/requirement alignment. |

Every match returns `matched_skills`, `missing_required_skills`, `strengths`, `improvement_areas`, neutral phrasing, and targeted **learning topic recommendations**.

---

## Demo Accounts

Use the **1-click demo buttons** on `http://localhost:3000/login`, or sign in manually with the seeded development accounts (`NODE_ENV !== 'production'`):

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Candidate** | `alex.rivera@example.com` | `HireFlow@2026!` | `/candidate/dashboard` |
| **Recruiter** | `recruiter@novatech.io` | `HireFlow@2026!` | `/recruiter/dashboard` |
| **Admin** | `admin@hireflow.ai` | `HireFlow@2026!` | `/admin/dashboard` |

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts, Lucide Icons |
| **Backend** | NestJS 10, TypeScript, Prisma ORM, Passport JWT, Helmet, `@nestjs/throttler`, Swagger/OpenAPI, BullMQ, RxJS (SSE) |
| **AI Service** | Python 3.11+, FastAPI, Pydantic v2, `pypdf`, `httpx`, NumPy |
| **Data & Infra** | PostgreSQL 16 (`pgvector` / Neon-ready), Redis 7, MinIO (S3-compatible) / Local Storage, Docker & Docker Compose, AWS-ready guide |
| **Testing & CI** | GitHub Actions, Jest, `pytest`, Playwright E2E smoke suite |

---

## Repository Structure

```text
HireFlow-AI/
├── .github/workflows/ci.yml      # GitHub Actions: typecheck, build, Jest, pytest
├── apps/
│   ├── web/                      # Next.js 15 frontend + Playwright E2E specs
│   │   ├── app/                  # Public, candidate, recruiter & admin routes
│   │   ├── components/           # Reusable shell, UI primitives & messaging panel
│   │   └── e2e/smoke.spec.ts     # Playwright smoke test suite
│   ├── api/                      # NestJS 10 REST/SSE API + Prisma ORM
│   │   ├── prisma/               # schema.prisma (pgvector), migrations & seed.ts
│   │   └── src/                  # auth, jobs, applications, resumes, interviews,
│   │                             # notifications (SSE), queues (BullMQ), admin, ai
│   └── ai-service/               # Python FastAPI explainable AI microservice
│       ├── app/                  # parsers, skill normalizer, embeddings, matcher
│       └── tests/                # pytest test suite
├── packages/
│   ├── shared-types/             # Shared TypeScript enums & DTO contracts
│   ├── shared-config/            # Shared tsconfig base
│   └── ui/                       # Shared UI class/utility helpers
├── infrastructure/
│   ├── docker/                   # Dockerfiles & pgvector init SQL
│   └── aws/DEPLOYMENT.md         # Production AWS deployment blueprint
├── docs/                         # Architecture & implementation documentation
├── docker-compose.yml            # Full local stack orchestration
└── .env.example                  # Environment variable template
```

---

## Quick Start

### Option A — Full Stack with Docker Compose

```bash
cp .env.example .env
docker compose up --build -d
npm run prisma:migrate
npm run prisma:seed
```

### Option B — Local Development (works with Neon PostgreSQL, no Docker required)

1. **Install dependencies & generate Prisma client**
   ```bash
   npm install
   npm run prisma:generate
   python -m pip install -r apps/ai-service/requirements.txt
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env`, set your `DATABASE_URL` (local Postgres or [Neon](https://neon.tech) with `pgvector`), and copy it into `apps/api/.env` so NestJS and Prisma CLI load it inside the workspace:
   ```powershell
   Copy-Item .env.example .env
   # Edit .env with your DATABASE_URL, then:
   Copy-Item .env apps/api/.env
   ```
3. **Sync schema & seed demo data**
   ```bash
   npx prisma db push --schema=apps/api/prisma/schema.prisma
   npm run prisma:seed
   ```
4. **Run the 3 services in separate terminals**
   ```bash
   npm run dev:api
   npm run dev:web
   python -m uvicorn app.main:app --reload --port 8000 --app-dir apps/ai-service
   ```
   *(Using `python -m uvicorn` also avoids Windows Application Control policies that can block `uvicorn.exe`.)*

### Option C — Deploy to Production (Vercel + Render + Neon)

This repository includes a ready-to-use **[`render.yaml`](render.yaml)** Blueprint (fixing `Dockerfile.api` entrypoint and supporting cross-origin `HttpOnly` cookies via `COOKIE_SAME_SITE=none`):

1. **Backend & AI Service (Render)**: Create a new **Blueprint** pointing to this repo — it provisions `hireflow-ai-service` and `hireflow-api` with auto-generated secrets. Set `DATABASE_URL` (Neon), `CORS_ORIGIN` (your Vercel URL), and `AI_SERVICE_URL` (your Render AI service HTTPS URL).
2. **Frontend (Vercel)**: Import this repo, set **Root Directory** to `apps/web`, and set `NEXT_PUBLIC_API_URL=https://<your-render-api>.onrender.com/api/v1`.

### Service URLs

| Service | URL |
| :--- | :--- |
| **Web Application** | `http://localhost:3000` |
| **Swagger API Docs** | `http://localhost:4000/api/docs` |
| **AI Service Health** | `http://localhost:8000/health` |

---

## Testing & CI

Every push and pull request runs [.github/workflows/ci.yml](.github/workflows/ci.yml):

```bash
# Typecheck all TypeScript workspaces
npm run typecheck

# Build shared packages, NestJS API, and Next.js production bundle
npm run build

# Run NestJS API unit tests
npm test --workspace=@hireflow/api

# Run FastAPI AI service tests
cd apps/ai-service && python -m pytest -v
```

Playwright smoke specs live in [`apps/web/e2e/smoke.spec.ts`](apps/web/e2e/smoke.spec.ts) (install `@playwright/test` to run them against a live server).

---

## Engineering Decisions

- **Graceful Degradation Over Fragile Setup**: The platform runs out-of-the-box without requiring paid LLM keys (`provider: "local-fallback"`), without requiring Redis (`QueueService` falls back inline if Redis ping fails), and without requiring S3/MinIO (`STORAGE_DRIVER=local` fallback).
- **Security by Default**: Sensitive tokens are stored strictly in `HttpOnly` cookies and hashed refresh token records; internal AI endpoints reject unauthenticated traffic via `X-AI-Service-Secret`; recruiter notes are strictly scoped and never exposed to candidates.
- **Seed Safety**: `apps/api/prisma/seed.ts` explicitly throws if executed with `NODE_ENV=production`.
- **Architecture Docs**: See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), and [infrastructure/aws/DEPLOYMENT.md](infrastructure/aws/DEPLOYMENT.md) for deeper technical notes.

---

## Author

Designed, architected, and built by **ItzNitish01**.

- **GitHub**: [@ItzNitish01](https://github.com/ItzNitish01)
- **Repository**: [github.com/ItzNitish01/HireFlow-AI](https://github.com/ItzNitish01/HireFlow-AI)
- **Email**: [nkr20401@gmail.com](mailto:nkr20401@gmail.com)

*If you're a recruiter, hiring manager, or fellow engineer exploring this project—thank you for taking a look! Feel free to reach out via email or open an issue for feedback, collaboration, or engineering opportunities.*

<div align="center">

If you found this project useful or interesting, consider leaving a ⭐ on the repository.

</div>

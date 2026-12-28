# HireFlow AI — System Architecture

## 1. High-Level Overview

HireFlow AI is a multi-role SaaS Applicant Tracking System (ATS) and AI Recruitment Platform structured as a monorepo with three independently maintainable services and shared TypeScript packages:

```
┌──────────────────────┐       HTTPS / REST (Cookies)       ┌──────────────────────────┐
│   apps/web           │ ─────────────────────────────────▶ │   apps/api               │
│   Next.js App Router │                                    │   NestJS + Prisma + BullMQ│
│   React + Tailwind   │ ◀───────────────────────────────── │   /api/v1/*              │
└──────────────────────┘                                    └────────────┬─────────────┘
                                                                         │
                 ┌───────────────────────┬───────────────────────────────┤
                 ▼                       ▼                               ▼
     ┌───────────────────────┐ ┌──────────────────┐        ┌──────────────────────────┐
     │ PostgreSQL + pgvector │ │ Redis (BullMQ)   │        │ apps/ai-service          │
     │ Relational + Vectors  │ │ Queues & Cache   │        │ Python FastAPI + Pydantic│
     └───────────────────────┘ └──────────────────┘        │ Internal Secret Auth     │
                                                           └─────────────┬────────────┘
                                                                         │
                                                           ┌─────────────▼────────────┐
                                                           │ LLM / Embedding Provider │
                                                           │ (+ Local Dev Fallback)   │
                                                           └──────────────────────────┘
```

## 2. Service Responsibilities

### 2.1 `apps/web` (Frontend — Next.js App Router)
- **Public Marketing Site**: Landing page, public job board, pricing, and documentation/FAQ.
- **Role-Based Portals**:
  - `/candidate/*`: Dashboard, profile builder, resume manager, job discovery, saved jobs, application tracker.
  - `/recruiter/*`: Dashboard, company management, job postings, ATS pipeline (table/Kanban), candidate review, interview calendar, Recharts analytics.
  - `/admin/*`: Platform metrics, user/company moderation, audit logs, AI job monitoring.
- **Security**: Never stores JWTs in `localStorage`. Relies on `HttpOnly`, `SameSite=Lax` cookies managed by `apps/api`. Never communicates directly with `apps/ai-service`.

### 2.2 `apps/api` (Backend — NestJS)
- **Modular REST API (`/api/v1`)**: `auth`, `users`, `candidates`, `recruiters`, `companies`, `jobs`, `applications`, `resumes`, `interviews`, `notifications`, `analytics`, `ai`, `audit`, `admin`.
- **Security & Isolation**:
  - Argon2/bcrypt password hashing, short-lived JWT access tokens, hashed refresh tokens with rotation & revocation.
  - RBAC (`CANDIDATE`, `RECRUITER`, `ADMIN`) and company-level resource scoping to prevent IDOR.
  - Helmet headers, CORS, rate limiting (`@nestjs/throttler`), Zod/class-validator DTO validation.
- **Async Processing (BullMQ + Redis)**:
  - Offloads PDF resume parsing, embedding generation, and batch candidate-job matching to background workers.
- **Object Storage**:
  - S3-compatible storage (MinIO in local Docker, AWS S3 in production) with short-lived signed URLs and a local filesystem adapter fallback for development without S3.

### 2.3 `apps/ai-service` (AI Engine — Python FastAPI)
- **Internal Service**: Authenticated via `X-AI-Service-Secret` shared secret; never exposed publicly to browsers.
- **Capabilities**:
  - PDF text extraction and prompt-injection-safe structured JSON parsing via Pydantic.
  - Standardized skill extraction and synonym normalization (`JS` -> `JavaScript`, `TS` -> `TypeScript`, etc.).
  - Job description structuring and vector embedding generation.
  - Explainable multi-factor matching engine (Required Skills 40%, Preferred Skills 15%, Experience 20%, Semantic Similarity 20%, Education 5%) with neutral missing-skill reporting and learning topic recommendations.
  - Deterministic local development fallback when `LLM_API_KEY` is absent, explicitly flagged as `provider: "local-fallback"`.

## 3. Monorepo Directory Layout

```
hireflow-ai/
├── apps/
│   ├── web/                 # Next.js App Router frontend
│   ├── api/                 # NestJS backend + Prisma
│   └── ai-service/          # FastAPI AI microservice
├── packages/
│   ├── shared-types/        # Shared TS types, enums, DTO contracts
│   ├── shared-config/       # Shared TS/lint configs & constants
│   └── ui/                  # Shared UI components
├── infrastructure/
│   ├── docker/              # Service Dockerfiles & init scripts
│   └── aws/                 # AWS ECS/RDS/S3 deployment architecture docs
├── docs/                    # Architecture, API, DB, AI methodology docs
├── docker-compose.yml       # Local full-stack orchestration
├── .env.example             # Environment variable template
└── README.md
```

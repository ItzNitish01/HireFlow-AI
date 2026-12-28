# HireFlow AI — Implementation Plan

## 1. Architectural Decisions & Stack

- **Monorepo Management**: npm workspaces (`apps/*`, `packages/*`) for zero-friction compatibility with Node.js v22 and npm 11, plus a standalone Python 3.11+ `apps/ai-service` managed via `requirements.txt` / `pyproject.toml`.
- **Frontend (`apps/web`)**: Next.js (App Router, TypeScript strict mode), Tailwind CSS, shadcn/ui-style accessible primitives (`packages/ui` + app components), Lucide React, React Hook Form + Zod, TanStack Query, Recharts.
- **Backend (`apps/api`)**: NestJS (TypeScript strict mode), REST API (`/api/v1`), JWT access + HttpOnly refresh token rotation, Argon2/bcrypt password hashing, RBAC (`CANDIDATE`, `RECRUITER`, `ADMIN`), Swagger/OpenAPI, Prisma ORM + PostgreSQL (`pgvector`), BullMQ + Redis, S3-compatible storage with local disk fallback.
- **AI Service (`apps/ai-service`)**: Python 3.11+, FastAPI, Pydantic v2, `pypdf` / `pdfplumber` for PDF extraction, configurable LLM/Embedding provider abstraction with deterministic local development fallback when `LLM_API_KEY` is not set, authenticated via `X-AI-Service-Secret` header.
- **Shared Packages**:
  - `packages/shared-types`: Shared TypeScript enums, DTO interfaces, API response envelopes, and Zod schemas.
  - `packages/shared-config`: Shared ESLint/TypeScript base configs and constants.
  - `packages/ui`: Reusable accessible UI primitives (Button, Input, Card, Badge, Dialog, Table, Tabs, Skeleton, etc.).

## 2. Phased Execution Plan

### Phase 1 — Project Foundation (Current)
- Initialize git repository and root npm workspaces `package.json`, `.gitignore`, `.env.example`.
- Create `docs/IMPLEMENTATION_PLAN.md` and `docs/ARCHITECTURE.md`.
- Scaffold `packages/shared-types`, `packages/shared-config`, `packages/ui`.
- Scaffold `apps/web` (Next.js App Router + Tailwind + health/landing shell).
- Scaffold `apps/api` (NestJS + Prisma setup + `/api/v1/health` + Swagger).
- Scaffold `apps/ai-service` (FastAPI + Pydantic + `/health` + `/internal/v1/...` router).
- Create `docker-compose.yml` (PostgreSQL with pgvector, Redis, MinIO S3-compatible storage, `api`, `ai-service`, `web`) and Dockerfiles.
- Install dependencies and verify TypeScript compilation, NestJS build, Next.js build, and FastAPI startup/tests.

### Phase 2 — Database & Authentication
- Full Prisma schema (28 models: User, CandidateProfile, RecruiterProfile, Company, CompanyMember, Job, Skill, CandidateSkill, JobSkill, Education, WorkExperience, Project, Certification, Resume, ResumeVersion, ResumeExtraction, Application, ApplicationStatusHistory, SavedJob, Interview, Interviewer, RecruiterNote, MatchResult, Notification, AuditLog, RefreshToken, PasswordResetToken, EmailVerificationToken) + `pgvector` support.
- Migrations and comprehensive `prisma/seed.ts` (development-only realistic data).
- Auth module: register (candidate/recruiter), login, logout, HttpOnly cookie refresh token rotation, email verification, forgot/reset password, RBAC guards, company-scoping guards.

### Phase 3 — Frontend Foundation & Public Website
- Brand identity (HireFlow AI logo, indigo/slate/navy SaaS palette, typography).
- Public marketing landing page (15 sections: Nav, Hero, AI description, CTAs, Features, How it works, AI matching demo, Recruiter workflow demo, Analytics preview, Candidate benefits, Recruiter benefits, Testimonials, Pricing, FAQ, Footer).
- Auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`).
- Role-based app shells with responsive sidebars (`CANDIDATE`, `RECRUITER`, `ADMIN`).

### Phase 4 — Candidate Module
- Candidate dashboard (live DB metrics, profile completion, recommendations, recent activity).
- Profile & multi-record management (experience, education, projects, certifications, skills).
- Resume PDF upload, versioning, default selection, signed download URLs, BullMQ parsing status & extracted data review/correction.
- Job discovery (keyword + filters + pagination + detailed job view + saved jobs).
- Multi-step application flow, duplicate prevention, application tracking timeline, withdrawal.

### Phase 5 — Recruiter Module
- Recruiter dashboard & company profile / multi-member management.
- Job posting lifecycle (draft, publish, pause, close, duplicate, screening questions).
- Applicant tracking (table + Kanban pipeline, status transitions, private recruiter notes, evaluation feedback, resume download).

### Phase 6 — AI Engine Integration
- PDF text extraction + prompt-injection-safe structured parsing (`ResumeExtraction`).
- Skill normalization & categorization.
- Job description analysis & embedding generation.
- Explainable weighted matching engine (40% required skills, 15% preferred, 20% experience, 20% semantic, 5% education) with neutral missing-skill & learning topic recommendations.
- Semantic job search (`pgvector`) and personalized recommendations with dismissal.

### Phase 7 — Interviews, Notifications & Analytics
- Interview scheduling (PHONE, VIDEO, ONSITE, TECHNICAL, HR), conflict detection, calendar view, reschedule/cancel.
- In-app notifications (unread count, mark read/all read) + configurable SMTP email service with dev logging fallback.
- Recruiter analytics dashboard (Recharts, date filters, real DB aggregations).

### Phase 8 — Admin, QA & Deployment
- Admin dashboard (platform stats, user/company moderation, reported jobs, audit logs, AI failure monitoring).
- Unit, integration, and E2E tests across `web`, `api`, and `ai-service`.
- Production Dockerfiles, AWS deployment architecture docs, and final `README.md`.

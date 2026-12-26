# SecureAPI Hub — Roadmap (6 weeks)

> Progress note: Phases 1–7 were completed and live-verified on 2026-12-24
> (accelerated from the original 42-day schedule). Phase 8 started
> 2026-12-25; README, CV bullets and interview prep are done. Items
> still open are marked honestly below — k6 numbers and a public
> deployment do not exist yet.

## Phase 1 — Requirements & architecture (Days 1–3) ✅
- [x] Functional / non-functional requirements
- [x] Request flow design
- [x] Modular folder structure

## Phase 2 — Database design (Days 4–6) ✅
- [x] PostgreSQL schema (10 tables incl. password-reset / email-verification tokens)
- [x] Index strategy (composite / partial)
- [x] Migrations & seeding (demo account seeded)

## Phase 3 — Project bootstrap (Days 7–9) ✅
- [x] Docker Compose for local PostgreSQL + Redis (+ Mailpit)
- [x] NestJS scaffold, env validation (fail-fast, JWT secrets ≥ 32 chars)
- [x] Linter/formatter (ESLint 0 errors, Prettier), Git commit conventions

## Phase 4 — Core auth, RBAC, platform security (Days 10–16) ✅
- [x] Argon2id password hashing
- [x] JWT access + refresh rotation with reuse detection (family revocation)
- [x] Workspace RBAC, anti-IDOR/BOLA guards (404 non-member, 403 wrong role)
- [x] HTTP hardening (Helmet, CORS, validation)
- [x] Email verification + password reset via SMTP/Mailpit, login lockout

## Phase 5 — Core business logic (Days 17–25) ✅
- [x] API key lifecycle (SHA-256 hashed storage, shown once, rotate/revoke)
- [x] Gateway key verification via Redis cache (+ negative cache, instant invalidation on revoke)
- [x] Sliding-window rate limiting (atomic Redis Lua), daily quotas, IP whitelist
- [x] BullMQ audit queue, REST endpoints, Swagger docs
- [x] Proxy-node management + health checks, SSRF guard on upstreams

## Phase 6 — Testing & performance (Days 26–30) ✅ (k6 pending)
- [x] E2E tests (Jest + Supertest, 9/9 passing locally and in CI)
- [x] OWASP API Security Top 10 review (docs/owasp-review.md)
- [ ] k6 load test, publish numbers — script written (load/gateway.k6.js), not yet run

## Phase 7 — Production Docker, CI/CD, deploy (Days 31–36) ✅ (deploy pending)
- [x] Multi-stage Dockerfile, non-root runtime, healthcheck
- [x] GitHub Actions: build → migrate → e2e (real PostgreSQL/Redis) → ghcr.io image
- [x] Nginx reverse proxy config (+ SSL sample)
- [ ] Public deployment on a VPS with real domain + HTTPS
- [ ] Slim production image (currently ~672 MB)

## Phase 8 — Portfolio packaging (Days 37–42) 🚧 in progress
- [x] Recruiter-grade README with Mermaid architecture diagram (2026-12-25)
- [x] CV bullets (Vietnamese + English) — docs/cv-bullets.md (2026-12-26)
- [x] Interview Q&A prep tied to this codebase — docs/interview-prep.md (2026-12-26)
- [ ] k6 load-test numbers (script written, not yet run)
- [ ] Public deployment on a VPS with real domain + HTTPS

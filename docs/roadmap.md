# SecureAPI Hub — Roadmap (6 weeks)

## Phase 1 — Requirements & architecture (Days 1–3)
- [x] Functional / non-functional requirements
- [x] Request flow design
- [x] Modular folder structure

## Phase 2 — Database design (Days 4–6)
- [x] PostgreSQL schema (8 tables)
- [x] Index strategy (composite / partial)
- [ ] Migrations & seeding

## Phase 3 — Project bootstrap (Days 7–9)
- [x] Docker Compose for local PostgreSQL + Redis
- [ ] NestJS scaffold, env validation (fail-fast)
- [ ] Linter/formatter, Git commit conventions

## Phase 4 — Core auth, RBAC, platform security (Days 10–16)
- [ ] Argon2id password hashing
- [ ] JWT access + refresh rotation with reuse detection
- [ ] Workspace RBAC, anti-IDOR/BOLA guards
- [ ] HTTP hardening (Helmet, CORS, validation)

## Phase 5 — Core business logic (Days 17–25)
- [ ] API key lifecycle (SHA-256 hashed storage)
- [ ] Gateway key verification via Redis cache
- [ ] Sliding-window rate limiting (Redis Lua)
- [ ] BullMQ queues, REST endpoints, Swagger docs

## Phase 6 — Testing & performance (Days 26–30)
- [ ] Unit + integration tests (Jest, Supertest)
- [ ] OWASP API Security Top 10 checklist
- [ ] k6 load test, publish numbers

## Phase 7 — Production Docker, CI/CD, deploy (Days 31–36)
- [ ] Multi-stage Dockerfile, non-root runtime
- [ ] GitHub Actions: lint, test, build, ghcr.io, deploy
- [ ] Nginx reverse proxy + SSL

## Phase 8 — Portfolio packaging (Days 37–42)
- [ ] Recruiter-grade README with architecture diagram
- [ ] CV bullets (Vietnamese + English)
- [ ] Interview Q&A prep tied to this codebase

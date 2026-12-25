# SecureAPI Hub

**Multi-tenant API key management and proxy gateway platform** — a
security-first backend built as a portfolio project by an Information
Security student at PTIT (Posts and Telecommunications Institute of
Technology, Vietnam).

SecureAPI Hub lets teams issue, scope, rate-limit and revoke API keys for
their services, then routes client traffic through a gateway that verifies
every key, enforces quotas and forwards requests through a pool of proxy
nodes — with a full audit trail of who did what.

> Status: Phases 1–7 of the [6-week roadmap](docs/roadmap.md) are complete
> and verified (auth/RBAC, API keys, gateway, e2e tests, production Docker,
> CI/CD to ghcr.io). Phase 8 (portfolio packaging) is in progress.
> Not yet done: k6 load-test numbers and a public deployment — see
> [Roadmap](#roadmap).

## Features

- **Auth** — registration with email verification, login, password reset,
  Argon2id password hashing, short-lived JWT access tokens (15 min) with
  refresh-token rotation (7 days), reuse detection that revokes the whole
  token family, and account lockout after repeated failed logins.
- **Workspaces & RBAC** — multi-tenant workspaces with
  Owner / Admin / Member / Viewer roles, member invites and role changes,
  strict tenant isolation: non-members get 404, insufficient role gets 403
  (anti-IDOR/BOLA by design).
- **API keys** — prefixed keys (`sk_live_…`, 16-char prefix) shown exactly
  once at creation, stored only as SHA-256 hashes, with scopes, daily
  quotas, IP whitelists, expiry, rotation and instant revocation
  (cache invalidated immediately).
- **Gateway** — `X-API-Key` verification through a Redis cache (with
  negative caching), sliding-window rate limiting implemented as an atomic
  Redis Lua script (60 req/min per key by default), daily quota checks,
  IP-whitelist enforcement, SSRF guard on upstream targets, forwarding
  through healthy proxy nodes, and per-request usage metrics.
- **Proxy nodes** — per-workspace upstream management with health checks;
  the gateway returns a clean 502 when no healthy node is available.
- **Audit & analytics** — asynchronous audit logging via BullMQ for
  sensitive actions (key created/revoked, member promoted, config changed…)
  so audit writes never block the request path.
- **Platform hardening** — Helmet, CORS, global validation pipe,
  fail-fast env validation (JWT secrets must be ≥ 32 chars), request-ID
  middleware, standardized error responses, Swagger/OpenAPI docs.

## Architecture

```mermaid
flowchart LR
    Client["API client<br/>(X-API-Key)"] --> GW["Gateway<br/>verify key · rate limit · quota"]
    Admin["Workspace admin<br/>(JWT)"] --> API["NestJS REST API<br/>auth · workspaces · keys"]
    GW --> Redis[("Redis 7<br/>key cache · Lua rate limit<br/>BullMQ audit queue")]
    API --> Redis
    GW --> Node["Proxy node pool<br/>(health-checked)"]
    Node --> Upstream["Upstream service<br/>(SSRF-guarded)"]
    API --> PG[("PostgreSQL 16<br/>Prisma ORM")]
    GW --> PG
    API --> Mail["SMTP / Mailpit<br/>verify + reset emails"]
    Nginx["Nginx reverse proxy"] --> API
    Nginx --> GW
```

Design docs: [architecture](docs/architecture.md) ·
[API design](docs/api-design.md) · [database design](docs/database-design.md) ·
[threat model](docs/threat-model.md) ·
[OWASP API Top 10 review](docs/owasp-review.md) ·
[roadmap](docs/roadmap.md). Schema: [prisma/schema.prisma](prisma/schema.prisma)
(10 tables: users, refresh tokens, workspaces, members, API keys, proxy
nodes, audit logs, usage metrics, password-reset and email-verification
tokens).

## Tech stack

| Layer | Technology |
|---|---|
| Runtime / language | Node.js 20 · TypeScript |
| Framework | NestJS 11 (Express) |
| Database | PostgreSQL 16 · Prisma 6 |
| Cache / queue | Redis 7 · BullMQ · ioredis |
| Auth / security | JWT · Argon2id · Helmet · class-validator |
| Mail | Nodemailer (Mailpit locally) |
| Docs | Swagger / OpenAPI |
| Testing | Jest · Supertest (e2e) · k6 script (not yet run) |
| DevOps | Docker (multi-stage, non-root) · Docker Compose · Nginx · GitHub Actions → ghcr.io |

## Quick start (local)

Prerequisites: Node.js 20+, Docker.

```bash
cp .env.example .env        # fill in strong JWT secrets (≥ 32 chars)
docker compose up -d        # PostgreSQL 16 + Redis 7 + Mailpit
npm install
npx prisma migrate dev
npx prisma db seed          # demo account: demo@secureapi.dev / DemoPass123
npm run start:dev
```

- API base: `http://localhost:3000/api/v1`
- Health check: `GET http://localhost:3000/api/v1/health`
- Swagger UI: `http://localhost:3000/api/docs`
- Mailpit inbox (verification/reset emails): `http://localhost:8025`

Production image:

```bash
docker build -t secureapi-hub .
docker run --env-file .env -p 3000:3000 secureapi-hub
```

## Main API endpoints

All routes are under `/api/v1`. Full contract in Swagger (`/api/docs`) and
[docs/api-design.md](docs/api-design.md).

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `POST /auth/verify-email` · `POST /auth/login` · `POST /auth/refresh` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `POST /auth/logout` · `GET /auth/me` |
| Workspaces | `POST/GET /workspaces` · `GET/PATCH/DELETE /workspaces/:id` · `POST /workspaces/:id/members` · `PATCH/DELETE /workspaces/:id/members/:userId` |
| API keys | `POST/GET /workspaces/:id/api-keys` · `PATCH /workspaces/:id/api-keys/:keyId` · `POST /workspaces/:id/api-keys/:keyId/rotate` · `DELETE /workspaces/:id/api-keys/:keyId` |
| Proxy nodes | `POST/GET /workspaces/:id/proxy-nodes` · `POST /workspaces/:id/proxy-nodes/:nodeId/health-check` · `DELETE /workspaces/:id/proxy-nodes/:nodeId` |
| Gateway | `ALL /gateway/:workspaceSlug/*path` with `X-API-Key` header |
| Health | `GET /health` |

## Security design

- **No plaintext secrets at rest** — passwords hashed with Argon2id;
  API keys, refresh tokens, password-reset and email-verification tokens
  stored only as SHA-256 hashes. API keys are shown once, then unrecoverable.
- **Refresh-token rotation with reuse detection** — every refresh rotates
  the token; presenting an old token revokes the entire token family,
  containing token theft.
- **Brute-force lockout** — repeated failed logins lock the account
  temporarily; login errors are generic (no user-enumeration oracle).
- **Tenant isolation** — every workspace-scoped query is filtered by the
  authenticated membership, never by client-supplied IDs alone;
  non-members see 404, wrong roles see 403.
- **SSRF guard** — gateway upstream URLs are validated before forwarding;
  cloud metadata addresses (e.g. `169.254.169.254`) and private ranges are
  blocked. Verified live during development.
- **Rate limiting & quotas** — atomic sliding-window limiter in Redis Lua
  (no race between check and increment), per-key daily quotas, IP
  whitelists, and immediate cache invalidation on key revocation.
- **Fail-fast configuration** — the app refuses to boot with weak/missing
  secrets; mail delivery failures are logged but never break auth flows
  (a real bug caught by CI and fixed).

See [docs/threat-model.md](docs/threat-model.md) and
[docs/owasp-review.md](docs/owasp-review.md) for the full analysis.

## Testing

```bash
npm run test:e2e    # Jest + Supertest against real PostgreSQL + Redis
```

- **9/9 e2e tests passing** locally and in CI (auth flows, RBAC isolation,
  API-key lifecycle, gateway verification/rate limiting, SSRF blocking).
- ESLint clean (0 errors).
- A k6 load script exists at [load/gateway.k6.js](load/gateway.k6.js) but
  has **not been run yet** — no performance numbers are claimed.

## CI/CD

GitHub Actions on every push/PR to `main`:

1. Spin up real PostgreSQL 16 + Redis 7 services.
2. `npm ci` → Prisma generate → migrate deploy → build → e2e tests.
3. On `main`, build the multi-stage Docker image (non-root runtime,
   healthcheck) and push to `ghcr.io/khaclam-sec6/secureapi-hub`
   (`latest` + commit SHA tags).

Nginx reverse-proxy config with an SSL sample lives in
[nginx/nginx.conf](nginx/nginx.conf). A public deployment is not live yet.

## Roadmap

Tracked in [docs/roadmap.md](docs/roadmap.md). Remaining work:

- [ ] Phase 8: CV bullets (Vietnamese + English), interview Q&A prep
- [ ] Run k6 load test and publish real numbers
- [ ] Deploy to a VPS with a real domain + HTTPS
- [ ] Slim the production image (currently ~672 MB)

## License

MIT

# SecureAPI Hub — Architecture (Day 1)

## 1. Functional requirements

### Auth & user management
- Register / login with email + password (Argon2id hashing).
- JWT access token (short-lived) + refresh token rotation with reuse detection: replaying an old refresh token revokes the whole token family.
- Email verification, forgot/reset password.
- Account lockout after repeated failed logins (brute-force protection).

### Workspaces & RBAC
- Multi-tenant workspaces; roles Owner / Admin / Member / Viewer.
- Invite members, change roles, remove members.
- Tenant isolation on every query; anti-IDOR/BOLA by scoping all resources to the workspace taken from the authenticated context.

### API key management
- Keys are prefixed (sk_live_…), shown in plaintext exactly once, stored only as SHA-256 hashes.
- Per-key scopes, daily quota, IP whitelist, expiry, revocation, rotation.

### Gateway & proxy pool
- Verify API key via Redis cache (short TTL), check IP whitelist.
- Sliding-window rate limiting per key and per workspace.
- Forward requests to a proxy node (round-robin / lowest-latency), record usage metrics (status code, latency).

### Audit & analytics
- Async audit trail for sensitive actions: KEY_CREATED, KEY_REVOKED, MEMBER_PROMOTED, CONFIG_CHANGED, …
- Analytics API: successful/failed requests by time window.

## 2. Non-functional requirements
- Key verification p95 < 20 ms on Redis cache hit.
- Full proxy-forward flow p95 < 150 ms (excluding upstream latency).
- No plaintext passwords or API keys at rest, ever.
- Structured JSON logging with secret redaction.
- Swagger/OpenAPI 3.0 documentation for every endpoint.

## 3. Request flow (gateway)
Client sends API key to Nginx, then NestJS Gateway: 1. Hash key, look up Redis cache (miss → PostgreSQL lookup, fill cache). 2. Check revocation / expiry / IP whitelist. 3. Sliding-window rate limit (Redis Lua). 4. Pick proxy node (round-robin / lowest latency). 5. Forward request, measure latency. 6. Async: usage metric + audit log (BullMQ).

## 4. Module layout
src/auth (registration, login, JWT, refresh rotation), src/users (profile, email verification, password reset), src/workspaces (tenants, members, RBAC guards), src/api-keys (key lifecycle), src/gateway (verification, rate limiting, proxy forwarding), src/audit (audit trail + analytics), src/common (guards, interceptors, filters, config validation), prisma (schema, migrations, seed), test (e2e tests with Jest + Supertest).

## 5. Stack decisions
Node.js + TypeScript for type safety; NestJS for modular structure and guards/interceptors fitting RBAC + audit; PostgreSQL 16 + Prisma for relational integrity and typed queries; Redis 7 + BullMQ for key cache, rate limiting, async audit/metrics; Docker + Nginx + GitHub Actions for reproducible CI/CD to ghcr.io.

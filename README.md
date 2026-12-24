# SecureAPI Hub

Multi-tenant API key management, proxy gateway, and access control platform.
Built as a Backend Intern portfolio project with a security-first design:
the author studies Information Security at PTIT, and every layer of this
system reflects that background.

## What it does

- **Auth** — registration/login, Argon2id password hashing, JWT access tokens
  with refresh-token rotation and reuse detection, account lockout on
  brute-force attempts.
- **Workspaces & RBAC** — multi-tenant workspaces with Owner / Admin /
  Member / Viewer roles, strict tenant isolation (anti-IDOR/BOLA).
- **API keys** — prefixed keys shown once, stored as SHA-256 hashes,
  with scopes, quotas, IP whitelists, revocation and rotation.
- **Gateway** — key verification through a Redis cache, sliding-window rate
  limiting per key/workspace, forwarding through a proxy pool
  (round-robin / lowest-latency), usage metrics per request.
- **Audit & analytics** — asynchronous audit trail for sensitive actions
  and request analytics by time window.

## Tech stack

Node.js · TypeScript · NestJS · PostgreSQL 16 · Prisma · Redis 7 · BullMQ ·
Docker · Nginx · GitHub Actions · Jest · k6 · Swagger/OpenAPI

## Architecture

See docs/architecture.md for requirements, request flow, and module layout.
Database schema lives in prisma/schema.prisma.

## Roadmap

6-week plan, tracked in docs/roadmap.md.

## Local development

cp .env.example .env, then docker compose up -d for PostgreSQL + Redis,
npm install, npx prisma migrate dev, npm run start:dev.

## Security notes

- Passwords and API keys are never stored in plaintext.
- Refresh tokens rotate on every use; reuse of an old token revokes the
  whole token family.
- All tenant-scoped queries filter by workspace_id from the authenticated
  context, never from client input alone.

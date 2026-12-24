# SecureAPI Hub — Database Design (Days 4–6)

PostgreSQL 16, managed through Prisma migrations. Schema source of truth:
`prisma/schema.prisma`.

## Tables (8)
| Table | Purpose |
|---|---|
| users | Accounts, Argon2id password hash, lockout state |
| refresh_tokens | Hashed refresh tokens with family_id for reuse detection |
| workspaces | Tenants |
| workspace_members | Membership + role (OWNER/ADMIN/MEMBER/VIEWER), unique per pair |
| api_keys | SHA-256 key hash, prefix, scopes, quota, IP whitelist |
| proxy_nodes | Upstream nodes per workspace, health + latency |
| audit_logs | Sensitive-action trail, JSON metadata |
| usage_metrics | Per-request status code + latency |

## Index strategy
- `refresh_tokens(user_id)`, `refresh_tokens(family_id)` — rotation and
  family revocation lookups.
- `workspace_members(user_id)` — "my workspaces" listing; unique
  `(workspace_id, user_id)` prevents duplicate membership.
- `api_keys(workspace_id)`, unique `key_hash` — gateway verification path.
- `proxy_nodes(workspace_id, is_healthy)` — pick a healthy node fast.
- `audit_logs(workspace_id, created_at DESC)` and
  `usage_metrics(workspace_id, created_at DESC)` — time-ordered reporting
  without sorting the whole table.

## Rules
- Every tenant-owned row carries `workspace_id`; queries always filter by it.
- Cascade deletes from workspace/user; audit actor uses SET NULL so the
  trail survives account deletion.
- No plaintext secrets: password_hash (Argon2id), token_hash and key_hash
  (SHA-256).
- Avoid N+1: list endpoints use Prisma `include`/`select` explicitly.

## Migrations & seeding
`npx prisma migrate dev` for schema changes; seed script creates a demo
user, workspace, and API key for local development (Phase 3).

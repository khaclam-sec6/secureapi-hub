# SecureAPI Hub — Threat Model (Day 2)

STRIDE-style review of the main attack surfaces, mapped to mitigations
already in the design. This document drives the Phase 4/5 security work
and the Phase 6 OWASP API Security Top 10 checklist.

## Assets
- User credentials and refresh tokens.
- API keys (bearer credentials to the gateway).
- Tenant data isolation between workspaces.
- Availability of the gateway under abuse.

## Threats & mitigations

### Credential stuffing / brute-force login
- Argon2id hashing, per-account lockout after repeated failures,
  rate limiting on /auth/*, generic error messages (no user enumeration).

### Refresh token theft
- Short access-token TTL, refresh rotation on every use, reuse detection
  revokes the whole token family, refresh tokens stored hashed.

### API key leakage
- Keys shown once, stored as SHA-256 hashes, prefixed for secret scanners,
  per-key scopes/quota/IP whitelist, instant revocation, rotation.

### Broken object-level authorization (IDOR/BOLA)
- Every query scoped by workspace from authenticated context; membership
  check before any resource access; non-members receive 404.

### Privilege escalation inside a workspace
- Role checks in guards (Owner/Admin/Member/Viewer); role changes and
  member removal audited; only Owner can delete the workspace.

### Rate-limit bypass / gateway abuse
- Sliding-window limiter in Redis (Lua script, atomic), keyed by API key
  and workspace; IP whitelist checked before forwarding; quota per day.

### IP spoofing behind Nginx
- Trust proxy configured explicitly; client IP taken from the rightmost
  untrusted hop only; X-Forwarded-For never trusted blindly.

### Injection & input abuse
- DTO validation on every endpoint, Prisma parameterized queries,
  request body size limits, Helmet headers, strict CORS allowlist.

### Sensitive data in logs
- Structured JSON logging with redaction of passwords, tokens, API keys;
  audit log stores actions and metadata, never secrets.

### Denial of service
- Nginx connection/body limits, gateway timeouts on upstream forwarding,
  health checks remove dead proxy nodes from rotation.

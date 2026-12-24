# OWASP API Security Top 10 (2023) Review

| # | Risk | Status in SecureAPI Hub |
|---|---|---|
| API1 | Broken Object Level Authorization | WorkspaceRoleGuard resolves membership per object; non-members get 404. Covered by e2e IDOR test. |
| API2 | Broken Authentication | Argon2id, generic login errors, lockout after 5 failures, rotating refresh tokens with reuse detection, email verification, single-use reset tokens. |
| API3 | Broken Object Property Level Authorization | ValidationPipe whitelist + forbidNonWhitelisted; key hashes never serialized. |
| API4 | Unrestricted Resource Consumption | Sliding-window rate limit per API key (Redis Lua), daily quota, request timeouts on upstream calls. |
| API5 | Broken Function Level Authorization | Role checks (Owner/Admin/Member/Viewer) on every management endpoint. |
| API6 | Unrestricted Access to Sensitive Business Flows | Key creation/revocation require Owner/Admin and are audit-logged. |
| API7 | SSRF | Target URL validation blocks private IPs, localhost, metadata endpoints; re-checked before forwarding. |
| API8 | Security Misconfiguration | Helmet, CORS allowlist, fail-fast env validation, no stack traces in errors. |
| API9 | Improper Inventory Management | Versioned prefix /api/v1, Swagger inventory at /api/docs. |
| API10 | Unsafe Consumption of APIs | Upstream timeout 10s, status passthrough, usage metrics recorded. |

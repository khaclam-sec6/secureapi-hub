# SecureAPI Hub — API Design (Day 2)

Base path: `/api/v1`. All responses JSON. Errors follow a single shape:
`{ "statusCode": 400, "error": "Bad Request", "message": "..." }`.

## Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | /auth/register | – | Create account |
| POST | /auth/login | – | Login, returns access + refresh tokens |
| POST | /auth/refresh | refresh token | Rotate refresh token |
| POST | /auth/logout | Bearer | Revoke refresh token family |
| POST | /auth/forgot-password | – | Send reset email |
| POST | /auth/reset-password | reset token | Set new password |
| GET | /auth/me | Bearer | Current user profile |

## Workspaces
| Method | Endpoint | Min role | Description |
|---|---|---|---|
| POST | /workspaces | Bearer | Create workspace (caller = Owner) |
| GET | /workspaces | Bearer | List my workspaces |
| GET | /workspaces/:id | Viewer | Workspace detail |
| PATCH | /workspaces/:id | Admin | Rename workspace |
| DELETE | /workspaces/:id | Owner | Delete workspace |
| POST | /workspaces/:id/members | Admin | Invite member |
| PATCH | /workspaces/:id/members/:userId | Admin | Change role |
| DELETE | /workspaces/:id/members/:userId | Admin | Remove member |

## API keys
| Method | Endpoint | Min role | Description |
|---|---|---|---|
| POST | /workspaces/:id/api-keys | Admin | Create key (plaintext shown once) |
| GET | /workspaces/:id/api-keys | Member | List keys (prefix only) |
| PATCH | /workspaces/:id/api-keys/:keyId | Admin | Update quota / IP whitelist / scopes |
| POST | /workspaces/:id/api-keys/:keyId/rotate | Admin | Rotate key |
| DELETE | /workspaces/:id/api-keys/:keyId | Admin | Revoke key |

## Proxy nodes & gateway
| Method | Endpoint | Min role | Description |
|---|---|---|---|
| POST | /workspaces/:id/proxy-nodes | Admin | Add proxy node |
| GET | /workspaces/:id/proxy-nodes | Member | List nodes + health |
| DELETE | /workspaces/:id/proxy-nodes/:nodeId | Admin | Remove node |
| ANY | /gateway/:workspaceSlug/* | API key | Forward request through proxy pool |

Gateway auth header: `X-API-Key: sk_live_…`.

## Audit & analytics
| Method | Endpoint | Min role | Description |
|---|---|---|---|
| GET | /workspaces/:id/audit-logs | Admin | Audit trail, paginated |
| GET | /workspaces/:id/analytics/requests | Member | Request counts by hour/day |

## Conventions
- Pagination: `?page=1&limit=20`, response `{ data, total, page, limit }`.
- Rate-limit headers on gateway responses: `X-RateLimit-Limit`,
  `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- Every workspace-scoped route resolves membership first; non-members get
  404 (not 403) to avoid leaking workspace existence.

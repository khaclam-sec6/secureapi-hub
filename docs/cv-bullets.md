# SecureAPI Hub — CV bullets (Việt / English)

Dự án: https://github.com/khaclam-sec6/secureapi-hub
Stack: NestJS 11 · TypeScript · PostgreSQL 16 · Prisma 6 · Redis 7 · BullMQ · Docker · Nginx · GitHub Actions

> Chỉ ghi những gì đã làm và đã kiểm chứng thật. Chưa ghi số liệu k6 và chưa ghi "đã deploy" vì hai việc đó chưa làm.

## Bản tiếng Việt — cho CV ứng tuyển Backend Intern

**SecureAPI Hub — Nền tảng quản lý API key đa tenant & API gateway** (dự án cá nhân)
*GitHub: github.com/khaclam-sec6/secureapi-hub*

- Xây dựng backend NestJS/TypeScript quản lý API key cho nhiều workspace (multi-tenant): cấp, giới hạn phạm vi (scope), hạn mức ngày, whitelist IP, hết hạn, xoay vòng và thu hồi key tức thì.
- Thiết kế bảo mật xác thực: mật khẩu băm Argon2id, API key và refresh token chỉ lưu dạng băm SHA-256, JWT access token 15 phút kèm refresh-token rotation và phát hiện tái sử dụng token (thu hồi toàn bộ token family), khóa tài khoản khi đăng nhập sai nhiều lần.
- Phân quyền RBAC 4 vai trò (Owner/Admin/Member/Viewer) với cách ly tenant nghiêm ngặt chống IDOR/BOLA: người ngoài workspace nhận 404, sai vai trò nhận 403.
- Xây API gateway xác thực `X-API-Key` qua Redis cache, rate limit sliding-window bằng Lua script nguyên tử (mặc định 60 req/phút/key), kiểm tra quota và whitelist IP, chặn SSRF tới dải IP riêng và địa chỉ metadata đám mây, chuyển tiếp qua pool proxy node có health check.
- Ghi audit log bất đồng bộ bằng BullMQ cho các hành động nhạy cảm để không chặn đường xử lý request; viết threat model và rà soát theo OWASP API Security Top 10.
- Viết 9 test e2e (Jest + Supertest) chạy trên PostgreSQL/Redis thật, đạt 9/9 tại máy và trên CI; đóng gói Docker multi-stage chạy non-root, CI/CD GitHub Actions tự build, test và đẩy image lên ghcr.io.

**Bản rút gọn 3 dòng** (khi CV chật chỗ):

- Backend NestJS/TypeScript quản lý API key multi-tenant + gateway: RBAC 4 vai trò, cách ly tenant chống IDOR/BOLA, rate limit Redis Lua, chặn SSRF, audit log BullMQ.
- Bảo mật: Argon2id, API key/refresh token lưu băm SHA-256, refresh rotation kèm phát hiện tái sử dụng, khóa brute-force.
- 9/9 test e2e trên PostgreSQL/Redis thật; Docker non-root + CI/CD GitHub Actions đẩy image ghcr.io.

## English version — for an English CV

**SecureAPI Hub — Multi-tenant API key management & proxy gateway** (personal project)
*GitHub: github.com/khaclam-sec6/secureapi-hub*

- Built a NestJS/TypeScript backend for multi-tenant API key management: scoped keys with daily quotas, IP whitelists, expiry, rotation and instant revocation across isolated workspaces.
- Implemented security-first auth: Argon2id password hashing, API keys and refresh tokens stored only as SHA-256 hashes, 15-minute JWT access tokens with refresh-token rotation and reuse detection (revokes the whole token family), and brute-force account lockout.
- Enforced 4-role RBAC (Owner/Admin/Member/Viewer) with strict tenant isolation against IDOR/BOLA: non-members get 404, insufficient roles get 403.
- Built an API gateway verifying `X-API-Key` via Redis cache, with atomic sliding-window rate limiting in a Redis Lua script (60 req/min per key by default), quota and IP-whitelist checks, an SSRF guard blocking private ranges and cloud metadata addresses, and forwarding through health-checked proxy nodes.
- Added asynchronous audit logging with BullMQ for sensitive actions so audit writes never block the request path; documented a threat model and an OWASP API Security Top 10 review.
- Wrote 9 e2e tests (Jest + Supertest) against real PostgreSQL/Redis, passing 9/9 locally and in CI; packaged a multi-stage non-root Docker image with GitHub Actions CI/CD publishing to ghcr.io.

**Short 3-line version:**

- NestJS/TypeScript multi-tenant API key platform + gateway: 4-role RBAC, tenant isolation against IDOR/BOLA, Redis Lua rate limiting, SSRF guard, BullMQ audit logs.
- Security: Argon2id, SHA-256-hashed API keys/refresh tokens, refresh rotation with reuse detection, brute-force lockout.
- 9/9 e2e tests on real PostgreSQL/Redis; non-root Docker + GitHub Actions CI/CD to ghcr.io.

## Câu giới thiệu 1 dòng (LinkedIn / GitHub profile / đầu CV)

- Việt: Sinh viên ngành An toàn thông tin, xây SecureAPI Hub — nền tảng quản lý API key multi-tenant và gateway bảo mật bằng NestJS, PostgreSQL, Redis, Docker.
- English: Information Security student building SecureAPI Hub, a security-first multi-tenant API key platform and gateway with NestJS, PostgreSQL, Redis and Docker.

## Lưu ý khi phỏng vấn hỏi sâu

Ba chỗ nhà tuyển dụng hay xoáy nhất, bạn nên tự giải thích được bằng lời của mình trước khi nộp CV:
1. Vì sao rate limit phải viết bằng Lua script thay vì đếm trong code ứng dụng?
2. Refresh-token reuse detection hoạt động thế nào, vì sao thu hồi cả token family?
3. Chặn SSRF ở gateway kiểm tra những gì, vì sao phải chặn 169.254.169.254?

Chưa làm nên đừng ghi vào CV: số liệu tải k6, bản deploy công khai. Làm xong hai việc đó mình bổ sung thêm 1 bullet có số thật.

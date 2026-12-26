# SecureAPI Hub — Chuẩn bị phỏng vấn Backend Intern

Tài liệu này bám đúng code thật trong repo. Nguyên tắc khi trả lời: nói
cái mình đã làm và kiểm chứng, thừa nhận rõ phần chưa làm (k6 chưa chạy,
chưa deploy công khai, image còn ~672 MB). Đừng bịa số liệu.

## Giới thiệu dự án trong 60 giây

"SecureAPI Hub là nền tảng quản lý API key đa tenant kèm API gateway,
em xây bằng NestJS/TypeScript, PostgreSQL/Prisma, Redis/BullMQ, Docker
và GitHub Actions. Mỗi workspace là một tenant độc lập, phân quyền RBAC
4 vai trò. API key chỉ hiện một lần, trong DB chỉ lưu bản băm SHA-256.
Gateway xác thực key qua Redis cache, giới hạn tốc độ bằng Lua script,
chặn SSRF, rồi chuyển tiếp qua pool proxy node có health check. Em viết
9 test e2e chạy trên PostgreSQL/Redis thật, đạt 9/9 ở máy và trên CI,
image Docker chạy non-root và CI tự đẩy lên ghcr.io."

## Câu hỏi kỹ thuật hay bị xoáy

### 1. Vì sao rate limit viết bằng Lua script thay vì đếm trong code ứng dụng?

Vì đếm trong code là chuỗi đọc–kiểm tra–ghi không nguyên tử: hai
request song song cùng đọc count = 59, cùng thấy "chưa tới hạn 60",
cùng cho qua — hạn bị vượt. Lua script chạy nguyên tử ngay trong
Redis: một lần gọi làm luôn việc xóa timestamp cũ ngoài cửa sổ
(ZREMRANGEBYSCORE), đếm (ZCARD), quyết định và ghi timestamp mới
(ZADD). Không request nào chen vào giữa được. Em dùng sorted set
timestamp nên là sliding window thật, không bị "reset cứng" mỗi phút
như fixed window. Mặc định 60 req/phút/key, vượt thì trả 429 kèm
header X-RateLimit-Limit/Remaining.

### 2. Refresh-token rotation và reuse detection hoạt động thế nào? Vì sao thu hồi cả token family?

Access token JWT sống 15 phút. Refresh token sống lâu hơn, trong DB
chỉ lưu bản băm SHA-256, mỗi lần refresh thì token cũ bị đánh dấu
revoked và cấp token mới cùng một familyId. Nếu một token đã revoked
lại được dùng lại, chỉ có hai khả năng: token bị đánh cắp, hoặc client
giữ token cũ — cả hai đều đáng ngờ. Hệ thống coi đó là dấu hiệu bị
đánh cắp và thu hồi toàn bộ token trong family, buộc đăng nhập lại.
Đánh đổi: người dùng hợp lệ có thể bị đăng xuất oan nếu client lỗi,
nhưng an toàn hơn là để kẻ trộm dùng song song mà không ai biết.
Có test e2e riêng cho luồng này.

### 3. Chặn SSRF ở gateway kiểm tra những gì? Vì sao chặn 169.254.169.254?

Gateway chuyển tiếp request tới targetUrl do workspace cấu hình, nên
kẻ tấn công có thể trỏ target vào mạng nội bộ. Trước khi fetch, hàm
assertSafeTargetUrl kiểm tra: chỉ cho phép http/https; chặn hostname
localhost và đuôi .local; resolve DNS lấy mọi địa chỉ IP và chặn nếu
bất kỳ địa chỉ nào thuộc dải riêng (10/8, 172.16/12, 192.168/16,
127/8, 0/8, link-local 169.254/16, IPv6 ::1, fe80:, fc/fd).
169.254.169.254 là địa chỉ metadata của cloud (AWS/GCP/Azure): nếu
gateway fetch tới đó, kẻ tấn công có thể lấy credential tạm của máy
chủ. Em đã test thật việc chặn địa chỉ này và có test e2e
"blocks SSRF proxy targets". Điểm yếu còn lại em biết: DNS rebinding
TOCTOU — kiểm tra lúc resolve nhưng fetch resolve lại lần nữa; muốn
chặt hơn phải pin IP đã kiểm tra khi kết nối.

### 4. Vì sao API key lưu băm SHA-256 mà mật khẩu lại dùng Argon2id?

Vì hai thứ khác nhau. Mật khẩu do người nghĩ ra, entropy thấp, dễ bị
dò từ điển, nên cần hàm băm chậm và tốn bộ nhớ như Argon2id để việc
bẻ khóa hàng loạt đắt đỏ. API key do hệ thống sinh bằng randomBytes
32 byte, entropy rất cao, không đoán được, nên SHA-256 nhanh là đủ và
còn có lợi: gateway băm key đến để tra cứu O(1) theo keyHash có index.
Key dạng sk_live_ + base64url, chỉ hiện đúng một lần lúc tạo/xoay;
DB lưu thêm prefix 16 ký tự đầu để người dùng nhận diện key trong
danh sách mà không lộ phần bí mật.

### 5. Chống IDOR/BOLA và cách ly tenant làm thế nào? Vì sao người ngoài nhận 404 chứ không phải 403?

Mọi route theo workspace đều qua WorkspaceRoleGuard: guard tra
membership của user trong đúng workspace trên URL. Không phải thành
viên thì trả 404 "Workspace not found" — cố tình không xác nhận
workspace có tồn tại, để kẻ tấn công không quét ID mà biết được cái
nào có thật. Là thành viên nhưng sai vai trò (ví dụ Viewer đòi sửa)
thì trả 403. Bốn vai trò Owner/Admin/Member/Viewer khai báo bằng
decorator @Roles trên từng handler. Có test e2e "non-member gets 404".
Điểm cần nhớ: guard chỉ bảo vệ route có workspaceId trên URL; truy
vấn dữ liệu con (api key, proxy node) vẫn phải lọc theo workspaceId
ở tầng service, em làm cả hai lớp.

### 6. Thu hồi API key có hiệu lực ngay không, hay phải chờ cache hết hạn?

Ngay lập tức. Gateway cache key đã xác thực trong Redis 60 giây để
khỏi đập vào PostgreSQL mỗi request, nhưng khi revoke hoặc rotate,
service xóa luôn cache entry của key đó, nên request tiếp theo tra DB
và bị từ chối. Ngược lại, key giả bị negative-cache 30 giây để kẻ tấn
công spam key bừa không làm ngập DB. Có test e2e "revoked key stops
working immediately".

### 7. Gateway xử lý một request theo thứ tự nào?

Nhận request tại /gateway/:workspaceSlug/*path kèm header X-API-Key.
Thứ tự: xác thực key (cache Redis hoặc DB, kiểm tra revoked/hết hạn),
kiểm tra IP whitelist, rate limit sliding-window, quota ngày (counter
Redis theo key + ngày, hết hạn sau 24 giờ), chọn proxy node healthy
có latency thấp nhất trong workspace, kiểm tra SSRF trên targetUrl,
fetch upstream với timeout 10 giây, ghi usage metric (status, latency)
theo kiểu fire-and-forget để không chặn response. Không có node
healthy thì trả 502. Audit log cho hành động nhạy cảm đi qua BullMQ
bất đồng bộ, worker ghi vào DB sau.

### 8. Vì sao audit log qua BullMQ thay vì ghi thẳng DB?

Ghi audit đồng bộ làm chậm request chính và nếu DB audit lỗi thì
request nghiệp vụ cũng lỗi theo. Đẩy job vào queue Redis thì request
trả về ngay, worker ghi sau, có retry của BullMQ. Đánh đổi: audit
không còn đảm bảo ghi xong trước khi response về, và nếu Redis sập
thì mất job đang chờ. Với audit log của dự án này, đánh đổi đó chấp
nhận được; nếu là log giao dịch tiền thì em sẽ dùng outbox pattern
trong cùng transaction DB.

### 9. Docker và CI/CD của dự án gồm những gì? Đã deploy thật chưa?

Dockerfile multi-stage: stage build cài dependency và biên dịch
TypeScript, stage runtime node:20-alpine chỉ mang bản build, chạy
user non-root, có HEALTHCHECK. Docker Compose chạy PostgreSQL 16,
Redis 7 và Mailpit cho dev. GitHub Actions mỗi lần push: build,
chạy migration, chạy 9 test e2e trên PostgreSQL/Redis thật, rồi đẩy
image lên ghcr.io. CI từng bắt được một lỗi thật: đăng ký tài khoản
trả 500 khi gửi email xác thực thất bại vì CI không có mail server —
em sửa để lỗi mail chỉ ghi log, không phá luồng auth. Chưa deploy
công khai lên VPS/domain; Nginx mới là config mẫu kèm SSL sample.
Image hiện khoảng 672 MB, chưa tối ưu gọn.

### 10. Test của dự án kiểm chứng được gì, chưa kiểm chứng được gì?

9 test e2e bằng Jest + Supertest chạy trên PostgreSQL/Redis thật:
health, đăng ký/đăng nhập, sai mật khẩu trả lỗi chung chung (không lộ
email có tồn tại hay không), tạo workspace và API key hiện một lần,
gateway nhận key đúng và từ chối key sai, key thu hồi dừng ngay,
refresh rotation và tái sử dụng token bị từ chối, người ngoài
workspace nhận 404, chặn SSRF. Chưa có: test tải k6 (script đã viết
ở load/gateway.k6.js nhưng chưa chạy nên em không ghi số liệu hiệu
năng vào CV), test đơn vị tách lớp service, và kiểm thử trên môi
trường deploy thật.

### 11. Nếu làm lại hoặc mở rộng, em sửa gì trước?

Ba việc: chạy k6 lấy số liệu thật rồi mới tối ưu chỗ nghẽn đo được;
deploy lên VPS với HTTPS thật và tách secret khỏi file .env; giảm
kích thước image và thêm test đơn vị cho gateway. Về bảo mật: pin IP
sau kiểm tra SSRF để chống DNS rebinding, và cân nhắc outbox cho
audit nếu cần đảm bảo không mất log.

## Câu hỏi nên hỏi ngược nhà tuyển dụng

- Team đang dùng stack gì cho backend, quy trình code review và CI/CD
  hiện tại ra sao?
- Intern sẽ được giao việc thật ở mức nào, có mentor review code không?
- Hệ thống của team xử lý xác thực, phân quyền và rate limit bằng
  cách nào?
- Tiêu chí đánh giá intern sau kỳ thực tập là gì, có cơ hội lên
  chính thức không?
- Team có quy trình xử lý sự cố bảo mật và log/audit như thế nào?

## Những điều không nói quá

- Chưa deploy công khai, chưa có số liệu k6 — nói thẳng, kèm kế hoạch.
- Shuffle/proxy node ở đây là pool target URL có health check, không
  phải hạ tầng proxy thương mại.
- Đây là dự án cá nhân để học và làm portfolio, chưa có người dùng thật.

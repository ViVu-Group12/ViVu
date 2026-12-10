# Hướng dẫn cấu hình và khởi động ViVu Demo

Nhánh `feat/57-provider-onboarding-demo` chạy frontend tại [127.0.0.1:5185](http://127.0.0.1:5185/) và API tại `127.0.0.1:3012`. Các lệnh dưới đây dùng PowerShell trên Windows. Chạy chúng từ thư mục gốc của checkout demo.

## 1. Chuẩn bị mã nguồn và công cụ

Cần Git, Node.js từ 22.22.3, npm và PostgreSQL. Có thể chạy PostgreSQL bằng Docker Desktop hoặc dùng PostgreSQL local đã cài. Cần Python 3 nếu chạy kiểm tra tài liệu. Dùng tài khoản GitHub có quyền truy cập repo.

```powershell
git fetch origin feat/57-provider-onboarding-demo
git switch --track origin/feat/57-provider-onboarding-demo
npm ci
```

Nếu nhánh local đã tồn tại, dùng `git switch feat/57-provider-onboarding-demo` rồi `git pull --ff-only`. Nếu đã có một checkout khác chứa cấu hình Goong/Gmail, có thể giữ file đó ở checkout cũ và truyền đường dẫn tuyệt đối cho lệnh khởi động ở bước 5.

## 2. Cấu hình địa phương

Nếu checkout này chưa có `.env`, chạy `npm run accounts:init` để tạo file local. Chỉnh các dòng dưới đây trong `.env` hoặc file cấu hình được truyền vào khi khởi động.

```dotenv
POSTGRES_PORT=55432
AUTH_SECRET=<chuỗi bí mật ít nhất 32 ký tự>
VITE_GOONG_MAPTILES_KEY=<Goong Map Tiles key>
GOONG_API_KEY=<Goong REST API key>
GMAIL=<địa chỉ Gmail dùng để gửi mã>
GMAIL_PASSWORD=<mật khẩu ứng dụng Gmail>
```

- Dùng **hai key Goong đúng loại**. Vite dùng key tiles ở phía trình duyệt. API dùng key REST để tìm kiếm và đọc thông tin địa điểm. Không thêm tiền tố `VITE_` vào key REST.
- `GMAIL_PASSWORD` là mật khẩu ứng dụng Gmail. Launcher cũng đọc các biến `SMTP_USER`, `SMTP_APP_PASSWORD` hoặc bộ `SMTP_CLIENT_ID`, `SMTP_CLIENT_SECRET`, `SMTP_REFRESH_TOKEN` nếu đã cấu hình OAuth cho SMTP.
- Launcher dùng **chế độ Gmail**. Google Sign-In là luồng OAuth riêng. Gmail SMTP hoạt động không tự bật nút **Continue with Google**.
- Giữ key, mật khẩu và URL kết nối thật trong cấu hình local. Kiểm tra file được Git bỏ qua bằng `git check-ignore .env` trước khi commit bất kỳ thay đổi nào.

## 3. Tạo database demo và chạy migration

Nếu dùng Docker, cấu hình mẫu bên dưới dùng thông tin kết nối mặc định trong [docker-compose.yml](../../docker-compose.yml). Với PostgreSQL local, tạo database riêng và thay thông tin kết nối tương ứng.

```powershell
docker compose up -d postgres
docker compose exec postgres pg_isready -U vivu
docker compose exec postgres createdb -U vivu vivu_demo

$env:DATABASE_URL = 'postgresql://vivu:vivu@127.0.0.1:55432/vivu_demo'
npm run db:migrate
```

Chỉ chạy `createdb` lần đầu. Chờ `pg_isready` báo đang nhận kết nối trước khi chạy migration. Nếu đổi `POSTGRES_PORT`, sửa cả cổng trong `DATABASE_URL`. Biến PowerShell `DATABASE_URL` phải được đặt trong terminal chạy launcher. Dùng database dành riêng cho demo.

## 4. Import dữ liệu Explore có nguồn

Nhánh demo có sẵn địa điểm mẫu trong frontend. Để có kết quả danh mục thật cho bộ lọc và trang Chi tiết, import snapshot được dùng cho [issue #33](https://github.com/VuxLaan156/ViVu/issues/33). Các lệnh sau chỉ lấy file snapshot, không chuyển nhánh hoặc merge mã tính năng khác.

```powershell
git fetch origin feat/33-source-backed-catalog
$snapshotDir = Join-Path ([System.IO.Path]::GetTempPath()) ('vivu-catalog-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $snapshotDir | Out-Null
$archive = Join-Path $snapshotDir 'catalog.tar'
git archive --format=tar --output=$archive 0f290b7ab501592974cb136b9f81242b2574b64 data/discovery/geoapify.json
tar -xf $archive -C $snapshotDir
$snapshot = Join-Path $snapshotDir 'data/discovery/geoapify.json'
node tools/discovery-demo.cjs import $snapshot
```

Kết quả mong đợi là `Imported 9888 source-backed catalog records.` Dữ liệu có nguồn Geoapify và OpenStreetMap. Với địa điểm thiếu giá, ảnh riêng hoặc thông tin nguyên liệu, giao diện hiển thị trạng thái tương ứng.

## 5. Build và chạy frontend/API

```powershell
npm run build -w @vivu/api
node tools/discovery-demo.cjs start .env
```

Nếu dùng `.env` từ checkout khác, thay `.env` trong lệnh trên bằng đường dẫn tuyệt đối được đặt trong dấu ngoặc kép. Mở [Explore](http://127.0.0.1:5185/#explore). Dừng hai tiến trình bằng `Ctrl+C` trong terminal chạy launcher.

Database mới chưa có tài khoản. Bấm **Sign Up**, nhập địa chỉ email nhận được thư, lấy mã ViVu từ hộp thư rồi hoàn tất đăng ký. Kiểm tra cả thư rác nếu thư chưa xuất hiện. Khi đăng nhập lần đầu, tài khoản là Traveler. Muốn thử onboarding, mở **Profile → Business Profile & Verification**, lưu hồ sơ nháp, rồi bấm **Submit for review**. Trạng thái chuyển sang **Pending review**. Luồng xét duyệt Admin thuộc hạng mục riêng.

## 6. Kiểm thử và xử lý lỗi

| Tình huống | Kiểm tra |
| --- | --- |
| Frontend chạy nhưng Goong không hiện bản đồ | Kiểm tra `VITE_GOONG_MAPTILES_KEY` trong đúng file đưa vào launcher. Khởi động lại Vite sau khi sửa. |
| Bản đồ có nhưng tìm địa điểm Goong thất bại | Kiểm tra `GOONG_API_KEY`, khả năng truy cập dịch vụ Goong và phiên đăng nhập. |
| Bộ lọc không có dữ liệu danh mục | Kiểm tra migration, thông báo import và `DATABASE_URL` của terminal chạy API. |
| Không nhận mã qua Gmail | Kiểm tra địa chỉ người gửi, mật khẩu ứng dụng hoặc thông tin OAuth SMTP. API demo phải chạy ở chế độ Gmail. Kiểm tra thư rác và log API. |
| Cổng `5185`, `3012` hoặc `55432` đang bận | Dừng tiến trình demo cũ nếu đang chạy. Riêng PostgreSQL có thể đổi `POSTGRES_PORT` và cập nhật URL kết nối. |

Để chạy toàn bộ kiểm tra, tạo thêm database test local có tên kết thúc bằng `_test`. Role kết nối test cần quyền `CREATEDB`. Tách database này khỏi `vivu_demo`.

```powershell
docker compose exec postgres createdb -U vivu vivu_test
$env:TEST_DATABASE_URL = 'postgresql://vivu:vivu@127.0.0.1:55432/vivu_test'
$env:AUTH_SECRET = [guid]::NewGuid().ToString('N')
npm run verify
```

Nếu PowerShell trên Windows không có lệnh `python3`, chạy chuỗi tương đương:

```powershell
python tools/validate_docs.py
if ($LASTEXITCODE -eq 0) { npm run lint }
if ($LASTEXITCODE -eq 0) { npm run typecheck }
if ($LASTEXITCODE -eq 0) { npm test }
```

Xem thêm [hướng dẫn database](../database-guide.md) và [kịch bản thuyết trình Sprint 2](sprint-2-review.md).

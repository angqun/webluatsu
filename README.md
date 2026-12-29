# Web trắc nghiệm luật sư

Khung dự án gồm frontend React + Vite và backend FastAPI. Frontend điều hướng bằng React Router; Vite chuyển tiếp đường dẫn `/api` đến backend ở `http://127.0.0.1:8001`.

## Yêu cầu

- Node.js và npm
- Python 3.10 trở lên

## Cấu hình môi trường

Tạo `.env` từ mẫu ở thư mục gốc:

```powershell
Copy-Item .env.example .env
```

Tệp `.env` giữ cấu hình cục bộ và không được commit. SQLite là cơ sở dữ liệu mặc định cho phát triển.

## Chạy backend trên Windows

Mở PowerShell tại thư mục dự án:

```powershell
py -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8001
```

API kiểm tra trạng thái: `http://127.0.0.1:8001/api/health`.

Tạo/cập nhật bảng và seed đề mẫu (chạy tại thư mục gốc, sau khi đã cài dependency backend):

```powershell
python backend\scripts\seed_de1.py
```

Script đọc `backend/data/de1.json`; chạy lại sẽ cập nhật câu theo vị trí thay vì tạo bản ghi trùng. Tệp hiện có 20 câu từ tài liệu nguồn đã cung cấp.

## Chạy frontend trên Windows

Mở một cửa sổ PowerShell khác tại thư mục dự án:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 0.0.0.0 --port 5174
```

Mở `http://localhost:5174`. Frontend gọi `/api/health`; Vite proxy yêu cầu đó đến backend tại `127.0.0.1:8001`.

## Kiểm tra nhanh

- Mở `http://127.0.0.1:8001/api/health`; phản hồi dự kiến là `{"status":"ok"}`.
- Mở trang Vite và xác nhận trạng thái kết nối API hiển thị thành công.

## Chạy test backend

Sau khi đã cài dependency backend, chạy từ thư mục dự án:

```powershell
cd backend
python -m pytest
```

## Đưa ứng dụng lên Internet bằng Render

Repo có `render.yaml` để Render dựng frontend, backend và PostgreSQL trong một dịch vụ cùng domain. Các bước:

1. Đẩy repo lên GitHub.
2. Trên Render chọn **New → Blueprint**, kết nối repo và chọn `render.yaml`.
3. Kiểm tra cấu hình, tạo dịch vụ và mở URL `onrender.com` sau khi deploy hoàn tất.

Lúc khởi động, dịch vụ chạy seed để tạo bảng và nạp 20 câu từ `backend/data/de1.json`. Cấu hình hiện dùng gói PostgreSQL free để xem thử; database free của Render hết hạn sau 30 ngày. Muốn duy trì lâu dài, đổi database sang gói trả phí trong Render trước khi public rộng rãi.

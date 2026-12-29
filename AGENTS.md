# Hướng dẫn cho agent

## Phạm vi dự án

- Đây là ứng dụng web trắc nghiệm luật sư, với `frontend/` dùng React + Vite và `backend/` dùng Python, FastAPI, SQLAlchemy.
- SQLite là cơ sở dữ liệu mặc định khi phát triển cục bộ.
- Trước khi sửa, hãy kiểm tra cấu trúc thực tế và hướng dẫn riêng trong các thư mục liên quan. Tôn trọng yêu cầu của người dùng cho từng việc.

## Quy tắc làm việc

- Chỉ thực hiện đúng phạm vi người dùng yêu cầu trong mỗi lần làm việc. Không tự tiện mở rộng tính năng, thay đổi kiến trúc hoặc sửa phần không liên quan.
- Khi hoàn thành, nêu ngắn gọn những gì đã thay đổi và cách chạy thử phù hợp với thay đổi. Nếu chưa chạy thử, nói rõ điều đó.
- Không tự bịa câu hỏi, đáp án, căn cứ hoặc nội dung pháp luật. Chỉ thêm nội dung trắc nghiệm khi người dùng cung cấp hoặc chỉ rõ nguồn được phép dùng; cần giữ đúng nội dung nguồn và nêu nguồn trong dữ liệu/tài liệu liên quan.
- Giao diện và nội dung hướng tới người dùng phải bằng tiếng Việt, đơn giản, dễ nhìn và nhất quán.

## Bảo mật và dữ liệu

- Khóa bí mật, thông tin xác thực và cấu hình nhạy cảm chỉ được lưu trong biến môi trường qua `.env`; không ghi chúng vào mã nguồn, log, tài liệu hoặc dữ liệu mẫu.
- Luôn duy trì `.env.example` với tên biến cần thiết và giá trị mẫu không nhạy cảm. Không đưa giá trị thật vào tệp này.
- `.env` phải được loại khỏi Git bằng `.gitignore`. Không in hoặc tiết lộ bí mật khi kiểm tra cấu hình.
- Đáp án đúng và nội dung câu hỏi bị khóa không được gửi xuống frontend trước khi backend xác nhận người dùng được phép xem. Không nhúng các dữ liệu đó vào HTML, JavaScript, payload API, dữ liệu khởi tạo hoặc bundle frontend.
- Backend chịu trách nhiệm xác thực người dùng và phân quyền cho mọi API trả câu hỏi, đáp án hoặc nội dung trả phí. Không dựa vào việc ẩn giao diện phía frontend để bảo vệ dữ liệu.
- Quyền Plus chỉ được kích hoạt ở backend sau khi kiểm tra hợp lệ chữ ký IPN. Không tin trạng thái thanh toán do frontend gửi lên; xử lý IPN cần xác minh chữ ký trước khi cập nhật quyền.
- Không ghi nhận dữ liệu thanh toán hay thông tin cá nhân nhạy cảm nhiều hơn mức cần thiết cho yêu cầu.

## Hướng dẫn theo thư mục

- `frontend/`: ứng dụng React + Vite. Gọi backend để lấy dữ liệu được phép hiển thị; không lưu bí mật hoặc dữ liệu đáp án/ câu bị khóa trong mã frontend.
- `backend/`: API FastAPI và lớp dữ liệu SQLAlchemy. Đặt kiểm tra quyền truy cập, kiểm tra chữ ký IPN và kiểm soát dữ liệu trả về tại backend.
- Khi dùng SQLite ở môi trường phát triển, cấu hình đường dẫn qua biến môi trường nếu dự án đã hỗ trợ; không commit cơ sở dữ liệu chứa dữ liệu thật.


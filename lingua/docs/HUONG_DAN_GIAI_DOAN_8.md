# Giai đoạn 8: nhập file và trang Admin

## 1. Cài đặt
1. Chạy `supabase/migrations/008_admin_import.sql` (sau 001 đến 007). Thêm cột email cho người dùng, cột truy vết nguồn nhập, các hàm kiểm tra trùng, quản lý người dùng, xóa theo lần nhập, và kho lưu file gốc `imports` (riêng tư, chỉ Admin).
2. Chạy `npm install` lại vì có thư viện mới: `pdfjs-dist`, `mammoth`, `xlsx`, `papaparse`. Các thư viện này chỉ tải khi vào trang Admin, không làm chậm người học.
3. Trang Quản trị nằm ở menu **Quản trị** (chỉ Admin thấy), gồm đúng 11 mục.

## 2. Quy trình nhập file (mục 8: Tải file)
Tải file (chọn nhiều file cùng lúc) → hệ thống đọc nội dung → tự nhận diện loại dữ liệu → kiểm tra lỗi và trùng lặp → bản xem trước (sửa từng dòng, bỏ chọn dòng không muốn nhập) → bạn bấm **Xác nhận** → lưu và hiện ngay trong module tương ứng. **Chưa có gì được lưu trước bước xác nhận.**

| Loại dữ liệu | Nhập vào | Cách đọc |
|---|---|---|
| Từ vựng | Kho từ vựng | Bảng (XLSX, CSV, bảng trong DOCX, hoặc dòng ngăn cách bằng `\|` hoặc tab) |
| Câu hỏi | Bài tập THPT, HSA, đề thi mới THPT/HSA, bài tập một chuyên đề chính hoặc mở rộng | Bảng, hoặc văn bản (PDF, DOCX, TXT) |
| Bài học | Chuyên đề chính (ghi đè các mục có trong file), chuyên đề mở rộng (tạo mới), lý thuyết HSA | Bảng, hoặc văn bản có nhãn mục |

- **Ghép cột** với Excel/CSV: tự gợi ý theo tiêu đề tiếng Việt hoặc tiếng Anh, bạn chỉnh lại từng cột. Có thể chọn sheet, chọn dòng đầu có phải tiêu đề không. Có file mẫu CSV để tải.
- **Văn bản** (PDF, DOCX, TXT): quy ước “Câu 1.” “A.” “Đáp án: B” “Giải thích:”, bảng đáp án cuối đề, đoạn văn trong `[PASSAGE tiêu đề] … [/PASSAGE]`, bài học theo nhãn “Lý thuyết:”, “Công thức:”... (xem hướng dẫn thu gọn trong trang).
- **Không đoán, không bịa:** câu thiếu đáp án vẫn nhập được (hoặc bỏ qua nếu bạn chọn) nhưng bị đánh dấu `has_official_answer = false`, không tính điểm, người học thấy cảnh báo trước khi làm đề. Thiếu lời giải được báo. Thông tin thiếu không được tự điền, trừ các giá trị mặc định ghi rõ cảnh báo (mức độ Cơ bản, mức quan trọng 2).
- **PDF dạng ảnh scan:** hệ thống không OCR. Nếu không có chữ thì từ chối và giải thích; nếu rất ít chữ thì cảnh báo không nên tin kết quả.
- **Trùng lặp:** kiểm tra trong file và trong hệ thống (từ vựng theo từ + từ loại; câu hỏi theo nội dung; bài học theo chuyên đề hoặc tiêu đề). Mặc định bỏ qua bản trùng, hoặc chọn “Cập nhật bản ghi đã có” (giữ nguyên mã nên không mất tiến độ người học). Câu có đoạn văn và đề thi không kiểm tra trùng theo nội dung câu.
- **Đề thi:** nhập tên, năm, loại, thời gian (phút), thang điểm. **Để trống = chưa cấu hình**, hệ thống không tự đặt.
- Bài học chuyên đề mở rộng và HSA nhập mới ở trạng thái **ẩn** để bạn rà soát (có ô tick để hiện ngay).

## 3. Quản lý và an toàn dữ liệu
- Mỗi lần nhập ghi lại: file, người nhập, thời gian, số bản ghi (mục 10 Lịch sử). File gốc được lưu để tải lại (mục 8).
- **Xóa theo lần nhập:** gỡ toàn bộ nội dung do một file thêm mới. Cảnh báo: xóa từ hoặc câu hỏi cũng xóa dữ liệu học của người dùng gắn với chúng (yêu thích, tiến độ, câu trả lời). Hệ thống luôn khuyên **ẩn thay vì xóa**.
- Cập nhật nội dung (nhập ở chế độ cập nhật, sửa trực tiếp) giữ nguyên mã bản ghi nên **không làm mất tiến độ học tập**.
- **Sao lưu:** tải file JSON toàn bộ nội dung dùng chung (không gồm dữ liệu cá nhân). **Khôi phục:** chỉ thêm hoặc ghi đè theo mã, không xóa gì, có xác nhận. Hãy sao lưu trước mỗi lần nhập lớn.
- **Phân quyền:** mục 9 đổi quyền Admin (không thể tự thu hồi quyền của chính mình). Người dùng thường không thể sửa nội dung dùng chung (RLS).

## 4. Giới hạn cần biết
- Bảng trong PDF khó giữ nguyên cấu trúc; số trang và đầu trang có thể lẫn vào. Luôn xem bản xem trước.
- DOCX: danh sách tự đánh số/chữ của Word, hình ảnh và định dạng đậm/gạch chân không được nhận diện (hệ thống không suy đáp án từ chữ in đậm).
- Đọc file chạy trong trình duyệt của Admin, file rất lớn (hàng chục MB) có thể chậm trên điện thoại. Nên nhập bằng máy tính.
- Tôi chưa chạy thử với file thật của bạn vì môi trường tạo mã không có mạng. Bộ đọc câu hỏi và bài học từ văn bản đã được kiểm tra với dữ liệu mẫu. Các phần còn lại (đọc PDF, DOCX, XLSX và ghi vào Supabase) cần bạn thử bằng một file nhỏ trước, rồi gửi lại lỗi nếu có.

## 5. Danh sách kiểm tra
- [ ] Tài khoản Admin thấy mục Quản trị với 11 mục; tài khoản thường không vào được.
- [ ] Nhập CSV 5 từ thật: xem trước, cố ý bỏ trống nghĩa một dòng (báo lỗi, không nhập), nhập, từ xuất hiện ngay ở trang Từ vựng.
- [ ] Nhập lại cùng file: các từ được báo trùng và bỏ qua.
- [ ] Nhập file TXT câu hỏi có một câu thiếu đáp án: câu được cảnh báo; mở đề thấy cảnh báo “chưa có đáp án”.
- [ ] Nhập file PDF scan: được cảnh báo hoặc từ chối.
- [ ] Mục Lịch sử nhập hiện đúng người, giờ, số lượng; “Xóa dữ liệu đã nhập từ file này” hoạt động.
- [ ] Tải sao lưu, xóa thử một đề, khôi phục, đề quay lại.

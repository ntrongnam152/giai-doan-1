# Giai đoạn 5: module Ôn thi THPT

## 1. Chạy SQL
Chạy `supabase/migrations/005_thpt.sql` (sau 001 đến 004). Tạo hàm `add_question`, `wrong_question_ids`, `module_stats` và nạp **dữ liệu mẫu để kiểm thử**:
- 13 câu luyện tập (đồng nghĩa, trái nghĩa, trắc nghiệm, dạng từ, điền từ, tìm lỗi, hoàn thành câu, viết lại câu, Cloze, đọc hiểu).
- 1 đề "**[MẪU KIỂM THỬ] Đề thử hệ thống, không phải đề thi chính thức**" (5 câu, 10 phút, thang 10) để thử đồng hồ đếm ngược. Đây không phải đề thi thật.
Khi đã có dữ liệu thật, Admin xóa các mục mẫu (đề và đoạn văn có tiền tố "[MẪU]").

## 2. Ba mục của module
1. **Ôn lý thuyết**: liên kết sang kho từ vựng, 21 chuyên đề ngữ pháp và flashcard. Không tạo dữ liệu trùng lặp.
2. **Bài tập**: chọn dạng (hoặc tổng hợp mọi dạng), mức độ, số câu. Câu thuộc cùng đoạn văn được giữ liền nhau. Có "Luyện lại câu sai" (câu mà lần làm gần nhất là sai), thống kê tỷ lệ đúng theo dạng câu, lịch sử và xem lại bài.
3. **Đề thi**: ngân hàng đề, lọc đề luyện tập hoặc thi thử. Đồng hồ đếm ngược và tự nộp khi hết giờ, chuyển câu tự do, danh sách câu chưa trả lời, nộp bài, chấm điểm, đáp án và lời giải, thống kê.

## 3. Cấu trúc đề tùy chỉnh theo từng năm (không cố định)
Mỗi đề trong bảng `mock_exams` tự khai báo:
- `duration_minutes`: để trống thì không đếm ngược (hiển thị "chưa cấu hình").
- `max_score`: để trống thì chỉ hiển thị số câu đúng; có giá trị thì quy điểm = tỷ lệ đúng x thang điểm.
- `config`: ví dụ `{"sections":[{"title":"Phần 1","start":1,"end":10}]}` để hiện tiêu đề phần.
- `year`, `mode` (`practice` hoặc `mock`).
Hệ thống không tự đặt số câu, thời gian hay thang điểm.

## 4. Nút Đoán và "đánh dấu câu hỏi"
Yêu cầu của bạn có cả "Đánh dấu câu hỏi" (mục Đề thi) và nút "Đoán" (không thêm giao diện đánh dấu khác). Tôi dùng **một nút Đoán duy nhất** cho cả hai, để không tạo thêm giao diện đánh dấu thứ hai. Câu đã Đoán được tô màu trên thanh số câu và lưu vào `user_answers.is_guess`. Danh sách ôn các câu Đoán làm ở Giai đoạn 7. Nếu bạn muốn thêm một nút đánh dấu riêng, hãy cho tôi biết.

## 5. Lưu ý
- Đáp án đúng nằm trong dữ liệu gửi về trình duyệt khi làm bài (đủ cho website tự học, không dành cho thi có giám sát).
- Câu không có đáp án hiện "Chưa có đáp án" và không tính điểm.

## 6. Danh sách kiểm tra
- [ ] Bài tập: làm 10 câu tổng hợp, nộp, xem lời giải; kết quả vào lịch sử.
- [ ] Làm cố tình sai vài câu, nộp, bấm "Luyện lại câu sai".
- [ ] Đề mẫu: đồng hồ đếm ngược chạy; để hết giờ để thấy tự nộp.
- [ ] Bật/tắt Đoán, chuyển câu rồi quay lại, trạng thái vẫn giữ; điểm không đổi.
- [ ] "Xem lại" một bài cũ: có câu hỏi, đáp án đã chọn, đáp án đúng, lời giải.
- [ ] Câu Cloze và đọc hiểu hiện đoạn văn phía trên câu hỏi.

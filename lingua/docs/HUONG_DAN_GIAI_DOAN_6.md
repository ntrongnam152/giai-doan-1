# Giai đoạn 6: module Ôn thi HSA

## 1. Chạy SQL
Chạy `supabase/migrations/006_hsa.sql` (sau 001 đến 005). Tạo bảng `hsa_categories`, `hsa_lessons`, nạp 4 chuyên mục, 6 bài lý thuyết có nội dung thật và 12 bài tập ứng dụng (dạng mẫu, Admin có thể xóa hoặc thay; đoạn văn mẫu có tiền tố "[MẪU]").

## 2. Không trùng lặp với THPT
HSA **không** có từ vựng, ngữ pháp hay flashcard riêng: dùng chung kho với toàn website. Chỉ có 4 chuyên mục lý thuyết riêng:
- A. Cấu trúc câu (có bài: so...that, such...that, too...to, enough...to)
- B. Cụm từ (có bài: collocations với make, do, take, have)
- C. Đọc hiểu (có 2 bài: ý chính; đoán nghĩa từ trong ngữ cảnh)
- D. Kỹ năng làm bài (có 2 bài: loại trừ và nhận diện bẫy; quản lý thời gian)
Mỗi bài có 5 phần (giải thích, cách áp dụng, lưu ý, lỗi thường gặp, mẹo làm bài) và ví dụ minh họa. Mỗi chuyên mục mới chỉ có 1 đến 2 bài. Admin thêm bài bằng nút "Thêm bài mới" (bài mới ở trạng thái ẩn đến khi bạn bấm hiện), sửa, sắp xếp, ẩn, xóa. Có thể nhờ tôi soạn thêm theo đợt.

## 3. Bài tập ứng dụng
10 dạng: cấu trúc câu, cụm từ trong ngữ cảnh, điền từ, hoàn thành câu, tìm lỗi sai, đọc hiểu, ý chính, thông tin chi tiết, suy luận, đoán nghĩa từ. Chọn dạng, mức (Cơ bản, Trung bình, Nâng cao), số câu. Chấm tự động, lời giải tiếng Việt, lưu câu sai và lịch sử, "Luyện lại câu sai", thống kê tỷ lệ đúng theo dạng để biết dạng còn yếu. Có nút Đoán.

## 4. Đề thi HSA (không tự tạo đề)
- Ngân hàng đề và bộ làm bài đã sẵn sàng (đồng hồ đếm ngược, đổi câu, nút Đoán, nộp bài, chấm điểm, lời giải), dùng chung với THPT.
- **Không có đề HSA nào được tạo sẵn.** Đề do Admin tải lên ở Giai đoạn 8 (PDF, DOCX, XLSX, CSV), có bản xem trước, chỉnh sửa và xác nhận trước khi nhập.
- Số câu, thời gian và thang điểm không được đặt cứng. Mỗi đề tự khai báo; chưa khai báo thì hiện "chưa cấu hình": không đếm ngược, chỉ hiện số câu đúng.
- Câu thiếu đáp án: màn hình bắt đầu làm bài báo số câu chưa có đáp án chính thức, các câu này không tính điểm. Hệ thống không tự suy ra đáp án.

## 5. Danh sách kiểm tra
- [ ] Mục Ôn thi HSA có 3 tab; tab lý thuyết chỉ có 4 chuyên mục A đến D, kèm liên kết sang từ vựng, ngữ pháp, flashcard.
- [ ] Đọc bài, đánh dấu đã học; tải lại vẫn giữ.
- [ ] Admin thêm một bài mới (ẩn), soạn, bấm hiện; tài khoản thường thấy bài đó.
- [ ] Làm bài tập đọc hiểu: đoạn văn hiện phía trên câu hỏi; nút Đoán hoạt động.
- [ ] Tab Đề thi HSA báo rõ chưa có đề và hướng dẫn Admin tải file.
- [ ] Mục Thống kê trong tab bài tập có dữ liệu sau khi làm bài.

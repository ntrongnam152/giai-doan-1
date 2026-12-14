# Giai đoạn 3: ngữ pháp (21 chuyên đề chính + chuyên đề mở rộng)

## 1. Chạy SQL
Chạy `supabase/migrations/003_grammar.sql` trong SQL Editor (sau 001, 002). File an toàn khi chạy lại.

## 2. Nội dung đã có
- 21 chuyên đề chính đã có tên và thứ tự đúng danh sách của bạn.
- **Chỉ 3 chuyên đề có nội dung thật kèm 5 bài tập mỗi chuyên đề**: 1 (Các thì hiện tại), 7 (Câu điều kiện và câu ước), 8 (Câu bị động). Dùng để kiểm thử và làm mẫu chất lượng.
- **18 chuyên đề còn lại chưa có nội dung** và giao diện ghi rõ "Chưa có nội dung bài học". Tôi không tạo nội dung giả hay sơ sài để lấp chỗ. Có 3 cách bổ sung:
  1. Admin mở chuyên đề, bấm "Chỉnh sửa nội dung bài học" và nhập trực tiếp.
  2. Nhập bằng file ở trang Admin (Giai đoạn 8).
  3. Nhờ tôi soạn tiếp theo từng đợt (mỗi đợt vài chuyên đề, dạng file SQL như file 003) để bạn rà soát rồi chạy.

## 3. Cách hoạt động
- Mỗi chuyên đề có 7 mục lý thuyết (lý thuyết, công thức, cách sử dụng, dấu hiệu nhận biết, trường hợp đặc biệt, lỗi thường gặp, mẹo làm bài) và các ví dụ có dịch nghĩa. Mục nào để trống thì không hiện.
- Bài tập: lọc theo mức Cơ bản, Trung bình, Nâng cao, hoặc "Bài tập tổng hợp" (trộn mọi mức), và theo dạng (trắc nghiệm, điền từ, viết lại câu, tìm lỗi sai). Chấm tự động, có lời giải tiếng Việt, lưu câu sai và lịch sử làm bài.
- Dạng điền từ và viết lại câu: đáp án chấp nhận nhiều cách viết, phân cách bằng dấu `|` trong cột `answer_text`. Hệ thống bỏ qua khác biệt hoa thường, khoảng trắng và dấu chấm cuối câu.
- Câu không có đáp án sẽ hiện "Chưa có đáp án" và không tính điểm.
- Nút **Đoán** cạnh số câu: bật/tắt trước khi nộp, giữ khi chuyển câu, không đổi điểm. Khi nộp, trạng thái được lưu ở `user_answers.is_guess`. Danh sách ôn tập các câu Đoán được dựng ở Giai đoạn 7.
- Tiến độ chuyên đề: 30% khi đã đánh dấu học lý thuyết, 70% theo tỷ lệ câu đã làm đúng. Chuyên đề chưa có bài tập: 100% khi đã học lý thuyết.

## 4. Chuyên đề mở rộng (tách riêng với 21 chuyên đề chính)
Admin có thể thêm, sửa nội dung, đổi thứ tự, ẩn/hiện, xóa. Chuyên đề mới tạo ở trạng thái **ẩn** để soạn xong rồi mới hiện. Người dùng có thể tìm kiếm và lọc theo phân loại. Dữ liệu nằm trong bảng `extended_grammar_topics`, không đụng đến 21 chuyên đề chính và không cần triển khai lại website.
Bài tập cho chuyên đề mở rộng nhập bằng file ở Giai đoạn 8 (bảng `questions` cột `extended_topic_id`).

## 5. Danh sách kiểm tra
- [ ] Mục Ngữ pháp có hai tab riêng: 21 chuyên đề chính và Chuyên đề mở rộng.
- [ ] Đủ 21 chuyên đề đúng thứ tự; 3 chuyên đề có nội dung mở được.
- [ ] Làm bài chuyên đề 8: chọn đáp án, bật/tắt nút Đoán, chuyển câu, nộp bài, xem lời giải.
- [ ] Sau khi nộp, tiến độ chuyên đề tăng; tải lại trang vẫn giữ.
- [ ] Tài khoản Admin thêm một chuyên đề mở rộng, soạn nội dung, bấm hiện; tài khoản thường thấy nó.
- [ ] Tài khoản thường không thấy nút chỉnh sửa và không sửa được dữ liệu.

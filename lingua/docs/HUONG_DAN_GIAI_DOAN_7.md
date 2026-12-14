# Giai đoạn 7: nút Đoán, chuỗi học tập, khôi phục chuỗi

## 1. Chạy SQL
Chạy `supabase/migrations/007_streak_guess.sql` (sau 001 đến 006). File này **thay đổi cách ghi hoạt động học** nên hãy cập nhật cả mã nguồn trong zip này (client không còn ghi trực tiếp vào `study_sessions`).

## 2. Nút Đoán
- Một nút nhỏ "Đoán" cạnh số thứ tự câu, có trong mọi bài tập và đề (ngữ pháp, THPT, HSA). Không có mục, bảng chọn hay cửa sổ phụ.
- Bấm để đánh dấu, bấm lại để bỏ. Bật/tắt tự do trước khi nộp. Trạng thái giữ khi chuyển câu. Câu đã Đoán được tô màu trên thanh số câu.
- Không đổi điểm. Sau khi nộp, mọi câu Đoán được lưu (`user_answers.is_guess`) bất kể đúng hay sai.
- Danh sách **Câu đã đánh dấu Đoán** nằm trong tab Bài tập của THPT và của HSA: mỗi câu hiển thị câu hỏi, đáp án đã chọn, đáp án đúng, lời giải; có nút "Luyện lại các câu Đoán". Mỗi câu hiện theo lần Đoán gần nhất. Câu sai vẫn nằm trong danh sách "Luyện lại câu sai" như bình thường.

## 3. Chuỗi học tập (múi giờ Việt Nam UTC+7, tính ở máy chủ)
- Hoạt động hợp lệ: đánh dấu đã học một từ, ôn một thẻ flashcard, nộp một bài tập hoặc đề, đánh dấu đã học một bài ngữ pháp hoặc bài HSA. Mỗi hoạt động (cùng loại và cùng nội dung) chỉ tính một lần mỗi ngày.
- Có hoạt động trong ngày: giữ hoặc tăng chuỗi thêm 1. Hết ngày mà không học: chuỗi về 0; học lại hôm sau thì bắt đầu từ 1. Không tự giữ chuỗi cũ.
- Việc "về 0" được máy chủ chốt khi bạn mở ứng dụng hoặc khi có hoạt động tiếp theo; kết quả hiển thị giống hệt nhau.
- 🔥 và số ngày hiện cạnh tiêu đề (xám khi hôm nay chưa học). Trang Tài khoản có chuỗi hiện tại, dài nhất, lịch tháng và lịch sử khôi phục. Trang Tổng quan nhắc khi có chuỗi có thể khôi phục.

## 4. Khôi phục chuỗi
- Mỗi tháng 2 lượt mặc định. Nếu tháng trước bạn có hoạt động **mọi ngày trong tháng**, tháng này được thưởng thêm 1 lượt. Tối đa 3 lượt/tháng, lượt chưa dùng không chuyển sang tháng sau, thưởng không cộng dồn. Hạn mức tháng mới được tính lại theo tháng trước.
- Có thông báo xác nhận trước khi dùng lượt, và hiển thị số lượt còn lại.
- Khôi phục lấy lại chuỗi cũ, **không cộng thêm ngày bị bỏ lỡ**. Nếu hôm nay bạn đã học lại, chuỗi mới = chuỗi cũ + số ngày đã học lại.
- Mỗi lần gián đoạn chỉ dùng được 1 lượt (có ràng buộc duy nhất trong cơ sở dữ liệu).
- **Quyết định tôi đưa ra vì yêu cầu chưa nêu thời hạn:** chỉ khôi phục được lần gián đoạn gần nhất và chỉ trong ngày ngay sau ngày bỏ lỡ. Bỏ lỡ từ 2 ngày trở lên thì không khôi phục được. Nếu bạn muốn thời hạn khác, cho tôi biết.

## 5. Chống gian lận: đã làm và giới hạn
Đã làm: client không còn ghi trực tiếp vào bảng hoạt động; chỉ hàm máy chủ `log_activity` ghi và chỉ khi có bằng chứng trong dữ liệu của chính người dùng; chuỗi, hạn mức, thưởng và khôi phục đều do hàm máy chủ tính; client chỉ đọc. Ôn flashcard ghi bởi hàm `review_card` phía máy chủ.
Giới hạn: bằng chứng vẫn dựa trên dữ liệu học của người dùng (ví dụ đánh dấu một từ là đã học), mà người dùng có kiến thức kỹ thuật có thể ghi trực tiếp qua API để lách. Chống triệt để cần chuyển mọi thao tác học sang hàm máy chủ. Với website tự học, mức hiện tại ngăn gian lận thông thường nhưng không phải tuyệt đối.

## 6. Danh sách kiểm tra
- [ ] Đánh dấu đã học một từ: 🔥 chuyển sang màu cam, chuỗi hiện 1.
- [ ] Hôm sau học tiếp: chuỗi 2. (Để thử nhanh, Admin có thể sửa `last_active_date` trong bảng `user_streaks` lùi 1 ngày.)
- [ ] Giả lập bỏ lỡ: lùi `last_active_date` 2 ngày, mở app: chuỗi về 0, hiện nút khôi phục và số lượt.
- [ ] Bấm khôi phục: có hộp xác nhận; sau khi dùng số lượt giảm 1; không dùng được lần thứ hai cho cùng lần gián đoạn.
- [ ] Làm một bài, bấm Đoán vài câu, nộp: câu Đoán xuất hiện trong danh sách Đoán, điểm không đổi.

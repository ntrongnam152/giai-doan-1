# Giai đoạn 4: flashcard và ôn tập (Spaced Repetition)

## 1. Chạy SQL
Chạy `supabase/migrations/004_flashcards.sql` (sau 001, 002, 003). Tạo 3 hàm: `review_card`, `new_cards`, `flashcard_summary`.

## 2. Cách hoạt động
- Mỗi lần người học chọn **Chưa nhớ / Khó nhớ / Đã nhớ**, trình duyệt gọi `review_card`. Máy chủ tự tính lịch ôn tiếp theo, trình duyệt không tự đặt được ngày ôn.
  - **Chưa nhớ**: ôn lại sau 10 phút, đặt lại chu kỳ, từ được tính vào "hay trả lời sai". Trong phiên, thẻ quay lại cuối hàng đợi (tối đa 2 lần).
  - **Khó nhớ**: chu kỳ tăng chậm (nhân 1,2, tối thiểu 1 ngày), thẻ xuất hiện dày hơn.
  - **Đã nhớ**: chu kỳ 1 ngày, rồi 3 ngày, rồi nhân hệ số dễ (tối đa 3,0). Từ được đánh dấu "đã học".
- Thẻ mới chỉ được tạo khi người học ôn lần đầu. Từ mới ưu tiên mức quan trọng cao, cấp B1–B2 trước.
- Mỗi lần ôn ghi vào `review_schedule` (lịch sử), `vocab_stats` (đúng/sai), `study_sessions`.
- Các mục: Ôn tập hằng ngày (thẻ đến hạn + từ mới, chọn số từ mới và cấp độ), Từ yêu thích, Từ hay trả lời sai, Danh sách từ cá nhân, Lịch sử ôn tập.
- Tiến độ và lịch ôn lưu trên tài khoản, đồng bộ các thiết bị. Trang Tổng quan đã hiện số thẻ đến hạn thật.
- "Hôm nay" tính theo giờ Việt Nam (UTC+7).

## 3. Danh sách kiểm tra
- [ ] Đã nhập từ vựng thật (Giai đoạn 2) để có thẻ.
- [ ] Ôn tập hằng ngày: lật thẻ, nghe phát âm, chọn 3 mức đánh giá.
- [ ] Chọn "Chưa nhớ" thì từ xuất hiện lại sau trong cùng phiên và vào bộ "Từ hay trả lời sai".
- [ ] Thoát giữa chừng rồi vào lại: các thẻ đã ôn không bị tính lại là mới.
- [ ] Lịch sử ôn tập hiện đúng đánh giá và ngày ôn tiếp theo.
- [ ] Mở trên thiết bị khác thấy cùng số thẻ đến hạn.

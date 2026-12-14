# Giai đoạn 2: cơ sở dữ liệu và hệ thống từ vựng

## 1. Chạy SQL
Trong Supabase → SQL Editor, chạy `supabase/migrations/002_schema_vocabulary.sql` (sau khi đã chạy 001). File an toàn khi chạy lại.
File này tạo toàn bộ bảng của dự án, RLS, 16 chủ đề từ vựng, đúng 21 chuyên đề ngữ pháp (chỉ tên, chưa có nội dung) và hàm `search_vocabulary`.

## 2. Ý nghĩa các bảng
- **Dùng chung** (mọi người đọc, chỉ Admin ghi): vocabulary, vocabulary_topics, grammar_topics, grammar_lessons, extended_grammar_topics, passages, mock_exams, questions, question_options.
- **Cá nhân** (chỉ chủ sở hữu): user_favorites, user_word_lists, user_word_list_items, user_progress, vocab_stats, flashcards, review_schedule, study_sessions, exam_results, user_answers.
- **Chỉ Admin**: uploaded_files, imported_data, import_logs.
- `flashcards` lưu trạng thái ôn tập hiện tại của từng thẻ; `review_schedule` lưu nhật ký mỗi lần ôn.
- `questions.has_official_answer = false` nghĩa là file nhập không có đáp án, không được coi là đáp án chính thức.
- Cập nhật nội dung dùng chung không đụng vào bảng cá nhân, nên không mất tiến độ người học.

## 3. Nhập từ vựng thật (tạm thời, trước khi có trang Admin ở Giai đoạn 8)
1. Chuẩn bị CSV theo cột trong `docs/mau_nhap_tu_vung.csv`.
2. Supabase → Table Editor → `vocabulary` → **Insert → Import data from CSV**.
3. Quy ước cột:
   - `level`: A2, B1, B2 hoặc C1.
   - `topic_slug`: education, environment, technology, health, society, culture, family, work-career, science, economy, globalization, transportation, tourism, communication, community, other.
   - `importance`: 3 = rất hay gặp trong thi, 2 = thường gặp, 1 = mở rộng.
   - Cột dạng danh sách (synonyms, antonyms, collocations, phrasal_verbs) viết theo kiểu `{big,large,huge}`; để trống nếu không có.
   - Mỗi cặp (từ, từ loại) chỉ được xuất hiện một lần.
4. Nếu CSV lỗi, Supabase báo dòng sai. Sửa file rồi nhập lại.

## 4. Kiểm tra Giai đoạn 2
- [ ] Trang Từ vựng báo "Kho từ vựng đang trống" khi chưa nhập dữ liệu (không hiện từ giả).
- [ ] Sau khi nhập vài từ thật: tìm kiếm, lọc cấp độ, chủ đề, từ loại, mức quan trọng, trạng thái.
- [ ] Nút loa phát âm (dùng `audio_url` nếu có, nếu không dùng giọng đọc của thiết bị).
- [ ] Yêu thích, đánh dấu đã học, tạo danh sách, thêm từ vào danh sách, lọc theo danh sách.
- [ ] Tab Lịch sử ghi các từ đã đánh dấu đã học.
- [ ] Đăng nhập thiết bị khác thấy cùng trạng thái.
- [ ] Tài khoản thường không sửa được bảng `vocabulary` (thử trong SQL Editor với vai trò user).

## Chưa có ở giai đoạn này
- "Từ hay trả lời sai" cần dữ liệu từ flashcard và bài tập (Giai đoạn 4 và 5), hiện lọc sẽ trống.
- Nhập file qua giao diện Admin (Giai đoạn 8).

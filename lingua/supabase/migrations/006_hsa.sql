-- Giai đoạn 6: module Ôn thi HSA
-- HSA dùng chung từ vựng, 21 chuyên đề ngữ pháp, flashcard, bộ làm bài và ngân hàng đề với THPT.
-- Chỉ thêm MỚI: 4 chuyên mục lý thuyết riêng của HSA.

alter table public.user_progress drop constraint if exists user_progress_item_type_check;
alter table public.user_progress add constraint user_progress_item_type_check
  check (item_type in ('vocab','grammar_topic','extended_topic','hsa_lesson'));

create table if not exists public.hsa_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('A','B','C','D')),
  name_vi text not null, description text, sort_order int not null default 0
);
create table if not exists public.hsa_lessons (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.hsa_categories(id) on delete cascade,
  title text not null, sort_order int not null default 0,
  explanation text, application text, notes text, common_errors text, tips text,
  examples jsonb not null default '[]'::jsonb,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists hsa_lessons_cat_idx on public.hsa_lessons(category_id, sort_order);

alter table public.hsa_categories enable row level security;
alter table public.hsa_lessons enable row level security;
drop policy if exists hsa_categories_read on public.hsa_categories;
drop policy if exists hsa_categories_admin on public.hsa_categories;
create policy hsa_categories_read on public.hsa_categories for select to authenticated using (true);
create policy hsa_categories_admin on public.hsa_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists hsa_lessons_read on public.hsa_lessons;
drop policy if exists hsa_lessons_admin on public.hsa_lessons;
create policy hsa_lessons_read on public.hsa_lessons for select to authenticated using (not is_hidden or public.is_admin());
create policy hsa_lessons_admin on public.hsa_lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.hsa_categories (code, name_vi, description, sort_order) values
 ('A','Cấu trúc câu','Các dạng cấu trúc câu thường gặp, cách sử dụng và vận dụng vào bài tập.',1),
 ('B','Cụm từ','Idioms, collocations, phrasal verbs và cách dùng trong ngữ cảnh.',2),
 ('C','Đọc hiểu','Đọc nhanh, xác định ý chính, tìm thông tin chi tiết, suy luận, đoán nghĩa từ ngữ cảnh.',3),
 ('D','Kỹ năng làm bài','Phân tích câu hỏi, loại trừ phương án, nhận diện bẫy, quản lý thời gian.',4)
on conflict (code) do nothing;

-- ============ Bài lý thuyết mẫu có nội dung thật (mỗi chuyên mục có ít nhất 1 bài) ============
insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Cấu trúc chỉ kết quả: so...that, such...that, too...to, enough...to', 1,
$t$Nhóm cấu trúc này diễn tả mức độ và kết quả.
- so + tính từ/trạng từ + that + mệnh đề: quá ... đến nỗi mà ...
- such + (a/an) + tính từ + danh từ + that + mệnh đề: một ... đến nỗi mà ...
- too + tính từ/trạng từ + (for sb) + to V: quá ... không thể ...
- tính từ/trạng từ + enough + (for sb) + to V: đủ ... để ...$t$,
$t$1) Xác định quan hệ nguyên nhân và kết quả giữa hai vế câu.
2) Nhìn ngay sau chỗ trống: có tính từ đứng một mình thì dùng so; có (a/an) + tính từ + danh từ thì dùng such.
3) Khi viết lại câu: "The test was so difficult that I couldn't finish it" = "The test was too difficult for me to finish".$t$,
$t$- Too ... to mang nghĩa phủ định, không thêm not.
- Enough đứng sau tính từ/trạng từ, nhưng đứng trước danh từ (enough money).
- Với such, danh từ số nhiều hoặc không đếm được thì bỏ a/an: such good students.$t$,
$t$- It was so a difficult test. → It was such a difficult test.
- He is too tired to not walk. → He is too tired to walk.
- She is enough old to vote. → She is old enough to vote.$t$,
$t$Nhìn thành phần ngay sau từ cần điền: tính từ → so; (a/an) + tính từ + danh từ → such. Gặp "quá ... không thể" thì nghĩ ngay đến too ... to.$t$,
$t$[{"en":"The test was so difficult that many students failed.","vi":"Bài kiểm tra khó đến nỗi nhiều học sinh trượt."},{"en":"It was such a difficult test that many students failed.","vi":"Đó là một bài kiểm tra khó đến nỗi nhiều học sinh trượt."},{"en":"He is too young to drive.","vi":"Cậu ấy còn quá nhỏ để lái xe."},{"en":"She is old enough to vote.","vi":"Cô ấy đủ tuổi để đi bầu."}]$t$::jsonb
from public.hsa_categories c where c.code = 'A'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title like 'Cấu trúc chỉ kết quả%');

insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Collocations với make, do, take, have', 1,
$t$Collocation là cách kết hợp từ tự nhiên mà người bản ngữ quen dùng. Cùng một nghĩa tiếng Việt, nhưng tiếng Anh chỉ chọn một động từ đi kèm.
- make: make a decision, make progress, make an effort, make a mistake, make a plan.
- do: do homework, do research, do harm, do business, do the shopping.
- take: take part in, take place, take care of, take advantage of, take a break.
- have: have a look, have a chance, have a rest, have a conversation.$t$,
$t$Khi gặp chỗ trống trước một danh từ, hãy hỏi: danh từ này thường đi với động từ nào? Học theo cụm hoàn chỉnh, đặt vào câu của riêng mình, và thêm cụm vào danh sách từ cá nhân để ôn bằng flashcard.$t$,
$t$Không dịch từng từ. Một số cụm có nghĩa khác khi đổi động từ: make a difference (tạo ra sự khác biệt), do good (có ích).$t$,
$t$- do a mistake → make a mistake.
- make homework → do homework.
- make part in → take part in.$t$,
$t$Học theo nhóm động từ, mỗi lần 5 đến 8 cụm. Khi làm bài, thử đọc to cụm đầy đủ trong đầu: nghe "tự nhiên" thường là đáp án đúng.$t$,
$t$[{"en":"She made an effort to finish the project on time.","vi":"Cô ấy đã nỗ lực hoàn thành dự án đúng hạn."},{"en":"The meeting will take place at nine o'clock.","vi":"Cuộc họp sẽ diễn ra lúc chín giờ."},{"en":"I do my homework every evening.","vi":"Tối nào tôi cũng làm bài tập về nhà."}]$t$::jsonb
from public.hsa_categories c where c.code = 'B'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title like 'Collocations với make%');

insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Xác định ý chính của đoạn văn', 1,
$t$Ý chính (main idea) là thông điệp bao trùm cả đoạn, không phải một chi tiết riêng lẻ. Câu chủ đề thường nằm ở câu đầu hoặc câu cuối, các câu còn lại giải thích hoặc minh họa cho nó.$t$,
$t$1) Đọc câu đầu và câu cuối của đoạn.
2) Tự hỏi: các câu còn lại cùng nói về điều gì?
3) Chọn đáp án bao quát đủ nội dung: không quá hẹp (chỉ một chi tiết) và không quá rộng (vượt ngoài đoạn).
4) Gặp từ nối đối lập (however, but), ý chính thường gồm cả hai vế.$t$,
$t$Ý chính viết gọn thường chính là tiêu đề hay nhất của đoạn.$t$,
$t$- Chọn chi tiết được nhắc nhiều lần nhưng chỉ là một phần của đoạn.
- Chọn đáp án đúng theo kiến thức bên ngoài nhưng không có trong bài.$t$,
$t$Gạch chân từ khóa lặp lại. Nghi ngờ đáp án chứa từ tuyệt đối (always, never, all) nếu đoạn văn không nói vậy.$t$,
$t$[{"en":"Remote work saves commuting time, but it can make workers feel isolated.","vi":"Làm việc từ xa tiết kiệm thời gian đi lại nhưng có thể khiến người lao động cảm thấy cô lập. Ý chính: làm việc từ xa có cả ưu điểm và nhược điểm."}]$t$::jsonb
from public.hsa_categories c where c.code = 'C'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title = 'Xác định ý chính của đoạn văn');

insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Đoán nghĩa từ trong ngữ cảnh', 2,
$t$Khi gặp từ lạ, không cần biết nghĩa chính xác. Hãy dựa vào các manh mối xung quanh để đoán nghĩa gần đúng.
Các manh mối thường gặp: định nghĩa đi kèm (that is, which means), đồng nghĩa hoặc trái nghĩa (however, but, similarly), ví dụ minh họa (such as, for example), và từ loại của từ đó trong câu.$t$,
$t$1) Đọc cả câu chứa từ lạ và câu trước, câu sau.
2) Xác định từ loại (danh từ, động từ, tính từ).
3) Tìm manh mối trong ngữ cảnh.
4) Thay từng đáp án vào vị trí của từ, đọc lại xem câu có hợp nghĩa không.$t$,
$t$Một từ có thể có nhiều nghĩa. Đề thường hỏi nghĩa trong đoạn này, không phải nghĩa quen thuộc nhất của từ.$t$,
$t$Chọn đáp án có nghĩa quen thuộc của từ nhưng không hợp với câu.$t$,
$t$Gặp từ nối đối lập (but, however), từ lạ thường mang nghĩa ngược với vế còn lại.$t$,
$t$[{"en":"The scientist's findings were controversial; many experts disagreed with them.","vi":"Phát hiện của nhà khoa học gây tranh cãi vì nhiều chuyên gia không đồng tình. Controversial nghĩa là gây tranh cãi."}]$t$::jsonb
from public.hsa_categories c where c.code = 'C'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title = 'Đoán nghĩa từ trong ngữ cảnh');

insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Loại trừ phương án và nhận diện bẫy', 1,
$t$Loại trừ là cách làm trắc nghiệm hiệu quả khi chưa chắc đáp án. Các bẫy thường gặp:
- Từ xuất hiện trong bài nhưng được dùng với ý khác.
- Đáp án đúng một phần nhưng thiếu hoặc thừa ý.
- Dùng từ tuyệt đối (always, never, all, only) trong khi bài không khẳng định chắc chắn.
- Đảo ngược ý của bài.$t$,
$t$1) Đọc kỹ câu hỏi, gạch chân từ khóa (NOT, EXCEPT, mainly, closest).
2) Loại các phương án sai rõ ràng: sai ngữ pháp, sai nghĩa, ngoài văn bản.
3) So sánh các phương án còn lại với bằng chứng trong bài.
4) Nếu vẫn phân vân, dùng nút Đoán để đánh dấu và quay lại sau.$t$,
$t$Một đáp án nghe hợp lý nhưng không có bằng chứng trong bài thì không phải đáp án đúng.$t$,
$t$Bỏ sót chữ NOT hoặc EXCEPT trong câu hỏi, dẫn đến chọn ngược.$t$,
$t$Tìm bằng chứng trong bài cho đáp án mình chọn. Nếu không chỉ ra được câu nào ủng hộ, hãy cân nhắc lại.$t$,
$t$[]$t$::jsonb
from public.hsa_categories c where c.code = 'D'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title = 'Loại trừ phương án và nhận diện bẫy');

insert into public.hsa_lessons (category_id, title, sort_order, explanation, application, notes, common_errors, tips, examples)
select c.id, 'Quản lý thời gian khi làm bài', 2,
$t$Quản lý thời gian là chia đều sức cho tất cả các câu. Website không đặt sẵn thời gian hay số câu của kỳ thi HSA. Hãy dùng thông tin trong đề bạn đang luyện (hiển thị ở màn hình bắt đầu làm bài) để tự lập kế hoạch.$t$,
$t$1) Lấy tổng thời gian chia cho số câu để biết thời gian trung bình mỗi câu.
2) Làm câu dễ trước, câu khó đánh dấu bằng nút Đoán rồi quay lại.
3) Với đọc hiểu, đọc câu hỏi trước rồi mới đọc bài để tìm thông tin.
4) Chừa vài phút cuối để rà soát các câu chưa trả lời (thanh số câu cho biết còn bao nhiêu câu trống).$t$,
$t$Một câu mất quá nhiều thời gian thì nên bỏ qua tạm thời.$t$,
$t$Dành quá nhiều thời gian cho một câu khó và không còn thời gian cho các câu dễ phía sau.$t$,
$t$Luyện với đồng hồ đếm ngược ở mục Đề thi để quen nhịp độ.$t$,
$t$[]$t$::jsonb
from public.hsa_categories c where c.code = 'D'
  and not exists (select 1 from public.hsa_lessons l where l.category_id = c.id and l.title = 'Quản lý thời gian khi làm bài');

-- ============ Bài tập ứng dụng HSA (mẫu, Admin có thể xóa/thay) ============
do $$
declare p1 uuid;
begin
  if exists (select 1 from questions where module = 'hsa' and stem like 'The exam was ______ difficult%') then return; end if;

  perform add_question('hsa','structure','basic','The exam was ______ difficult that half of the class failed.',null,'So + tính từ + that + mệnh đề.',
    '[{"l":"A","t":"so"},{"l":"B","t":"such"},{"l":"C","t":"too"},{"l":"D","t":"very"}]','A');
  perform add_question('hsa','structure','medium','It was ______ a boring film that we left early.',null,'Such + a/an + tính từ + danh từ + that.',
    '[{"l":"A","t":"so"},{"l":"B","t":"such"},{"l":"C","t":"too"},{"l":"D","t":"very"}]','B');
  perform add_question('hsa','structure','medium','He is ______ young to get a driving licence.',null,'Too + tính từ + to V: quá ... không thể.',
    '[{"l":"A","t":"too"},{"l":"B","t":"so"},{"l":"C","t":"enough"},{"l":"D","t":"very"}]','A');
  perform add_question('hsa','phrase','basic','She decided to ______ part in the volunteer programme.',null,'Collocation: take part in (tham gia).',
    '[{"l":"A","t":"take"},{"l":"B","t":"make"},{"l":"C","t":"do"},{"l":"D","t":"have"}]','A');
  perform add_question('hsa','phrase','medium','You should ______ an effort to finish the project on time.',null,'Collocation: make an effort (nỗ lực).',
    '[{"l":"A","t":"do"},{"l":"B","t":"make"},{"l":"C","t":"take"},{"l":"D","t":"have"}]','B');
  perform add_question('hsa','fill','medium','The meeting will ______ place in the main hall at 9 a.m.','take','Collocation: take place (diễn ra).');
  perform add_question('hsa','error','medium','He made his homework before going out.',null,'Collocation đúng là do homework, không phải make homework.',
    '[{"l":"A","t":"made"},{"l":"B","t":"his homework"},{"l":"C","t":"before"},{"l":"D","t":"going out"}]','A');
  perform add_question('hsa','sentence_completion','advanced','Not only ______ the exam, but she also won a scholarship.',null,'Not only đứng đầu câu thì đảo trợ động từ lên trước chủ ngữ: did she pass.',
    '[{"l":"A","t":"she passed"},{"l":"B","t":"did she pass"},{"l":"C","t":"she did pass"},{"l":"D","t":"passed she"}]','B');

  insert into passages (title, body) values ('[MẪU] Remote work',
   'Remote work has become common in many industries. Employees save time and money because they do not need to commute, and many report a better work-life balance. However, some workers feel isolated from their colleagues, and managers often find it harder to monitor progress. Companies are therefore experimenting with hybrid models that combine home and office work.') returning id into p1;
  perform add_question('hsa','main_idea','medium','What is the main idea of the passage?',null,'Đoạn văn nêu cả lợi ích lẫn hạn chế của làm việc từ xa, dẫn đến mô hình kết hợp.',
    '[{"l":"A","t":"Remote work is illegal in many countries."},{"l":"B","t":"Remote work has both advantages and drawbacks, leading to hybrid models."},{"l":"C","t":"Managers prefer remote work."},{"l":"D","t":"Commuting is enjoyable."}]','B',p1);
  perform add_question('hsa','detail','basic','According to the passage, what is one benefit of remote work?',null,'Bài nêu nhân viên tiết kiệm thời gian và tiền vì không phải đi lại.',
    '[{"l":"A","t":"Employees save time and money."},{"l":"B","t":"Workers always feel connected."},{"l":"C","t":"Managers monitor progress more easily."},{"l":"D","t":"Offices become larger."}]','A',p1);
  perform add_question('hsa','inference','advanced','It can be inferred that hybrid models are intended to ______.',null,'Mô hình kết hợp nhằm cân bằng lợi ích và hạn chế của hai cách làm việc.',
    '[{"l":"A","t":"eliminate offices completely"},{"l":"B","t":"balance the benefits and problems of both ways of working"},{"l":"C","t":"increase commuting time"},{"l":"D","t":"replace managers"}]','B',p1);
  perform add_question('hsa','context_meaning','medium','The word "monitor" in the passage is closest in meaning to ______.',null,'Monitor progress là theo dõi tiến độ, gần nghĩa với observe.',
    '[{"l":"A","t":"ignore"},{"l":"B","t":"observe"},{"l":"C","t":"reward"},{"l":"D","t":"replace"}]','B',p1);
end $$;

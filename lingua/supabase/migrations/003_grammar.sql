-- Giai đoạn 3: ngữ pháp (21 chuyên đề chính + chuyên đề mở rộng)
alter table public.extended_grammar_topics add column if not exists signs text;
alter table public.extended_grammar_topics add column if not exists special_cases text;

-- Tiến độ từng chuyên đề: 30% đã học lý thuyết + 70% theo tỷ lệ câu bài tập đã làm đúng
-- (chuyên đề chưa có bài tập: 100% khi đã học lý thuyết)
create or replace function public.grammar_progress()
returns table (scope text, topic_id uuid, total_q int, correct_q int, lesson_read boolean)
language sql stable security invoker set search_path = public as $$
  select 'main'::text, t.id,
    (select count(*)::int from questions q where q.grammar_topic_id = t.id and not q.is_hidden),
    (select count(distinct a.question_id)::int from user_answers a join questions q on q.id = a.question_id
       where q.grammar_topic_id = t.id and a.user_id = auth.uid() and a.is_correct),
    exists(select 1 from user_progress p where p.user_id = auth.uid() and p.item_type = 'grammar_topic'
       and p.item_id = t.id and p.status = 'learned')
  from grammar_topics t where not t.is_hidden or is_admin()
  union all
  select 'ext'::text, e.id,
    (select count(*)::int from questions q where q.extended_topic_id = e.id and not q.is_hidden),
    (select count(distinct a.question_id)::int from user_answers a join questions q on q.id = a.question_id
       where q.extended_topic_id = e.id and a.user_id = auth.uid() and a.is_correct),
    exists(select 1 from user_progress p where p.user_id = auth.uid() and p.item_type = 'extended_topic'
       and p.item_id = e.id and p.status = 'learned')
  from extended_grammar_topics e where not e.is_hidden or is_admin();
$$;

-- Hàm hỗ trợ nạp bài tập mẫu (xóa ở cuối file)
create or replace function public.seed_q(p_slug text, p_kind text, p_diff text, p_stem text, p_answer text,
                                         p_expl text, p_opts jsonb default null, p_correct text default null)
returns void language plpgsql as $$
declare tid uuid; qid uuid; o jsonb;
begin
  select id into tid from public.grammar_topics where slug = p_slug;
  if tid is null or exists(select 1 from public.questions where grammar_topic_id = tid and stem = p_stem) then return; end if;
  insert into public.questions (module, kind, difficulty, stem, answer_text, explanation_vi, has_official_answer, grammar_topic_id)
  values ('grammar', p_kind, p_diff, p_stem, p_answer, p_expl, true, tid) returning id into qid;
  if p_opts is not null then
    for o in select * from jsonb_array_elements(p_opts) loop
      insert into public.question_options (question_id, label, body, is_correct)
      values (qid, o->>'l', o->>'t', (o->>'l') = p_correct);
    end loop;
  end if;
end $$;

-- ============ Bài học mẫu có nội dung thật: chuyên đề 1, 7, 8 ============
insert into public.grammar_lessons (topic_id, theory, formulas, usage, signs, special_cases, common_errors, exam_tips, examples)
select id,
$t$Có 4 thì hiện tại: hiện tại đơn, hiện tại tiếp diễn, hiện tại hoàn thành và hiện tại hoàn thành tiếp diễn. Mỗi thì diễn tả một cách nhìn khác nhau về hành động.$t$,
$t$1. Hiện tại đơn: S + V(s/es). Phủ định: S + do/does not + V. Nghi vấn: Do/Does + S + V?
2. Hiện tại tiếp diễn: S + am/is/are + V-ing.
3. Hiện tại hoàn thành: S + have/has + V3/ed.
4. Hiện tại hoàn thành tiếp diễn: S + have/has been + V-ing.$t$,
$t$- Hiện tại đơn: thói quen, sự thật hiển nhiên, lịch trình cố định.
- Hiện tại tiếp diễn: hành động đang diễn ra lúc nói, hoặc kế hoạch đã sắp xếp trong tương lai gần.
- Hiện tại hoàn thành: hành động đã xảy ra nhưng không nói rõ thời điểm, hoặc bắt đầu trong quá khứ và còn liên quan đến hiện tại.
- Hiện tại hoàn thành tiếp diễn: nhấn mạnh sự liên tục của hành động kéo dài đến hiện tại.$t$,
$t$- Hiện tại đơn: always, usually, often, sometimes, never, every day, once a week.
- Hiện tại tiếp diễn: now, at the moment, at present, Look!, Listen!
- Hiện tại hoàn thành: already, yet, just, ever, never, so far, recently, since, for.
- Hiện tại hoàn thành tiếp diễn: all day, all morning, how long, since, for (nhấn mạnh quá trình).$t$,
$t$- Động từ chỉ trạng thái (know, like, love, want, need, believe, understand, belong, seem) thường không dùng ở thì tiếp diễn.
- Cấu trúc "It is the first time + hiện tại hoàn thành": It is the first time I have visited Hue.
- since + mốc thời gian (since 2020, since Monday); for + khoảng thời gian (for three years).
- Ngôi thứ ba số ít thêm -s/-es; động từ tận cùng phụ âm + y đổi y thành i rồi thêm -es (study → studies).$t$,
$t$- He go to school every day. → He goes to school every day.
- I am knowing the answer. → I know the answer.
- I have seen him yesterday. → I saw him yesterday.
- She has lived here since five years. → She has lived here for five years.$t$,
$t$Thấy yesterday, last week, ago, in 2019 thì dùng quá khứ đơn, không dùng hiện tại hoàn thành. Thấy since hoặc for kèm hành động còn kéo dài đến nay thì ưu tiên hiện tại hoàn thành. Thấy Look! hoặc Listen! thì chọn tiếp diễn.$t$,
$t$[{"en":"My father drinks coffee every morning.","vi":"Bố tôi uống cà phê mỗi sáng."},{"en":"The students are taking a test now.","vi":"Các học sinh đang làm bài kiểm tra."},{"en":"I have known her since 2018.","vi":"Tôi quen cô ấy từ năm 2018."},{"en":"They have been waiting for the bus for an hour.","vi":"Họ đã đợi xe buýt được một tiếng rồi."}]$t$::jsonb
from public.grammar_topics where slug = 'present-tenses'
on conflict (topic_id) do nothing;

insert into public.grammar_lessons (topic_id, theory, formulas, usage, signs, special_cases, common_errors, exam_tips, examples)
select id,
$t$Câu điều kiện diễn tả giả thiết và kết quả. Câu ước (wish) diễn tả mong muốn trái với thực tế hoặc điều ta không thể thay đổi.$t$,
$t$Loại 0: If + hiện tại đơn, hiện tại đơn.
Loại 1: If + hiện tại đơn, will + V.
Loại 2: If + quá khứ đơn, would + V.
Loại 3: If + quá khứ hoàn thành, would have + V3.
Hỗn hợp: If + quá khứ hoàn thành, would + V (quá khứ giả định, kết quả ở hiện tại).
Câu ước: wish + quá khứ đơn (hiện tại); wish + had + V3 (quá khứ); wish + would + V (tương lai, mong thay đổi).$t$,
$t$- Loại 0: sự thật, quy luật.
- Loại 1: điều kiện có thể xảy ra ở hiện tại hoặc tương lai.
- Loại 2: điều kiện không có thật ở hiện tại.
- Loại 3: điều kiện không có thật ở quá khứ.
- Wish: tiếc nuối hoặc mong muốn khác với thực tế.$t$,
$t$- unless = if ... not.
- as long as, provided that, on condition that, in case.
- Mệnh đề If-clause có thể đứng sau, khi đó không dùng dấu phẩy.
- If only có nghĩa gần với wish, nhấn mạnh hơn.$t$,
$t$- Với to be ở loại 2, dùng were cho mọi ngôi: If I were you...
- Đảo ngữ: Should he come..., Were I rich..., Had I known... (không dùng if).
- Không dùng will/would trong mệnh đề If thông thường.
- Wish + would thường không dùng khi chủ ngữ hai vế giống nhau.$t$,
$t$- If it will rain, we will stay home. → If it rains, we will stay home.
- If I would have time, I would help you. → If I had time, I would help you.
- I wish I would be taller. → I wish I were taller.
- If she studied harder, she would have passed. → If she had studied harder, she would have passed.$t$,
$t$Nhìn thì của mệnh đề If để xác định loại câu rồi chọn mệnh đề chính tương ứng. Thấy "last year", "yesterday" trong câu giả định thì nghĩ đến loại 3 hoặc wish quá khứ. Gặp unless, nhớ chuyển thành if ... not khi viết lại câu.$t$,
$t$[{"en":"If you heat ice, it melts.","vi":"Nếu đun nóng đá thì nó tan."},{"en":"If I had more time, I would learn another language.","vi":"Nếu có nhiều thời gian hơn, tôi sẽ học thêm một ngôn ngữ."},{"en":"If he had left earlier, he would have caught the train.","vi":"Nếu anh ấy đi sớm hơn thì đã kịp tàu."},{"en":"I wish I had studied harder.","vi":"Giá mà tôi đã học chăm hơn."}]$t$::jsonb
from public.grammar_topics where slug = 'conditionals-wishes'
on conflict (topic_id) do nothing;

insert into public.grammar_lessons (topic_id, theory, formulas, usage, signs, special_cases, common_errors, exam_tips, examples)
select id,
$t$Câu bị động nhấn mạnh đối tượng chịu tác động của hành động thay vì người thực hiện. Tân ngữ của câu chủ động trở thành chủ ngữ của câu bị động.$t$,
$t$Công thức chung: S + be + V3/ed (+ by + tác nhân). Chia "be" theo thì của câu chủ động.
- Hiện tại đơn: am/is/are + V3
- Quá khứ đơn: was/were + V3
- Hiện tại hoàn thành: has/have been + V3
- Tương lai đơn: will be + V3
- Hiện tại tiếp diễn: am/is/are being + V3
- Quá khứ hoàn thành: had been + V3
- Động từ khuyết thiếu: modal + be + V3$t$,
$t$- Khi không biết hoặc không quan trọng ai thực hiện hành động.
- Khi muốn nhấn mạnh đối tượng chịu tác động.
- Trong văn phong trang trọng, khoa học, tin tức.$t$,
$t$Câu chủ động có tân ngữ trực tiếp; trong câu có cụm "by + người/vật"; chủ ngữ là vật không tự thực hiện hành động; động từ có dạng be + V3.$t$,
$t$- Have/get something done: nhờ người khác làm việc gì (I had my car repaired).
- Câu bị động với động từ tường thuật: People say that he is rich → He is said to be rich / It is said that he is rich.
- Nội động từ (happen, occur, arrive, die, appear) không có dạng bị động.
- Câu mệnh lệnh: Do it now → Let it be done now.$t$,
$t$- The house built in 1990. → The house was built in 1990.
- The accident was happened last night. → The accident happened last night.
- The letter was wrote by Tom. → The letter was written by Tom.
- He is said that he is rich. → It is said that he is rich / He is said to be rich.$t$,
$t$Xác định thì của động từ chủ động trước, giữ nguyên thì khi chuyển sang bị động. Sau "be" luôn là V3/ed. Nếu chủ ngữ là vật hoặc không tự làm được hành động, ưu tiên bị động.$t$,
$t$[{"en":"The bridge was built in 1998.","vi":"Cây cầu được xây vào năm 1998."},{"en":"English is spoken in many countries.","vi":"Tiếng Anh được nói ở nhiều quốc gia."},{"en":"The project will be finished next month.","vi":"Dự án sẽ được hoàn thành vào tháng sau."},{"en":"She had her hair cut yesterday.","vi":"Hôm qua cô ấy đã đi cắt tóc."}]$t$::jsonb
from public.grammar_topics where slug = 'passive-voice'
on conflict (topic_id) do nothing;

-- ============ Bài tập mẫu có đáp án và lời giải ============
select public.seed_q('present-tenses','mcq','basic','She ______ to school every day.',null,
 'Có "every day" nên dùng hiện tại đơn. Chủ ngữ she là ngôi thứ ba số ít nên động từ thêm -es: goes.',
 '[{"l":"A","t":"go"},{"l":"B","t":"goes"},{"l":"C","t":"going"},{"l":"D","t":"is go"}]','B');
select public.seed_q('present-tenses','mcq','medium','I ______ in Hanoi since 2018.',null,
 'Có "since 2018" (mốc thời gian, hành động kéo dài đến nay) nên dùng hiện tại hoàn thành: have lived.',
 '[{"l":"A","t":"live"},{"l":"B","t":"am living"},{"l":"C","t":"have lived"},{"l":"D","t":"lived"}]','C');
select public.seed_q('present-tenses','fill','medium','Look! The children ______ (play) in the garden.','are playing',
 'Tín hiệu "Look!" cho thấy hành động đang diễn ra, dùng hiện tại tiếp diễn: are playing.');
select public.seed_q('present-tenses','error','advanced','She has been working here since three years.',null,
 'Sau "three years" (khoảng thời gian) phải dùng "for", không dùng "since". Câu đúng: She has been working here for three years.',
 '[{"l":"A","t":"has been"},{"l":"B","t":"working"},{"l":"C","t":"here"},{"l":"D","t":"since"}]','D');
select public.seed_q('present-tenses','rewrite','advanced','Viết lại câu bắt đầu bằng "I": The last time I saw him was in 2019.','I haven''t seen him since 2019.|I have not seen him since 2019.',
 'Cấu trúc: The last time + S + V(quá khứ) + was ... = S + have/has not + V3 + since ...');

select public.seed_q('conditionals-wishes','mcq','basic','If it rains tomorrow, we ______ at home.',null,
 'Điều kiện có thể xảy ra ở tương lai, thuộc loại 1: If + hiện tại đơn, will + V.',
 '[{"l":"A","t":"stay"},{"l":"B","t":"will stay"},{"l":"C","t":"stayed"},{"l":"D","t":"would stay"}]','B');
select public.seed_q('conditionals-wishes','mcq','medium','If I ______ you, I would apologise to her.',null,
 'Câu điều kiện loại 2, dùng "were" cho mọi ngôi: If I were you...',
 '[{"l":"A","t":"am"},{"l":"B","t":"was"},{"l":"C","t":"were"},{"l":"D","t":"be"}]','C');
select public.seed_q('conditionals-wishes','fill','medium','If she had studied harder, she ______ (pass) the exam.','would have passed',
 'Mệnh đề If dùng quá khứ hoàn thành nên là loại 3: would have + V3.');
select public.seed_q('conditionals-wishes','mcq','advanced','I wish I ______ more free time last year.',null,
 'Mong muốn trái với quá khứ: wish + had + V3, nên dùng "had had".',
 '[{"l":"A","t":"have"},{"l":"B","t":"had"},{"l":"C","t":"had had"},{"l":"D","t":"would have"}]','C');
select public.seed_q('conditionals-wishes','rewrite','advanced','Viết lại câu bắt đầu bằng "If we": We didn''t leave early, so we missed the train.','If we had left early, we wouldn''t have missed the train.|If we had left early, we would not have missed the train.',
 'Sự việc trái với quá khứ nên dùng loại 3, đổi khẳng định thành phủ định và ngược lại.');

select public.seed_q('passive-voice','mcq','basic','The window ______ by the boy yesterday.',null,
 'Có "yesterday" nên dùng quá khứ đơn bị động: was + V3 (was broken).',
 '[{"l":"A","t":"broke"},{"l":"B","t":"was broken"},{"l":"C","t":"is broken"},{"l":"D","t":"has broken"}]','B');
select public.seed_q('passive-voice','mcq','medium','English ______ all over the world.',null,
 'Chủ ngữ "English" là đối tượng được nói, nên dùng bị động hiện tại đơn: is spoken.',
 '[{"l":"A","t":"speaks"},{"l":"B","t":"is speaking"},{"l":"C","t":"is spoken"},{"l":"D","t":"spoke"}]','C');
select public.seed_q('passive-voice','fill','medium','The new bridge ______ (build) next year.','will be built',
 'Tương lai đơn bị động: will be + V3.');
select public.seed_q('passive-voice','error','medium','The report was wrote by the manager.',null,
 'Sau "was" phải là V3: written. Câu đúng: The report was written by the manager.',
 '[{"l":"A","t":"was"},{"l":"B","t":"wrote"},{"l":"C","t":"by"},{"l":"D","t":"the manager"}]','B');
select public.seed_q('passive-voice','rewrite','advanced','Viết lại câu bắt đầu bằng "He": People say that he is a talented singer.','He is said to be a talented singer.',
 'Cấu trúc: People say that S + V → S + is said to + V.');

drop function public.seed_q(text, text, text, text, text, text, jsonb, text);

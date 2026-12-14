-- Giai đoạn 5: module ôn thi THPT (dùng chung cho HSA ở Giai đoạn 6)

-- Hàm thêm câu hỏi (kèm phương án). Chạy bằng tài khoản Admin hoặc trong SQL Editor.
create or replace function public.add_question(
  p_module text, p_kind text, p_diff text, p_stem text, p_answer text, p_expl text,
  p_opts jsonb default null, p_correct text default null,
  p_passage uuid default null, p_exam uuid default null, p_pos int default null, p_grammar uuid default null)
returns uuid language plpgsql security invoker set search_path = public as $$
declare qid uuid; o jsonb;
begin
  insert into questions (module, kind, difficulty, stem, answer_text, explanation_vi, has_official_answer,
                         passage_id, exam_id, exam_position, grammar_topic_id)
  values (p_module, p_kind, p_diff, p_stem, p_answer, p_expl, (p_answer is not null or p_correct is not null),
          p_passage, p_exam, p_pos, p_grammar) returning id into qid;
  if p_opts is not null then
    for o in select * from jsonb_array_elements(p_opts) loop
      insert into question_options (question_id, label, body, is_correct) values (qid, o->>'l', o->>'t', (o->>'l') = p_correct);
    end loop;
  end if;
  return qid;
end $$;

-- Câu mà lần làm GẦN NHẤT là sai (để luyện lại)
create or replace function public.wrong_question_ids(p_module text)
returns table (question_id uuid, times_wrong int, last_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select a.question_id, (count(*) filter (where a.is_correct = false))::int, max(a.created_at)
  from user_answers a join questions q on q.id = a.question_id
  where a.user_id = auth.uid() and q.module = p_module and not q.is_hidden
  group by a.question_id
  having (array_agg(a.is_correct order by a.created_at desc))[1] = false;
$$;

-- Thống kê theo dạng câu hỏi (chỉ tính câu có đáp án)
create or replace function public.module_stats(p_module text)
returns table (kind text, answered int, correct int)
language sql stable security invoker set search_path = public as $$
  select q.kind, count(*)::int, (count(*) filter (where a.is_correct))::int
  from user_answers a join questions q on q.id = a.question_id
  where a.user_id = auth.uid() and q.module = p_module and a.is_correct is not null
  group by q.kind;
$$;

-- ============ Câu hỏi mẫu để KIỂM THỬ hệ thống (Admin có thể xóa) ============
do $$
declare p1 uuid; p2 uuid; ex uuid;
begin
  if exists (select 1 from passages where title = '[MẪU] Cloze test') then return; end if;

  perform add_question('thpt','synonym','medium','Choose the word CLOSEST in meaning to RELUCTANT in: She was reluctant to accept the offer.',null,
    'Reluctant nghĩa là miễn cưỡng, không sẵn lòng, đồng nghĩa với unwilling.',
    '[{"l":"A","t":"unwilling"},{"l":"B","t":"eager"},{"l":"C","t":"ready"},{"l":"D","t":"delighted"}]','A');
  perform add_question('thpt','antonym','medium','Choose the word OPPOSITE in meaning to ABUNDANT in: Fresh water is not abundant in some regions.',null,
    'Abundant nghĩa là dồi dào, trái nghĩa là scarce (khan hiếm).',
    '[{"l":"A","t":"plentiful"},{"l":"B","t":"scarce"},{"l":"C","t":"enough"},{"l":"D","t":"common"}]','B');
  perform add_question('thpt','mcq','basic','The government has introduced new measures to ______ air pollution.',null,
    'Collocation: reduce air pollution (giảm ô nhiễm không khí).',
    '[{"l":"A","t":"reduce"},{"l":"B","t":"receive"},{"l":"C","t":"refuse"},{"l":"D","t":"repeat"}]','A');
  perform add_question('thpt','word_form','medium','Her ______ to the project was highly appreciated. (contribute)','contribution',
    'Sau tính từ sở hữu "Her" cần một danh từ: contribution (sự đóng góp).');
  perform add_question('thpt','fill','basic','She has lived here ______ 2015.','since',
    'Since + mốc thời gian, dùng với hiện tại hoàn thành.');
  perform add_question('thpt','error','medium','Each of the students have submitted their assignment.',null,
    'Each of + danh từ số nhiều nhưng động từ chia số ít: has submitted.',
    '[{"l":"A","t":"Each of"},{"l":"B","t":"have"},{"l":"C","t":"submitted"},{"l":"D","t":"their"}]','B');
  perform add_question('thpt','sentence_completion','basic','If I ______ rich, I would travel the world.',null,
    'Câu điều kiện loại 2 dùng were cho mọi ngôi.',
    '[{"l":"A","t":"am"},{"l":"B","t":"were"},{"l":"C","t":"will be"},{"l":"D","t":"have been"}]','B');
  perform add_question('thpt','rewrite','advanced','Viết lại câu bắt đầu bằng "She told me": "I will call you tomorrow," she said to me.',
    'She told me she would call me the next day.|She told me that she would call me the next day.|She told me she would call me the following day.|She told me that she would call me the following day.',
    'Câu tường thuật: lùi thì (will → would), đổi đại từ và đổi tomorrow thành the next day / the following day.');

  insert into passages (title, body) values ('[MẪU] Cloze test',
   'Reading regularly is one of the best ways to improve your vocabulary. When you read, you (1) ______ new words in context, which helps you remember them. Moreover, reading (2) ______ your imagination and critical thinking. Many people believe they have no time to read, (3) ______ even fifteen minutes a day can make a big difference.') returning id into p1;
  perform add_question('thpt','cloze','medium','Chọn đáp án đúng cho chỗ trống (1).',null,'Encounter nghĩa là bắt gặp, gặp phải từ mới khi đọc.',
    '[{"l":"A","t":"encounter"},{"l":"B","t":"ignore"},{"l":"C","t":"avoid"},{"l":"D","t":"forget"}]','A',p1);
  perform add_question('thpt','cloze','medium','Chọn đáp án đúng cho chỗ trống (2).',null,'Stimulate nghĩa là kích thích, thúc đẩy trí tưởng tượng và tư duy.',
    '[{"l":"A","t":"reduces"},{"l":"B","t":"stimulates"},{"l":"C","t":"prevents"},{"l":"D","t":"delays"}]','B',p1);
  perform add_question('thpt','cloze','basic','Chọn đáp án đúng cho chỗ trống (3).',null,'Hai vế đối lập (nghĩ không có thời gian, nhưng chỉ 15 phút vẫn hiệu quả) nên dùng "but".',
    '[{"l":"A","t":"so"},{"l":"B","t":"but"},{"l":"C","t":"because"},{"l":"D","t":"or"}]','B',p1);

  insert into passages (title, body) values ('[MẪU] Bamboo',
   'Bamboo is one of the fastest-growing plants in the world. Some species can grow almost one metre in a single day. Because it grows so quickly and needs little water, bamboo is often used as an eco-friendly alternative to wood. It is also strong enough to be used in building houses and making furniture.') returning id into p2;
  perform add_question('thpt','reading','basic','What is the passage mainly about?',null,'Đoạn văn nói về đặc điểm và công dụng của tre.',
    '[{"l":"A","t":"The history of furniture"},{"l":"B","t":"Features and uses of bamboo"},{"l":"C","t":"How to plant trees"},{"l":"D","t":"Problems of wood production"}]','B',p2);
  perform add_question('thpt','reading','medium','According to the passage, why is bamboo considered eco-friendly?',null,'Đoạn văn nêu tre mọc nhanh và cần ít nước nên thân thiện với môi trường.',
    '[{"l":"A","t":"It is very expensive"},{"l":"B","t":"It grows quickly and needs little water"},{"l":"C","t":"It is imported from abroad"},{"l":"D","t":"It cannot be used for building"}]','B',p2);
  perform add_question('thpt','reading','medium','The word "alternative" in the passage is closest in meaning to ______.',null,'Alternative (sự thay thế, lựa chọn khác) gần nghĩa với choice.',
    '[{"l":"A","t":"choice"},{"l":"B","t":"problem"},{"l":"C","t":"danger"},{"l":"D","t":"result"}]','A',p2);

  insert into mock_exams (exam_type, mode, title, duration_minutes, max_score, config)
  values ('thpt','practice','[MẪU KIỂM THỬ] Đề thử hệ thống, không phải đề thi chính thức', 10, 10,
          '{"sections":[{"title":"Phần 1: Từ vựng và ngữ pháp","start":1,"end":5}]}'::jsonb) returning id into ex;
  perform add_question('thpt','mcq','basic','She ______ English for five years.',null,'For five years cho thấy hành động kéo dài đến nay: hiện tại hoàn thành.',
    '[{"l":"A","t":"learns"},{"l":"B","t":"has learned"},{"l":"C","t":"learned"},{"l":"D","t":"is learning"}]','B',null,ex,1);
  perform add_question('thpt','mcq','basic','The book ______ by millions of people.',null,'Cuốn sách là đối tượng được đọc nên dùng bị động: is read.',
    '[{"l":"A","t":"read"},{"l":"B","t":"reads"},{"l":"C","t":"is read"},{"l":"D","t":"reading"}]','C',null,ex,2);
  perform add_question('thpt','synonym','basic','Choose the word CLOSEST in meaning to HUGE in: The company made a huge profit.',null,'Huge (rất lớn) đồng nghĩa với enormous.',
    '[{"l":"A","t":"tiny"},{"l":"B","t":"enormous"},{"l":"C","t":"ordinary"},{"l":"D","t":"recent"}]','B',null,ex,3);
  perform add_question('thpt','fill','basic','He is interested ______ learning new languages.','in','Be interested in + V-ing.',null,null,null,ex,4);
  perform add_question('thpt','error','medium','She asked me where did I put the keys.',null,'Câu hỏi gián tiếp dùng trật tự câu khẳng định: where I had put the keys.',
    '[{"l":"A","t":"asked"},{"l":"B","t":"where"},{"l":"C","t":"did I put"},{"l":"D","t":"the keys"}]','C',null,ex,5);
end $$;

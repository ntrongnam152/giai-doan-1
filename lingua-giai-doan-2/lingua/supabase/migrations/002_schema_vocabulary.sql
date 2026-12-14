-- Giai đoạn 2: toàn bộ lược đồ dữ liệu + hệ thống từ vựng
-- Quy ước: bảng "dùng chung" = ai đăng nhập cũng đọc, chỉ Admin ghi.
--          bảng "cá nhân"   = có user_id, mỗi người chỉ thấy/ghi dữ liệu của mình.

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ============ NHẬP FILE (Giai đoạn 8 sẽ dùng) ============
create table if not exists public.uploaded_files (
  id uuid primary key default gen_random_uuid(),
  file_name text not null, file_type text not null, storage_path text,
  data_kind text, status text not null default 'uploaded'
    check (status in ('uploaded','parsed','previewed','imported','failed')),
  warnings jsonb not null default '[]'::jsonb,
  uploaded_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.import_logs (
  id uuid primary key default gen_random_uuid(),
  file_id uuid references public.uploaded_files(id) on delete set null,
  data_kind text not null, rows_total int not null default 0, rows_imported int not null default 0,
  rows_skipped int not null default 0, rows_duplicate int not null default 0,
  note text, imported_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.imported_data (   -- nội dung thô đã trích xuất, chờ xác nhận
  id uuid primary key default gen_random_uuid(),
  file_id uuid references public.uploaded_files(id) on delete cascade,
  data_kind text not null, payload jsonb not null, status text not null default 'pending'
    check (status in ('pending','edited','confirmed','rejected')),
  created_at timestamptz not null default now()
);

-- ============ TỪ VỰNG ============
create table if not exists public.vocabulary_topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique, name_en text not null, name_vi text not null,
  sort_order int not null default 0, is_hidden boolean not null default false
);
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  word text not null, ipa text, audio_url text, pos text,
  meaning_vi text not null, definition_en text, example_en text, example_vi text,
  synonyms text[] not null default '{}', antonyms text[] not null default '{}',
  collocations text[] not null default '{}', phrasal_verbs text[] not null default '{}',
  level text not null check (level in ('A2','B1','B2','C1')),
  topic_id uuid references public.vocabulary_topics(id) on delete set null,
  topic_slug text,                       -- tiện nhập CSV: tự đổi sang topic_id
  importance smallint not null default 2 check (importance between 1 and 3),
  is_hidden boolean not null default false,
  import_file_id uuid references public.uploaded_files(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists vocabulary_word_pos_uq on public.vocabulary (lower(word), coalesce(pos,''));
create index if not exists vocabulary_level_idx on public.vocabulary(level);
create index if not exists vocabulary_topic_idx on public.vocabulary(topic_id);
drop trigger if exists vocabulary_touch on public.vocabulary;
create trigger vocabulary_touch before update on public.vocabulary for each row execute function public.touch_updated_at();

create or replace function public.vocabulary_resolve_topic() returns trigger language plpgsql as $$
begin
  if new.topic_id is null and new.topic_slug is not null then
    select id into new.topic_id from public.vocabulary_topics where slug = lower(trim(new.topic_slug));
  end if;
  return new;
end $$;
drop trigger if exists vocabulary_topic_resolve on public.vocabulary;
create trigger vocabulary_topic_resolve before insert or update on public.vocabulary
  for each row execute function public.vocabulary_resolve_topic();

-- ============ NGỮ PHÁP ============
create table if not exists public.grammar_topics (     -- đúng 21 chuyên đề chính
  id uuid primary key default gen_random_uuid(),
  position int not null unique check (position between 1 and 21),
  slug text not null unique, name_vi text not null, is_hidden boolean not null default false
);
create table if not exists public.grammar_lessons (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.grammar_topics(id) on delete cascade,
  theory text, formulas text, usage text, signs text, special_cases text,
  common_errors text, exam_tips text,
  examples jsonb not null default '[]'::jsonb,         -- [{en, vi}]
  updated_at timestamptz not null default now()
);
create unique index if not exists grammar_lessons_topic_uq on public.grammar_lessons(topic_id);
create table if not exists public.extended_grammar_topics (   -- Chuyên đề mở rộng, tách riêng
  id uuid primary key default gen_random_uuid(),
  title text not null, category text, sort_order int not null default 0,
  theory text, formulas text, usage text, common_errors text, exam_tips text,
  examples jsonb not null default '[]'::jsonb,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ============ CÂU HỎI / ĐỀ THI (dùng chung THPT + HSA + ngữ pháp) ============
create table if not exists public.passages (
  id uuid primary key default gen_random_uuid(), title text, body text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.mock_exams (
  id uuid primary key default gen_random_uuid(),
  exam_type text not null check (exam_type in ('thpt','hsa')),
  mode text not null default 'practice' check (mode in ('practice','mock')),
  title text not null, year int, duration_minutes int,         -- NULL = chưa cấu hình
  max_score numeric, config jsonb not null default '{}'::jsonb, -- cấu trúc đề tùy chỉnh theo năm
  is_hidden boolean not null default false,
  import_file_id uuid references public.uploaded_files(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('grammar','vocab','thpt','hsa')),
  kind text not null check (kind in ('mcq','fill','rewrite','error','cloze','reading','synonym','antonym','word_form','sentence_completion','structure','phrase','main_idea','detail','inference','context_meaning')),
  difficulty text not null default 'basic' check (difficulty in ('basic','medium','advanced')),
  stem text not null, passage_id uuid references public.passages(id) on delete set null,
  answer_text text,                          -- cho dạng điền/viết lại
  explanation_vi text,
  has_official_answer boolean not null default false,  -- false = file không có đáp án, chưa được coi là chính thức
  grammar_topic_id uuid references public.grammar_topics(id) on delete set null,
  extended_topic_id uuid references public.extended_grammar_topics(id) on delete set null,
  vocab_id uuid references public.vocabulary(id) on delete set null,
  exam_id uuid references public.mock_exams(id) on delete cascade, exam_position int,
  is_hidden boolean not null default false,
  import_file_id uuid references public.uploaded_files(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists questions_exam_idx on public.questions(exam_id, exam_position);
create index if not exists questions_grammar_idx on public.questions(grammar_topic_id);
create table if not exists public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  label text not null, body text not null, is_correct boolean not null default false
);
create index if not exists question_options_q_idx on public.question_options(question_id);

-- ============ DỮ LIỆU CÁ NHÂN ============
create table if not exists public.user_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, vocab_id)
);
create table if not exists public.user_word_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create table if not exists public.user_word_list_items (
  list_id uuid not null references public.user_word_lists(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  added_at timestamptz not null default now(), primary key (list_id, vocab_id)
);
create table if not exists public.user_progress (     -- đã học / chưa học, cho từ vựng, bài ngữ pháp...
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('vocab','grammar_topic','extended_topic')),
  item_id uuid not null, status text not null default 'learning' check (status in ('learning','learned')),
  updated_at timestamptz not null default now(), primary key (user_id, item_type, item_id)
);
create table if not exists public.vocab_stats (       -- đếm đúng/sai từng từ
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  correct_count int not null default 0, wrong_count int not null default 0, last_seen timestamptz,
  primary key (user_id, vocab_id)
);
create table if not exists public.flashcards (        -- trạng thái SRS của từng thẻ (Giai đoạn 4)
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  ease numeric not null default 2.5, interval_days int not null default 0, repetitions int not null default 0,
  due_at timestamptz not null default now(), last_rating text check (last_rating in ('not_remembered','hard','remembered')),
  primary key (user_id, vocab_id)
);
create index if not exists flashcards_due_idx on public.flashcards(user_id, due_at);
create table if not exists public.review_schedule (   -- nhật ký mỗi lần ôn
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  rating text not null check (rating in ('not_remembered','hard','remembered')),
  reviewed_at timestamptz not null default now(), next_due_at timestamptz
);
create table if not exists public.study_sessions (    -- lịch sử hoạt động học
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  activity text not null, ref_id uuid, duration_seconds int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists study_sessions_user_idx on public.study_sessions(user_id, created_at desc);
create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid references public.mock_exams(id) on delete set null,
  module text not null check (module in ('grammar','vocab','thpt','hsa')),
  score numeric, max_score numeric, correct_count int, total_count int,
  started_at timestamptz not null default now(), submitted_at timestamptz
);
create table if not exists public.user_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  result_id uuid references public.exam_results(id) on delete cascade,
  selected_option_id uuid references public.question_options(id) on delete set null,
  answer_text text, is_correct boolean,
  is_guess boolean not null default false,      -- nút "Đoán": không ảnh hưởng điểm
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists user_answers_user_idx on public.user_answers(user_id, created_at desc);
create table if not exists public.streak_recovery_records (   -- Giai đoạn 7
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  broken_date date not null, restored_streak int not null, used_at timestamptz not null default now(),
  month_key text not null
);

-- ============ RLS ============
do $$
declare t text;
begin
  -- Bảng dùng chung: đọc cho người đã đăng nhập (ẩn mục is_hidden với người thường), ghi chỉ Admin
  foreach t in array array['vocabulary_topics','vocabulary','grammar_topics','grammar_lessons','extended_grammar_topics',
                            'passages','mock_exams','questions','question_options'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('drop policy if exists %I on public.%I', t||'_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t||'_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t||'_admin', t);
  end loop;
  -- Ẩn nội dung is_hidden với người thường
  foreach t in array array['vocabulary','vocabulary_topics','grammar_topics','extended_grammar_topics','mock_exams','questions'] loop
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (not is_hidden or public.is_admin())', t||'_read', t);
  end loop;
  -- Bảng nhập file: chỉ Admin
  foreach t in array array['uploaded_files','import_logs','imported_data'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t||'_admin', t);
  end loop;
  -- Bảng cá nhân: chỉ chủ sở hữu
  foreach t in array array['user_favorites','user_word_lists','user_progress','vocab_stats','flashcards','review_schedule',
                            'study_sessions','exam_results','user_answers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_own', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t||'_own', t);
  end loop;
end $$;

alter table public.user_word_list_items enable row level security;
drop policy if exists user_word_list_items_own on public.user_word_list_items;
create policy user_word_list_items_own on public.user_word_list_items for all to authenticated
  using (exists (select 1 from public.user_word_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.user_word_lists l where l.id = list_id and l.user_id = auth.uid()));

-- Khôi phục chuỗi: client chỉ ĐỌC; ghi qua hàm máy chủ ở Giai đoạn 7
alter table public.streak_recovery_records enable row level security;
drop policy if exists streak_recovery_read on public.streak_recovery_records;
create policy streak_recovery_read on public.streak_recovery_records for select to authenticated using (user_id = auth.uid());

-- ============ DỮ LIỆU CẤU TRÚC (không phải nội dung học) ============
insert into public.vocabulary_topics (slug, name_en, name_vi, sort_order) values
 ('education','Education','Giáo dục',1),('environment','Environment','Môi trường',2),('technology','Technology','Công nghệ',3),
 ('health','Health','Sức khỏe',4),('society','Society','Xã hội',5),('culture','Culture','Văn hóa',6),('family','Family','Gia đình',7),
 ('work-career','Work and Career','Công việc và nghề nghiệp',8),('science','Science','Khoa học',9),('economy','Economy','Kinh tế',10),
 ('globalization','Globalization','Toàn cầu hóa',11),('transportation','Transportation','Giao thông',12),('tourism','Tourism','Du lịch',13),
 ('communication','Communication','Giao tiếp',14),('community','Community','Cộng đồng',15),('other','Other','Khác',99)
on conflict (slug) do nothing;

insert into public.grammar_topics (position, slug, name_vi) values
 (1,'present-tenses','Các thì hiện tại'),(2,'past-tenses','Các thì quá khứ'),(3,'future-tenses','Các thì tương lai'),
 (4,'subject-verb-agreement','Sự hòa hợp giữa chủ ngữ và động từ'),(5,'sequence-of-tenses','Sự phối hợp thì'),
 (6,'modal-verbs','Động từ khuyết thiếu'),(7,'conditionals-wishes','Câu điều kiện và câu ước'),(8,'passive-voice','Câu bị động'),
 (9,'reported-speech','Câu tường thuật'),(10,'gerunds-infinitives','Danh động từ và động từ nguyên mẫu'),
 (11,'participles-reduced-clauses','Phân từ và mệnh đề rút gọn'),(12,'comparisons','Câu so sánh'),(13,'relative-clauses','Mệnh đề quan hệ'),
 (14,'inversion','Câu đảo ngữ'),(15,'adverbial-clauses','Mệnh đề trạng ngữ và cấu trúc câu'),(16,'subjunctive','Câu giả định'),
 (17,'question-tags','Câu hỏi đuôi'),(18,'cleft-emphasis','Câu chẻ và cấu trúc nhấn mạnh'),(19,'articles-quantifiers','Mạo từ và lượng từ'),
 (20,'prepositions-phrasal-verbs','Giới từ và cụm động từ'),(21,'word-forms','Dạng từ và từ loại')
on conflict (position) do nothing;

-- ============ TÌM KIẾM TỪ VỰNG (lọc phía máy chủ, phân trang) ============
create or replace function public.search_vocabulary(
  p_q text default null, p_level text default null, p_topic uuid default null, p_pos text default null,
  p_importance int default null, p_status text default 'all', p_list uuid default null,
  p_limit int default 30, p_offset int default 0)
returns table (id uuid, word text, ipa text, audio_url text, pos text, meaning_vi text, definition_en text,
  example_en text, example_vi text, synonyms text[], antonyms text[], collocations text[], phrasal_verbs text[],
  level text, topic_id uuid, importance smallint, is_favorite boolean, is_learned boolean, wrong_count int, total_count bigint)
language sql stable security invoker set search_path = public as $$
  with base as (
    select v.*,
      exists(select 1 from user_favorites f where f.user_id = auth.uid() and f.vocab_id = v.id) as is_favorite,
      exists(select 1 from user_progress p where p.user_id = auth.uid() and p.item_type = 'vocab'
             and p.item_id = v.id and p.status = 'learned') as is_learned,
      coalesce((select s.wrong_count from vocab_stats s where s.user_id = auth.uid() and s.vocab_id = v.id), 0) as wrong_count
    from vocabulary v
    where (not v.is_hidden or is_admin())
      and (p_q is null or p_q = '' or v.word ilike '%'||p_q||'%' or v.meaning_vi ilike '%'||p_q||'%')
      and (p_level is null or v.level = p_level)
      and (p_topic is null or v.topic_id = p_topic)
      and (p_pos is null or v.pos = p_pos)
      and (p_importance is null or v.importance = p_importance)
      and (p_list is null or exists(select 1 from user_word_list_items i join user_word_lists l on l.id = i.list_id
             where i.list_id = p_list and i.vocab_id = v.id and l.user_id = auth.uid()))
  )
  select id, word, ipa, audio_url, pos, meaning_vi, definition_en, example_en, example_vi, synonyms, antonyms,
         collocations, phrasal_verbs, level, topic_id, importance, is_favorite, is_learned, wrong_count,
         count(*) over() as total_count
  from base
  where case p_status when 'learned' then is_learned when 'unlearned' then not is_learned
                      when 'favorite' then is_favorite when 'wrong' then wrong_count > 0 else true end
  order by importance desc, word
  limit least(p_limit, 100) offset greatest(p_offset, 0);
$$;

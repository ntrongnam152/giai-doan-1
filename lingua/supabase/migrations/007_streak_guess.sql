-- Giai đoạn 7: chuỗi học tập (streak), khôi phục chuỗi, danh sách câu "Đoán"
-- Mọi tính toán chuỗi, cấp lượt, thưởng lượt và khôi phục chạy phía máy chủ (múi giờ Việt Nam, UTC+7).

alter table public.user_streaks add column if not exists lost_streak int not null default 0;
alter table public.user_streaks add column if not exists lost_missed_on date;
create unique index if not exists streak_recovery_once on public.streak_recovery_records (user_id, broken_date);

create or replace function public.vn_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

-- ===== Hoạt động học: client KHÔNG ghi trực tiếp vào study_sessions nữa =====
drop policy if exists study_sessions_own on public.study_sessions;
drop policy if exists study_sessions_select on public.study_sessions;
create policy study_sessions_select on public.study_sessions for select to authenticated using (user_id = auth.uid());

-- Ghi hoạt động hợp lệ. Máy chủ kiểm tra có bằng chứng trong dữ liệu của chính người dùng, mỗi hoạt động tính 1 lần/ngày.
create or replace function public.log_activity(p_activity text, p_ref uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t date := public.vn_today(); ok boolean := false;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if p_activity = 'vocab_learned' then
    ok := exists (select 1 from user_progress where user_id = uid and item_type = 'vocab' and item_id = p_ref and status = 'learned'
                  and (updated_at at time zone 'Asia/Ho_Chi_Minh')::date = t);
  elsif p_activity = 'grammar_lesson' then
    ok := exists (select 1 from user_progress where user_id = uid and item_type in ('grammar_topic','extended_topic') and item_id = p_ref
                  and status = 'learned' and (updated_at at time zone 'Asia/Ho_Chi_Minh')::date = t);
  elsif p_activity = 'hsa_lesson' then
    ok := exists (select 1 from user_progress where user_id = uid and item_type = 'hsa_lesson' and item_id = p_ref
                  and status = 'learned' and (updated_at at time zone 'Asia/Ho_Chi_Minh')::date = t);
  elsif p_activity = 'quiz_done' then
    ok := exists (select 1 from exam_results r where r.id = p_ref and r.user_id = uid and r.submitted_at is not null
                  and (r.submitted_at at time zone 'Asia/Ho_Chi_Minh')::date = t)
          and exists (select 1 from user_answers a where a.result_id = p_ref and a.user_id = uid);
  end if;
  if not ok then return; end if;
  if exists (select 1 from study_sessions where user_id = uid and activity = p_activity and ref_id is not distinct from p_ref
             and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = t) then return; end if;
  insert into study_sessions (user_id, activity, ref_id) values (uid, p_activity, p_ref);
end $$;

-- review_card chuyển sang security definer để vẫn ghi được study_sessions (mọi truy vấn đều lọc theo auth.uid())
create or replace function public.review_card(p_vocab uuid, p_rating text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare c flashcards%rowtype; v_ease numeric; v_int int; v_reps int; v_due timestamptz; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if p_rating not in ('not_remembered','hard','remembered') then raise exception 'invalid rating'; end if;
  if not exists (select 1 from vocabulary where id = p_vocab and not is_hidden) then raise exception 'unknown word'; end if;
  select * into c from flashcards where user_id = uid and vocab_id = p_vocab;
  v_ease := coalesce(c.ease, 2.5); v_int := coalesce(c.interval_days, 0); v_reps := coalesce(c.repetitions, 0);
  if p_rating = 'not_remembered' then
    v_reps := 0; v_int := 0; v_ease := greatest(1.3, v_ease - 0.2); v_due := now() + interval '10 minutes';
  elsif p_rating = 'hard' then
    v_int := greatest(1, round(v_int * 1.2)::int); v_ease := greatest(1.3, v_ease - 0.15);
    v_reps := v_reps + 1; v_due := now() + make_interval(days => v_int);
  else
    v_int := greatest(1, case when v_reps = 0 then 1 when v_reps = 1 then 3 else round(v_int * v_ease)::int end);
    v_ease := least(3.0, v_ease + 0.05); v_reps := v_reps + 1; v_due := now() + make_interval(days => v_int);
  end if;
  insert into flashcards (user_id, vocab_id, ease, interval_days, repetitions, due_at, last_rating)
  values (uid, p_vocab, v_ease, v_int, v_reps, v_due, p_rating)
  on conflict (user_id, vocab_id) do update set ease = excluded.ease, interval_days = excluded.interval_days,
    repetitions = excluded.repetitions, due_at = excluded.due_at, last_rating = excluded.last_rating;
  insert into review_schedule (user_id, vocab_id, rating, next_due_at) values (uid, p_vocab, p_rating, v_due);
  insert into vocab_stats (user_id, vocab_id, correct_count, wrong_count, last_seen)
  values (uid, p_vocab, (p_rating = 'remembered')::int, (p_rating = 'not_remembered')::int, now())
  on conflict (user_id, vocab_id) do update set correct_count = vocab_stats.correct_count + excluded.correct_count,
    wrong_count = vocab_stats.wrong_count + excluded.wrong_count, last_seen = now();
  if p_rating = 'remembered' then
    insert into user_progress (user_id, item_type, item_id, status) values (uid, 'vocab', p_vocab, 'learned')
    on conflict (user_id, item_type, item_id) do update set status = 'learned', updated_at = now();
  end if;
  insert into study_sessions (user_id, activity, ref_id) values (uid, 'flashcard_review', p_vocab);
  return v_due;
end $$;

-- ===== Cập nhật chuỗi mỗi khi có hoạt động =====
-- Quy tắc: hôm qua có học -> +1; bỏ lỡ >= 1 ngày -> chuỗi cũ bị lưu vào lost_streak (để có thể khôi phục) và bắt đầu lại từ 1.
create or replace function public.streak_on_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare d date := (new.created_at at time zone 'Asia/Ho_Chi_Minh')::date; s public.user_streaks%rowtype; cur int;
begin
  insert into user_streaks (user_id) values (new.user_id) on conflict do nothing;
  select * into s from user_streaks where user_id = new.user_id for update;
  if s.last_active_date is not null and s.last_active_date >= d then return new; end if;
  if s.last_active_date is null then cur := 1;
  elsif s.last_active_date = d - 1 then cur := s.current_streak + 1;
  else
    cur := 1;
    if s.current_streak > 0 then
      update user_streaks set lost_streak = s.current_streak, lost_missed_on = s.last_active_date + 1 where user_id = new.user_id;
    end if;
  end if;
  update user_streaks set current_streak = cur, longest_streak = greatest(longest_streak, cur),
    last_active_date = d, updated_at = now() where user_id = new.user_id;
  return new;
end $$;
drop trigger if exists study_sessions_streak on public.study_sessions;
create trigger study_sessions_streak after insert on public.study_sessions for each row execute function public.streak_on_activity();

-- Hết ngày (UTC+7) mà không học: chuỗi về 0, chuỗi cũ giữ trong lost_streak để khôi phục
create or replace function public.sync_streak(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.user_streaks%rowtype; t date := public.vn_today();
begin
  select * into s from user_streaks where user_id = p_uid for update;
  if not found then insert into user_streaks (user_id) values (p_uid); return; end if;
  if s.current_streak > 0 and s.last_active_date is not null and s.last_active_date < t - 1 then
    update user_streaks set lost_streak = current_streak, lost_missed_on = last_active_date + 1,
      current_streak = 0, updated_at = now() where user_id = p_uid;
  end if;
end $$;

-- Hạn mức khôi phục của một tháng: 2 mặc định, +1 nếu tháng trước có học đủ mọi ngày (tối đa 3). Không cộng dồn, không chuyển tháng.
create or replace function public.recovery_quota(p_uid uuid, p_month date) returns table (quota int, bonus boolean)
language plpgsql stable security definer set search_path = public as $$
declare prev date := (p_month - interval '1 month')::date; n int;
begin
  select count(distinct (created_at at time zone 'Asia/Ho_Chi_Minh')::date) into n from study_sessions
   where user_id = p_uid and (created_at at time zone 'Asia/Ho_Chi_Minh')::date >= prev
     and (created_at at time zone 'Asia/Ho_Chi_Minh')::date < p_month;
  bonus := (n = (p_month - prev));
  quota := 2 + (case when bonus then 1 else 0 end);
  return next;
end $$;

create or replace function public.get_streak_status()
returns table (current_streak int, longest_streak int, last_active_date date, today_done boolean, lost_streak int,
               recoverable boolean, quota int, bonus boolean, used int, remaining int)
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.user_streaks%rowtype; t date := public.vn_today();
        m date := date_trunc('month', public.vn_today())::date; q int; b boolean; u int; rec boolean;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into user_streaks (user_id) values (uid) on conflict do nothing;
  perform public.sync_streak(uid);
  select * into s from user_streaks where user_id = uid;
  select r.quota, r.bonus into q, b from public.recovery_quota(uid, m) r;
  select count(*)::int into u from streak_recovery_records where user_id = uid and month_key = to_char(m, 'YYYY-MM');
  -- chỉ khôi phục được cho lần gián đoạn gần nhất, trong ngày ngay sau ngày bỏ lỡ, và mỗi lần gián đoạn chỉ dùng 1 lượt
  rec := s.lost_streak > 0 and s.lost_missed_on is not null and t <= s.lost_missed_on + 1 and u < q
         and not exists (select 1 from streak_recovery_records x where x.user_id = uid and x.broken_date = s.lost_missed_on);
  return query select s.current_streak, s.longest_streak, s.last_active_date, (s.last_active_date = t),
                      s.lost_streak, rec, q, b, u, greatest(q - u, 0);
end $$;

-- Khôi phục chuỗi: lấy lại chuỗi cũ, KHÔNG cộng thêm ngày bị bỏ lỡ
create or replace function public.recover_streak() returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); st record; s public.user_streaks%rowtype; t date := public.vn_today(); new_cur int;
begin
  select * into st from public.get_streak_status();
  if not st.recoverable then raise exception 'not_recoverable'; end if;
  select * into s from user_streaks where user_id = uid for update;
  if s.last_active_date = t then new_cur := s.lost_streak + s.current_streak;  -- đã học lại hôm nay: nối tiếp
  else new_cur := s.lost_streak; end if;
  insert into streak_recovery_records (user_id, broken_date, restored_streak, month_key)
  values (uid, s.lost_missed_on, new_cur, to_char(date_trunc('month', t), 'YYYY-MM'));
  update user_streaks set current_streak = new_cur, longest_streak = greatest(longest_streak, new_cur),
    last_active_date = case when last_active_date = t then t else t - 1 end,
    lost_streak = 0, lost_missed_on = null, updated_at = now() where user_id = uid;
  return new_cur;
end $$;

create or replace function public.active_days(p_days int default 90) returns setof date
language sql stable security invoker set search_path = public as $$
  select distinct (created_at at time zone 'Asia/Ho_Chi_Minh')::date as d from study_sessions
  where user_id = auth.uid() and created_at >= now() - make_interval(days => least(p_days, 400)) order by 1;
$$;

revoke execute on function public.sync_streak(uuid) from public, anon, authenticated;
revoke execute on function public.recovery_quota(uuid, date) from public, anon, authenticated;
revoke execute on function public.streak_on_activity() from public, anon, authenticated;

-- ===== Câu đã bấm "Đoán": lưu bất kể đúng hay sai (lần đánh dấu gần nhất của mỗi câu) =====
create or replace function public.guess_list(p_module text)
returns table (question_id uuid, is_correct boolean, selected_option_id uuid, answer_text text, created_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select distinct on (a.question_id) a.question_id, a.is_correct, a.selected_option_id, a.answer_text, a.created_at
  from user_answers a join questions q on q.id = a.question_id
  where a.user_id = auth.uid() and a.is_guess and q.module = p_module and not q.is_hidden
  order by a.question_id, a.created_at desc;
$$;

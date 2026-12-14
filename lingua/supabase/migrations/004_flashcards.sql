-- Giai đoạn 4: flashcard + ôn tập lặp lại ngắt quãng (SRS), xử lý phía máy chủ

-- Ghi một lần ôn. Lịch ôn tiếp theo do máy chủ tính, client không tự đặt được.
--  Chưa nhớ : ôn lại sau 10 phút, đặt lại chu kỳ, giảm hệ số dễ
--  Khó nhớ  : tăng chu kỳ chậm (x1,2, tối thiểu 1 ngày), giảm hệ số dễ
--  Đã nhớ   : chu kỳ 1 ngày, rồi 3 ngày, rồi nhân hệ số dễ (tối đa 3,0)
create or replace function public.review_card(p_vocab uuid, p_rating text)
returns timestamptz language plpgsql security invoker set search_path = public as $$
declare c flashcards%rowtype; v_ease numeric; v_int int; v_reps int; v_due timestamptz;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_rating not in ('not_remembered','hard','remembered') then raise exception 'invalid rating'; end if;
  if not exists (select 1 from vocabulary where id = p_vocab) then raise exception 'unknown word'; end if;

  select * into c from flashcards where user_id = auth.uid() and vocab_id = p_vocab;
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
  values (auth.uid(), p_vocab, v_ease, v_int, v_reps, v_due, p_rating)
  on conflict (user_id, vocab_id) do update
    set ease = excluded.ease, interval_days = excluded.interval_days, repetitions = excluded.repetitions,
        due_at = excluded.due_at, last_rating = excluded.last_rating;

  insert into review_schedule (user_id, vocab_id, rating, next_due_at) values (auth.uid(), p_vocab, p_rating, v_due);

  insert into vocab_stats (user_id, vocab_id, correct_count, wrong_count, last_seen)
  values (auth.uid(), p_vocab, (p_rating = 'remembered')::int, (p_rating = 'not_remembered')::int, now())
  on conflict (user_id, vocab_id) do update
    set correct_count = vocab_stats.correct_count + excluded.correct_count,
        wrong_count   = vocab_stats.wrong_count + excluded.wrong_count, last_seen = now();

  if p_rating = 'remembered' then
    insert into user_progress (user_id, item_type, item_id, status) values (auth.uid(), 'vocab', p_vocab, 'learned')
    on conflict (user_id, item_type, item_id) do update set status = 'learned', updated_at = now();
  end if;

  insert into study_sessions (user_id, activity, ref_id) values (auth.uid(), 'flashcard_review', p_vocab);
  return v_due;
end $$;

-- Từ mới chưa có thẻ, ưu tiên mức quan trọng cao và cấp B1–B2
create or replace function public.new_cards(p_limit int default 10, p_level text default null, p_topic uuid default null)
returns setof public.vocabulary language sql stable security invoker set search_path = public as $$
  select v.* from vocabulary v
  where (not v.is_hidden or is_admin())
    and (p_level is null or v.level = p_level) and (p_topic is null or v.topic_id = p_topic)
    and not exists (select 1 from flashcards f where f.user_id = auth.uid() and f.vocab_id = v.id)
  order by v.importance desc, case when v.level in ('B1','B2') then 1 when v.level = 'A2' then 2 else 3 end, v.word
  limit least(greatest(p_limit, 0), 50);
$$;

-- Số liệu tổng hợp; "hôm nay" tính theo múi giờ Việt Nam
create or replace function public.flashcard_summary()
returns table (due_now int, total_cards int, mature_cards int, reviewed_today int, new_available int)
language sql stable security invoker set search_path = public as $$
  select
    (select count(*)::int from flashcards where user_id = auth.uid() and due_at <= now()),
    (select count(*)::int from flashcards where user_id = auth.uid()),
    (select count(*)::int from flashcards where user_id = auth.uid() and interval_days >= 21),
    (select count(*)::int from review_schedule where user_id = auth.uid()
       and reviewed_at >= (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh')),
    (select count(*)::int from vocabulary v where (not v.is_hidden or is_admin())
       and not exists (select 1 from flashcards f where f.user_id = auth.uid() and f.vocab_id = v.id));
$$;

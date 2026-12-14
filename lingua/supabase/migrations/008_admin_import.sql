-- Giai đoạn 8: nhập file, quản trị, sao lưu
alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
    new.raw_user_meta_data->>'avatar_url', new.email) on conflict (id) do nothing;
  insert into public.user_streaks (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- Truy vết nguồn nhập để có thể xóa theo từng lần nhập
alter table public.passages add column if not exists import_file_id uuid references public.uploaded_files(id) on delete set null;
alter table public.extended_grammar_topics add column if not exists import_file_id uuid references public.uploaded_files(id) on delete set null;
alter table public.hsa_lessons add column if not exists import_file_id uuid references public.uploaded_files(id) on delete set null;
alter table public.uploaded_files drop constraint if exists uploaded_files_status_check;
alter table public.uploaded_files add constraint uploaded_files_status_check
  check (status in ('uploaded','parsed','previewed','imported','failed','removed'));

-- Phát hiện trùng lặp trước khi nhập
create or replace function public.vocab_existing(p_words text[]) returns table (id uuid, word text, pos text)
language sql stable security invoker set search_path = public as $$
  select v.id, v.word, v.pos from vocabulary v where lower(v.word) = any (select lower(x) from unnest(p_words) x);
$$;
create or replace function public.questions_existing(p_module text, p_stems text[]) returns table (id uuid, stem text)
language sql stable security invoker set search_path = public as $$
  select q.id, q.stem from questions q
  where q.module = p_module and q.exam_id is null and lower(trim(q.stem)) = any (select lower(trim(x)) from unnest(p_stems) x);
$$;

-- Quản lý người dùng
create or replace function public.admin_user_list()
returns table (id uuid, email text, display_name text, role text, created_at timestamptz,
               last_active_date date, current_streak int, learned_words int, quizzes int)
language sql stable security definer set search_path = public as $$
  select p.id, p.email, p.display_name, p.role, p.created_at, s.last_active_date, coalesce(s.current_streak, 0),
    (select count(*)::int from user_progress up where up.user_id = p.id and up.item_type = 'vocab' and up.status = 'learned'),
    (select count(*)::int from exam_results er where er.user_id = p.id and er.submitted_at is not null)
  from profiles p left join user_streaks s on s.user_id = p.id
  where public.is_admin() order by p.created_at desc;
$$;
create or replace function public.admin_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_role not in ('user','admin') then raise exception 'invalid role'; end if;
  if p_user = auth.uid() and p_role <> 'admin' then raise exception 'cannot_demote_self'; end if;
  update profiles set role = p_role where id = p_user;
end $$;

-- Xóa toàn bộ nội dung đã nhập từ một file (không đụng tới bản ghi được CẬP NHẬT từ file khác)
-- Lưu ý: xóa từ vựng/câu hỏi sẽ xóa luôn dữ liệu học của người dùng gắn với chúng (yêu thích, tiến độ, câu trả lời).
create or replace function public.admin_delete_import(p_file uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a int; b int; c int; d int; e int; f int;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from vocabulary where import_file_id = p_file; get diagnostics a = row_count;
  delete from questions where import_file_id = p_file; get diagnostics b = row_count;
  delete from mock_exams where import_file_id = p_file; get diagnostics c = row_count;
  delete from passages where import_file_id = p_file; get diagnostics d = row_count;
  delete from extended_grammar_topics where import_file_id = p_file; get diagnostics e = row_count;
  delete from hsa_lessons where import_file_id = p_file; get diagnostics f = row_count;
  update uploaded_files set status = 'removed' where id = p_file;
  return jsonb_build_object('vocabulary', a, 'questions', b, 'exams', c, 'passages', d, 'extended', e, 'hsa_lessons', f);
end $$;

-- Kho lưu file gốc (riêng tư, chỉ Admin)
insert into storage.buckets (id, name, public) values ('imports', 'imports', false) on conflict (id) do nothing;
drop policy if exists imports_admin_all on storage.objects;
create policy imports_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'imports' and public.is_admin()) with check (bucket_id = 'imports' and public.is_admin());

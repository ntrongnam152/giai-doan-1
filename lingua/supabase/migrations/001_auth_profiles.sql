-- Giai đoạn 1: hồ sơ người dùng, phân quyền Admin, streak (chỉ đọc từ client)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url   text,
  role         text not null default 'user' check (role in ('user','admin')),
  daily_goal   int  not null default 10 check (daily_goal between 1 and 200),
  created_at   timestamptz not null default now()
);

create table if not exists public.user_streaks (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  current_streak   int  not null default 0,
  longest_streak   int  not null default 0,
  last_active_date date,
  updated_at       timestamptz not null default now()
);

-- Hàm kiểm tra quyền (security definer để tránh đệ quy RLS)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Tự tạo hồ sơ + streak khi có tài khoản mới
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
    new.raw_user_meta_data->>'avatar_url'
  ) on conflict (id) do nothing;
  insert into public.user_streaks (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles     enable row level security;
alter table public.user_streaks enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());

-- Người dùng sửa hồ sơ của mình nhưng KHÔNG được tự đổi role
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

-- Streak: client chỉ đọc. Ghi/khôi phục qua hàm phía máy chủ (Giai đoạn 7).
drop policy if exists streaks_select on public.user_streaks;
create policy streaks_select on public.user_streaks for select
  using (user_id = auth.uid() or public.is_admin());

-- Bổ sung hồ sơ cho tài khoản đã tồn tại trước khi chạy file này
insert into public.profiles (id, display_name)
select id, split_part(email,'@',1) from auth.users on conflict (id) do nothing;
insert into public.user_streaks (user_id) select id from auth.users on conflict do nothing;

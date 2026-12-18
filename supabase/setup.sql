-- NBA2K 팀 스케줄: 팀 명단 + 요청하기 설정
-- Supabase 대시보드 → SQL Editor 에 통째로 붙여넣고 Run 하세요.
-- ⚠️ 맨 아래 '여기에_비밀번호' 를 바꾼 뒤 실행하세요. 바꾼 비밀번호는 이 파일(GitHub)에 저장하지 마세요.

-- 1) 팀 명단 (누구나 읽기만 가능, 수정은 구단주 함수로만)
create table if not exists public.roster (
  name text primary key check (char_length(name) between 1 and 20),
  roles smallint[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.roster enable row level security;
drop policy if exists roster_read on public.roster;
create policy roster_read on public.roster for select to anon, authenticated using (true);

insert into public.roster (name, roles, created_at) values
  ('ggWorker',   '{1,3}',   now()),
  ('Grracias',   '{2,3,4}', now() + interval '1 second'),
  ('JustGodori', '{3,4,5}', now() + interval '2 second'),
  ('jin_0857',   '{3,5}',   now() + interval '3 second'),
  ('HO-SHIN',    '{5}',     now() + interval '4 second')
on conflict (name) do nothing;

-- 2) 요청하기 (누구나 보내기만 가능, 읽기는 구단주 함수로만)
create table if not exists public.requests (
  id bigint generated always as identity primary key,
  category text not null check (category in ('team','1','2','3','4','5')),
  member text not null check (char_length(member) between 1 and 20),
  message text not null check (char_length(message) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.requests enable row level security;
drop policy if exists requests_insert on public.requests;
create policy requests_insert on public.requests for insert to anon, authenticated with check (true);
-- 이름 없는(익명) 요청은 받지 않아요. 예전에 만든 테이블에도 적용돼요.
alter table public.requests drop constraint if exists requests_member_required;
alter table public.requests add constraint requests_member_required
  check (member is not null and char_length(trim(member)) > 0) not valid;
-- select 정책이 없으므로 일반 접속으로는 아무도 요청 내용을 읽을 수 없어요.

-- 3) 구단주 비밀번호 (밖에서 읽을 수 없는 비공개 테이블)
create table if not exists public.owner_secret (id int primary key default 1 check (id = 1), pass text not null);
alter table public.owner_secret enable row level security;
revoke all on public.owner_secret from anon, authenticated;

create or replace function public.owner_check(pass text) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from owner_secret s where s.pass = owner_check.pass);
$$;

create or replace function public.roster_save(pass text, p_name text, p_roles smallint[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not owner_check(pass) then raise exception 'not allowed'; end if;
  insert into roster (name, roles) values (trim(p_name), p_roles)
  on conflict (name) do update set roles = excluded.roles;
end $$;

create or replace function public.roster_delete(pass text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not owner_check(pass) then raise exception 'not allowed'; end if;
  delete from roster where name = p_name;
end $$;

create or replace function public.requests_list(pass text) returns setof public.requests
language plpgsql security definer set search_path = public stable as $$
begin
  if not owner_check(pass) then raise exception 'not allowed'; end if;
  return query select * from requests order by created_at desc limit 500;
end $$;

create or replace function public.requests_delete(pass text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not owner_check(pass) then raise exception 'not allowed'; end if;
  delete from requests where id = p_id;
end $$;

-- 4) 사이트(공개 키)에서 쓸 권한만 허용
grant select on public.roster to anon, authenticated;
grant insert on public.requests to anon, authenticated;
grant execute on function public.owner_check(text), public.roster_save(text,text,smallint[]),
  public.roster_delete(text,text), public.requests_list(text), public.requests_delete(text,bigint)
  to anon, authenticated;

-- 구단주 비밀번호 설정 (나중에 바꿀 때도 이 줄만 다시 실행)
insert into public.owner_secret (id, pass) values (1, '여기에_비밀번호')
on conflict (id) do update set pass = excluded.pass;

notify pgrst, 'reload schema';

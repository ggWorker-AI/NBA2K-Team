-- NBA2K 팀 스케줄: 이름 + PIN 로그인, 본인 기록만 수정 (구단주는 전체)
-- setup.sql 다음에 실행하세요. 여러 번 실행해도 안전해요.
-- 이 파일은 기존 기능을 막지 않아요. 새 화면을 배포한 뒤 03_lockdown.sql 을 실행하세요.

-- PIN (암호화 저장, 구단주도 원래 숫자를 볼 수 없어요) — 사이트에서 직접 읽을 수 없어요
create table if not exists public.member_auth (
  name text primary key references public.roster(name) on delete cascade on update cascade,
  pin_hash text not null,
  fail_count int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.member_auth enable row level security;
revoke all on public.member_auth from anon, authenticated;

-- 로그인한 기기마다 하나씩 생기는 열쇠(토큰)
create table if not exists public.member_session (
  token text primary key,
  name text not null references public.roster(name) on delete cascade on update cascade,
  created_at timestamptz not null default now(),
  last_used timestamptz not null default now()
);
alter table public.member_session enable row level security;
revoke all on public.member_session from anon, authenticated;

-- ---------- 내부 도우미 ----------
-- 토큰 → 이름 (없거나 180일 넘게 안 쓰면 다시 로그인)
create or replace function public._who(p_token text) returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  update member_session set last_used = now()
   where token = p_token and last_used > now() - interval '180 days'
   returning name into v;
  if v is null then raise exception 'login required'; end if;
  return v;
end $$;

create or replace function public._is_owner(p_name text) returns boolean
language sql immutable as $$ select p_name = 'ggWorker' $$;

create or replace function public._owner(p_token text) returns text
language plpgsql security definer set search_path = public as $$
declare v text := _who(p_token);
begin
  if not _is_owner(v) then raise exception 'not allowed'; end if;
  return v;
end $$;

-- ---------- 로그인 ----------
create or replace function public.login_status(p_name text) returns text
language sql security definer set search_path = public stable as $$
  select case
    when not exists (select 1 from roster where name = p_name) then 'unknown'
    when exists (select 1 from member_auth where name = p_name) then 'pin'
    else 'new' end;
$$;

-- PIN 이 없으면 새로 만들고, 있으면 확인. 5번 틀리면 10분 잠금.
-- 구단주는 처음 PIN 을 만들 때 구단주 비밀번호(owner_secret)가 필요해요.
create or replace function public.login(p_name text, p_pin text, p_owner_pass text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare a member_auth; t text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return json_build_object('error', 'PIN은 숫자 4자리예요'); end if;
  if not exists (select 1 from roster where name = p_name) then return json_build_object('error', '팀 명단에 없는 이름이에요'); end if;
  select * into a from member_auth where name = p_name for update;
  if a.name is null then
    if _is_owner(p_name) and not exists (select 1 from owner_secret where pass = p_owner_pass) then
      return json_build_object('error', '구단주 비밀번호가 맞지 않아요');
    end if;
    insert into member_auth (name, pin_hash) values (p_name, crypt(p_pin, gen_salt('bf')));
  else
    if a.locked_until > now() then return json_build_object('error', '여러 번 틀려서 잠겼어요. 10분 뒤에 다시 해주세요'); end if;
    if a.pin_hash <> crypt(p_pin, a.pin_hash) then
      update member_auth set fail_count = fail_count + 1,
             locked_until = case when fail_count + 1 >= 5 then now() + interval '10 minutes' end
       where name = p_name;
      return json_build_object('error', 'PIN이 맞지 않아요 (' || least(a.fail_count + 1, 5) || '/5)');
    end if;
    update member_auth set fail_count = 0, locked_until = null where name = p_name;
  end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into member_session (token, name) values (t, p_name);
  return json_build_object('token', t, 'name', p_name, 'owner', _is_owner(p_name));
end $$;

create or replace function public.whoami(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare v text := _who(p_token);
begin
  return json_build_object('name', v, 'owner', _is_owner(v));
end $$;

create or replace function public.logout(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from member_session where token = p_token;
$$;

-- ---------- 출석·시간 (본인만, 구단주는 전체) ----------
create or replace function public.att_save(p_token text, p_day date, p_status text, p_start text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  if p_status not in ('참석', '불참') then raise exception '참석/불참 중에 골라주세요'; end if;
  insert into attendance (member, day, status) values (me, p_day, p_status)
  on conflict (member, day) do update set status = excluded.status;
  if p_status = '불참' then
    delete from availability where member = me and day = p_day;
  else
    if p_start !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception '시간 형식이 맞지 않아요'; end if;
    insert into availability (member, day, start_time, end_time) values (me, p_day, p_start, '')
    on conflict (member, day) do update set start_time = excluded.start_time;
  end if;
end $$;

create or replace function public.att_delete(p_token text, p_member text, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  if p_member <> me and not _is_owner(me) then raise exception 'not allowed'; end if;
  delete from attendance where member = p_member and day = p_day;
  delete from availability where member = p_member and day = p_day;
end $$;

-- ---------- 영상 (본인만, 구단주는 전체) ----------
create or replace function public.video_add(p_token text, p_url text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  if p_url !~ '^https?://' or char_length(p_url) > 500 then raise exception '링크가 올바르지 않아요'; end if;
  insert into videos (member, url, title) values (me, p_url, nullif(left(trim(p_title), 60), ''));
end $$;

create or replace function public.video_update(p_token text, p_id bigint, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  update videos set title = nullif(left(trim(p_title), 60), '')
   where id = p_id and (member = me or _is_owner(me));
  if not found then raise exception 'not allowed'; end if;
end $$;

create or replace function public.video_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  delete from videos where id = p_id and (member = me or _is_owner(me));
  if not found then raise exception 'not allowed'; end if;
end $$;

-- ---------- 요청하기 (보낸 사람은 로그인한 사람으로 자동 기록) ----------
create or replace function public.request_send(p_token text, p_category text, p_message text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  insert into requests (category, member, message) values (p_category, me, trim(p_message));
end $$;

create or replace function public.requests_list2(p_token text) returns setof public.requests
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  return query select * from requests order by created_at desc limit 500;
end $$;

create or replace function public.requests_delete2(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  delete from requests where id = p_id;
end $$;

-- ---------- 팀원 관리 (구단주만) ----------
create or replace function public.roster_admin(p_token text)
returns table (name text, roles smallint[], has_pin boolean)
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  return query select r.name, r.roles, exists (select 1 from member_auth m where m.name = r.name)
    from roster r order by r.created_at, r.name;
end $$;

create or replace function public.roster_save2(p_token text, p_name text, p_roles smallint[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  if char_length(trim(p_name)) not between 1 and 20 then raise exception '닉네임은 1~20자예요'; end if;
  insert into roster (name, roles) values (trim(p_name), p_roles)
  on conflict (name) do update set roles = excluded.roles;
end $$;

create or replace function public.roster_delete2(p_token text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  if _is_owner(p_name) then raise exception '구단주는 삭제할 수 없어요'; end if;
  delete from roster where name = p_name;  -- PIN·로그인 기록도 같이 지워져요
end $$;

-- PIN 초기화: 다음 로그인 때 새 PIN 을 만들고, 모든 기기에서 로그아웃돼요
create or replace function public.pin_reset(p_token text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  delete from member_auth where name = p_name;
  delete from member_session where name = p_name;
end $$;

-- ---------- 권한 ----------
revoke execute on function public._who(text), public._owner(text) from public, anon, authenticated;
grant execute on function
  public.login_status(text), public.login(text,text,text), public.whoami(text), public.logout(text),
  public.att_save(text,date,text,text), public.att_delete(text,text,date),
  public.video_add(text,text,text), public.video_update(text,bigint,text), public.video_delete(text,bigint),
  public.request_send(text,text,text), public.requests_list2(text), public.requests_delete2(text,bigint),
  public.roster_admin(text), public.roster_save2(text,text,smallint[]), public.roster_delete2(text,text),
  public.pin_reset(text,text)
  to anon, authenticated;

notify pgrst, 'reload schema';

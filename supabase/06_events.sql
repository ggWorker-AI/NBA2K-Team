-- NBA2K 팀 스케줄: 이벤트 (구단주만 작성) + 팀명 제안·다수결 투표
-- 여러 번 실행해도 안전해요.

-- 앱 설정 (팀 이름 등) — 누구나 읽기
create table if not exists public.app_settings (key text primary key, value text);
alter table public.app_settings enable row level security;
drop policy if exists read_all on public.app_settings;
create policy read_all on public.app_settings for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;

-- 이벤트: kind = 'notice'(공지) | 'team_name'(팀명 정하기)
create table if not exists public.events (
  id bigint generated always as identity primary key,
  kind text not null default 'notice' check (kind in ('notice', 'team_name')),
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 2000),
  vote_at timestamptz,            -- 팀명: 이 시각까지 제안, 이 시각부터 투표
  status text not null default 'open' check (status in ('open', 'decided')),
  result text,
  created_at timestamptz not null default now()
);
create table if not exists public.event_proposals (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events(id) on delete cascade,
  member text not null,
  name text not null check (char_length(name) between 1 and 20),
  created_at timestamptz not null default now()
);
create unique index if not exists event_proposals_name_key on public.event_proposals (event_id, lower(name));
create table if not exists public.event_votes (
  event_id bigint not null references public.events(id) on delete cascade,
  member text not null,
  proposal_id bigint not null references public.event_proposals(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, member)
);
alter table public.events enable row level security;
alter table public.event_proposals enable row level security;
alter table public.event_votes enable row level security;
revoke all on public.events, public.event_proposals, public.event_votes from anon, authenticated;

-- ---------- 결과 확정 (팀명이면 앱 이름도 바꿔요) ----------
create or replace function public._event_finish(p_event bigint, p_proposal bigint) returns text
language plpgsql security definer set search_path = public as $$
declare e events; nm text;
begin
  select * into e from events where id = p_event;
  select name into nm from event_proposals where id = p_proposal and event_id = p_event;
  if nm is null then raise exception '안건을 찾을 수 없어요'; end if;
  update events set status = 'decided', result = nm where id = p_event;
  if e.kind = 'team_name' then
    insert into app_settings (key, value) values ('team_name', nm)
    on conflict (key) do update set value = excluded.value;
  end if;
  return nm;
end $$;

-- 1등 안건 (동점이면 null)
create or replace function public._event_top(p_event bigint) returns bigint
language sql security definer set search_path = public stable as $$
  with c as (select proposal_id, count(*) n from event_votes where event_id = p_event group by proposal_id)
  select case when (select count(*) from c where n = (select max(n) from c)) = 1
              then (select proposal_id from c order by n desc limit 1) end;
$$;

-- ---------- 읽기: 이벤트 목록 ----------
-- 투표 중에는 득표수를 숨기고(구단주만 봄), 결정되면 모두에게 공개해요. 제안한 사람은 구단주만 봐요.
create or replace function public.events_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); own boolean := _is_owner(me);
begin
  return coalesce((
    select json_agg(json_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'body', e.body, 'vote_at', e.vote_at,
      'status', e.status, 'result', e.result, 'created_at', e.created_at,
      'phase', case when e.status = 'decided' then 'decided'
                    when e.kind <> 'team_name' then 'notice'
                    when e.vote_at is null or now() < e.vote_at then 'propose' else 'vote' end,
      'my_count', (select count(*) from event_proposals p where p.event_id = e.id and p.member = me),
      'my_vote', (select proposal_id from event_votes v where v.event_id = e.id and v.member = me),
      'voted', (select count(*) from event_votes v where v.event_id = e.id),
      'members', (select count(*) from roster),
      'waiting', case when own then (select coalesce(json_agg(r.name order by r.name), '[]') from roster r
                   where not exists (select 1 from event_votes v where v.event_id = e.id and v.member = r.name)) end,
      'proposals', (select coalesce(json_agg(json_build_object(
          'id', p.id, 'name', p.name, 'mine', p.member = me,
          'by', case when own then p.member end,
          'votes', case when own or e.status = 'decided'
                        then (select count(*) from event_votes v where v.proposal_id = p.id) end
        ) order by p.created_at), '[]') from event_proposals p where p.event_id = e.id)
    ) order by e.created_at desc)
    from events e), '[]');
end $$;

-- ---------- 구단주: 이벤트 쓰기·지우기·결정 ----------
create or replace function public.event_save(p_token text, p_id bigint, p_kind text, p_title text, p_body text, p_vote_at timestamptz)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  perform _owner(p_token);
  if p_kind = 'team_name' and p_vote_at is null then raise exception '투표 시작 시간을 정해주세요'; end if;
  if p_id is null then
    insert into events (kind, title, body, vote_at) values (p_kind, trim(p_title), coalesce(p_body, ''), p_vote_at) returning id into v;
  else
    update events set kind = p_kind, title = trim(p_title), body = coalesce(p_body, ''), vote_at = p_vote_at
     where id = p_id returning id into v;
  end if;
  return v;
end $$;

create or replace function public.event_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _owner(p_token);
  delete from events where id = p_id;
end $$;

-- 투표 마감: p_proposal 이 없으면 1등으로, 동점이면 구단주가 고른 안건으로
create or replace function public.event_decide(p_token text, p_event bigint, p_proposal bigint) returns text
language plpgsql security definer set search_path = public as $$
declare pid bigint := p_proposal;
begin
  perform _owner(p_token);
  if pid is null then pid := _event_top(p_event); end if;
  if pid is null then raise exception '동점이에요. 이름을 골라서 결정해주세요'; end if;
  return _event_finish(p_event, pid);
end $$;

-- ---------- 팀원: 팀명 제안 (한 사람당 2개, 투표 시작 전까지) ----------
create or replace function public.proposal_add(p_token text, p_event bigint, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); e events; nm text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  select * into e from events where id = p_event for update;
  if e.id is null or e.kind <> 'team_name' then raise exception '이벤트를 찾을 수 없어요'; end if;
  if e.status = 'decided' or now() >= e.vote_at then raise exception '제안 기간이 끝났어요'; end if;
  if char_length(nm) not between 1 and 20 then raise exception '이름은 1~20자예요'; end if;
  if (select count(*) from event_proposals where event_id = p_event and member = me) >= 2 then
    raise exception '안건은 2개까지만 낼 수 있어요';
  end if;
  if exists (select 1 from event_proposals where event_id = p_event and lower(name) = lower(nm)) then
    raise exception '이미 제안된 이름이에요';
  end if;
  insert into event_proposals (event_id, member, name) values (p_event, me, nm);
end $$;

-- 내 안건 지우기 (투표 시작 전) / 구단주는 언제든
create or replace function public.proposal_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); p event_proposals; e events;
begin
  select * into p from event_proposals where id = p_id;
  if p.id is null then return; end if;
  select * into e from events where id = p.event_id;
  if not _is_owner(me) and (p.member <> me or now() >= e.vote_at or e.status = 'decided') then
    raise exception 'not allowed';
  end if;
  delete from event_proposals where id = p_id;
end $$;

-- ---------- 팀원: 투표 (투표 시작 후, 결정 전까지 바꿀 수 있어요) ----------
-- 명단의 모든 인원이 투표하면 자동으로 결정해요 (동점이면 구단주가 결정).
create or replace function public.vote_cast(p_token text, p_event bigint, p_proposal bigint) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); e events; top bigint; nm text;
begin
  select * into e from events where id = p_event for update;
  if e.id is null or e.kind <> 'team_name' then raise exception '이벤트를 찾을 수 없어요'; end if;
  if e.status = 'decided' then raise exception '이미 결정됐어요'; end if;
  if now() < e.vote_at then raise exception '아직 투표 시간이 아니에요'; end if;
  if not exists (select 1 from event_proposals where id = p_proposal and event_id = p_event) then
    raise exception '안건을 찾을 수 없어요';
  end if;
  insert into event_votes (event_id, member, proposal_id) values (p_event, me, p_proposal)
  on conflict (event_id, member) do update set proposal_id = excluded.proposal_id, created_at = now();
  if (select count(*) from event_votes v join roster r on r.name = v.member where v.event_id = p_event)
     >= (select count(*) from roster) then
    top := _event_top(p_event);
    if top is not null then nm := _event_finish(p_event, top); end if;
    return json_build_object('done', true, 'result', nm, 'tie', top is null);
  end if;
  return json_build_object('done', false);
end $$;

-- ---------- 권한 ----------
revoke execute on function public._event_finish(bigint,bigint), public._event_top(bigint) from public, anon, authenticated;
grant execute on function
  public.events_list(text),
  public.event_save(text,bigint,text,text,text,timestamptz), public.event_delete(text,bigint),
  public.event_decide(text,bigint,bigint),
  public.proposal_add(text,bigint,text), public.proposal_delete(text,bigint),
  public.vote_cast(text,bigint,bigint)
  to anon, authenticated;

-- 첫 이벤트: 팀명 정하기 (12/21 월 오후 9시 한국 시간에 투표 시작)
insert into public.events (kind, title, body, vote_at)
select 'team_name', '팀명 정하기',
       '우리 팀 이름을 정해요!' || chr(10) ||
       '· 투표 전까지 한 사람당 이름 2개까지 제안할 수 있어요.' || chr(10) ||
       '· 12월 21일(월) 오후 9시부터 다수결 투표를 해요.' || chr(10) ||
       '· 모두 투표하면 가장 많이 받은 이름으로 앱 이름이 바뀌어요.',
       '2026-12-21 21:00:00+09'
where not exists (select 1 from public.events where kind = 'team_name');

notify pgrst, 'reload schema';

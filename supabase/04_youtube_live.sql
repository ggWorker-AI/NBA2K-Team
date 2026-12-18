-- NBA2K 팀 스케줄: 구단주 유튜브 라이브를 "공유된 영상"에 자동 등록
-- 15분마다 유튜브 채널의 라이브 목록(RSS)을 읽어서 새 라이브를 videos 에 넣어요.
-- 구단주가 지운 영상은 다시 들어오지 않아요. 여러 번 실행해도 안전해요.

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

-- 영상에 출처 표시
alter table public.videos add column if not exists source text;
alter table public.videos add column if not exists yt_id text;
create unique index if not exists videos_yt_id_key on public.videos (yt_id) where yt_id is not null;

-- 이미 가져온 라이브 (지워도 다시 안 들어오게)
create table if not exists public.yt_seen (yt_id text primary key, seen_at timestamptz not null default now());
alter table public.yt_seen enable row level security;
revoke all on public.yt_seen from anon, authenticated;

-- 채널 설정
create table if not exists public.yt_config (
  id int primary key default 1 check (id = 1),
  handle text not null,
  channel_id text,
  last_sync timestamptz,
  last_error text
);
alter table public.yt_config enable row level security;
revoke all on public.yt_config from anon, authenticated;
insert into public.yt_config (id, handle) values (1, '@eles1008')
on conflict (id) do update set handle = excluded.handle;

create or replace function public.yt_sync() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  c yt_config; html text; st int; body text; n int := 0; e record;
begin
  select * into c from yt_config where id = 1;
  -- 채널 ID 찾기 (처음 한 번)
  if c.channel_id is null then
    select content into html from http_get('https://www.youtube.com/' || c.handle);
    c.channel_id := coalesce(substring(html from '"externalId":"(UC[A-Za-z0-9_-]{22})"'),
                             substring(html from 'channel_id=(UC[A-Za-z0-9_-]{22})'));
    if c.channel_id is null then
      update yt_config set last_sync = now(), last_error = '채널 ID를 찾지 못했어요' where id = 1;
      return 0;
    end if;
    update yt_config set channel_id = c.channel_id where id = 1;
  end if;
  -- 라이브 전용 재생목록(UULV...) RSS
  select status, content into st, body
    from http_get('https://www.youtube.com/feeds/videos.xml?playlist_id=UULV' || substr(c.channel_id, 3));
  if st <> 200 then
    update yt_config set last_sync = now(), last_error = '라이브 목록 응답 ' || st where id = 1;
    return 0;
  end if;
  for e in
    select * from xmltable(
      xmlnamespaces('http://www.w3.org/2005/Atom' as a, 'http://www.youtube.com/xml/schemas/2015' as yt),
      '/a:feed/a:entry' passing xmlparse(document body)
      columns vid text path 'yt:videoId', title text path 'a:title', pub timestamptz path 'a:published')
  loop
    continue when e.vid is null or exists (select 1 from yt_seen where yt_id = e.vid);
    insert into yt_seen (yt_id) values (e.vid);
    insert into videos (member, url, title, created_at, source, yt_id)
    values ('ggWorker', 'https://www.youtube.com/watch?v=' || e.vid, left(e.title, 100),
            coalesce(e.pub, now()), 'youtube_live', e.vid)
    on conflict (yt_id) where yt_id is not null do nothing;
    n := n + 1;
  end loop;
  update yt_config set last_sync = now(), last_error = null where id = 1;
  return n;
end $$;
revoke execute on function public.yt_sync() from public, anon, authenticated;

-- 구단주가 화면에서 "지금 불러오기"
create or replace function public.yt_sync_now(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare n int; c yt_config;
begin
  perform _owner(p_token);
  n := yt_sync();
  select * into c from yt_config where id = 1;
  return json_build_object('added', n, 'error', c.last_error);
end $$;
grant execute on function public.yt_sync_now(text) to anon, authenticated;

-- 15분마다 자동 실행
select cron.unschedule(jobid) from cron.job where jobname = 'yt_live_sync';
select cron.schedule('yt_live_sync', '*/15 * * * *', 'select public.yt_sync()');

notify pgrst, 'reload schema';

-- 첫 동기화
select public.yt_sync() as added, (select last_error from public.yt_config) as error;

-- 지금 라이브 중인지 2분마다 확인 (채널 "라이브" 탭에서 LIVE 표시가 붙은 영상)
-- 라이브 중이면 yt_config.live_id 에 적고, 영상 목록(videos)에도 바로 넣어요. 끝나면 live_id 비움.
-- (RSS가 막혀도 라이브는 이걸로 들어와요)
alter table public.yt_config add column if not exists live_id text;
alter table public.yt_config add column if not exists live_title text;
alter table public.yt_config add column if not exists live_checked timestamptz;

create or replace function public.yt_live_check() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c yt_config; st int; body text; v text; t text;
begin
  select * into c from yt_config where id = 1;
  if c.channel_id is null then return null; end if;
  select status, content into st, body from http_get('https://www.youtube.com/channel/' || c.channel_id || '/streams');
  if st <> 200 then update yt_config set live_checked = now() where id = 1; return c.live_id; end if;
  select substring(s from '"contentId":"([A-Za-z0-9_-]{11})"'), substring(s from '"title":[{]"content":"([^"]*)"')
    into v, t
    from regexp_split_to_table(body, '"lockupViewModel":[{]') with ordinality x(s, ord)
   where ord > 1 and position('THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE' in s) > 0
   order by ord limit 1;
  t := replace(replace(t, '\u0026', '&'), '\"', '"');
  update yt_config set live_id = v, live_title = t, live_checked = now() where id = 1;
  if v is not null and not exists (select 1 from yt_seen where yt_id = v) then
    insert into yt_seen (yt_id) values (v);
    insert into videos (member, url, title, created_at, source, yt_id)
    values ('ggWorker', 'https://www.youtube.com/watch?v=' || v, left(coalesce(t, '라이브'), 100), now(), 'youtube_live', v)
    on conflict (yt_id) where yt_id is not null do nothing;
  end if;
  return v;
exception when others then
  update yt_config set live_checked = now() where id = 1;
  return null;
end $$;
revoke execute on function public.yt_live_check() from public, anon, authenticated;

-- 앱에서 읽기: 지금 라이브 영상 ID (10분 넘게 확인 못 했으면 없음으로)
create or replace function public.yt_now() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('id', live_id, 'title', live_title)
    from yt_config where id = 1 and live_id is not null and live_checked > now() - interval '10 minutes';
$$;
grant execute on function public.yt_now() to anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'yt_live_now';
select cron.schedule('yt_live_now', '*/2 * * * *', 'select public.yt_live_check()');
notify pgrst, 'reload schema';
select public.yt_live_check();

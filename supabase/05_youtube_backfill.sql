-- NBA2K 팀 스케줄: 예전 유튜브 라이브 한 번에 채우기 (04_youtube_live.sql 다음에 한 번만)
-- RSS 는 최근 15개만 주기 때문에, 라이브 재생목록 페이지에서 나머지를 찾아 넣어요.
-- 이미 있거나 구단주가 지운 라이브는 건너뛰어요. 여러 번 실행해도 안전해요.

create or replace function public.yt_backfill() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  c yt_config; html text; st int; r record; t text; oj text; base timestamptz; n int := 0;
begin
  select * into c from yt_config where id = 1;
  if c.channel_id is null then raise exception '먼저 04_youtube_live.sql 을 실행하세요'; end if;
  select status, content into st, html
    from http_get('https://www.youtube.com/playlist?list=UULV' || substr(c.channel_id, 3));
  if st <> 200 then raise exception '재생목록 응답 %', st; end if;
  -- 이미 있는 라이브 중 가장 오래된 것보다 앞 날짜로 넣어서 순서를 지켜요 (정확한 날짜는 유튜브에서 확인)
  select coalesce(min(created_at), now()) into base from videos where source = 'youtube_live';
  for r in
    select m[1] as vid, min(o) as pos
      from regexp_matches(html, '"playlistVideoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"', 'g') with ordinality as x(m, o)
     group by m[1] order by min(o)
  loop
    continue when exists (select 1 from yt_seen where yt_id = r.vid);
    t := null;
    select content into oj from http_get('https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=' || r.vid);
    begin t := oj::json ->> 'title'; exception when others then t := null; end;
    insert into yt_seen (yt_id) values (r.vid);
    insert into videos (member, url, title, created_at, source, yt_id)
    values ('ggWorker', 'https://www.youtube.com/watch?v=' || r.vid, left(coalesce(t, '유튜브 라이브'), 100),
            base - make_interval(mins => r.pos::int), 'youtube_live', r.vid)
    on conflict (yt_id) where yt_id is not null do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.yt_backfill() from public, anon, authenticated;

select public.yt_backfill() as added;

-- 복기하기: 유튜브 구간 움짤 (영상 ID + 시작 초 + 길이). 앱에서 소리 없이 그 구간만 반복 재생.
-- 피드백 하나에 최대 6개, 쓴 사람(또는 구단주)만 추가. 여러 번 실행해도 안전해요.
alter table public.review_notes add column if not exists clips jsonb not null default '[]'::jsonb;

create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', n.id, 'role', n.role, 'target', n.target, 'author', n.author, 'body', n.body,
                   'images', n.images, 'clips', n.clips,
                   'photos', (select json_agg(p.id order by p.idx, p.id) from review_photos p where p.note_id = n.id),
                   'created_at', n.created_at) order by n.created_at desc) from review_notes n), '[]'::json);
end $$;

create or replace function public.review_clip_add(p_token text, p_note bigint, p_video text, p_start int, p_dur int) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); a text; c jsonb;
begin
  select author, clips into a, c from review_notes where id = p_note for update;
  if a is null then raise exception '피드백을 찾을 수 없어요'; end if;
  if a <> me and not _is_owner(me) then raise exception 'not allowed'; end if;
  if p_video !~ '^[A-Za-z0-9_-]{11}$' then raise exception '유튜브 링크를 확인해주세요'; end if;
  if p_start is null or p_start < 0 or p_start > 86400 then raise exception '시작 시간을 확인해주세요'; end if;
  if p_dur is null or p_dur not between 3 and 30 then raise exception '길이는 3~30초예요'; end if;
  if jsonb_array_length(c) >= 6 then raise exception '영상 구간은 6개까지예요'; end if;
  update review_notes set clips = c || jsonb_build_array(jsonb_build_object('v', p_video, 's', p_start, 'd', p_dur)) where id = p_note;
end $$;
revoke all on function public.review_clip_add(text, bigint, text, int, int) from public;
grant execute on function public.review_clip_add(text, bigint, text, int, int) to anon, authenticated;

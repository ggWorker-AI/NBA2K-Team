-- 복기하기: 편집할 때 유튜브 구간을 넣거나 바꾸거나 지우기 (피드백 하나에 구간 1개).
-- p_video 가 null 이면 구간을 지워요. 쓴 사람 또는 구단주만. 여러 번 실행해도 안전해요.
create or replace function public.review_clip_set(p_token text, p_note bigint, p_video text, p_start int, p_dur int) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); a text;
begin
  select author into a from review_notes where id = p_note for update;
  if a is null then raise exception '피드백을 찾을 수 없어요'; end if;
  if a <> me and not _is_owner(me) then raise exception 'not allowed'; end if;
  if p_video is null then update review_notes set clips = '[]'::jsonb where id = p_note; return; end if;
  if p_video !~ '^[A-Za-z0-9_-]{11}$' then raise exception '유튜브 링크를 확인해주세요'; end if;
  if p_start is null or p_start < 0 or p_start > 86400 then raise exception '시작 시간을 확인해주세요'; end if;
  if p_dur is null or p_dur not between 3 and 30 then raise exception '길이는 3~30초예요'; end if;
  update review_notes set clips = jsonb_build_array(jsonb_build_object('v', p_video, 's', p_start, 'd', p_dur)) where id = p_note;
end $$;
revoke all on function public.review_clip_set(text, bigint, text, int, int) from public;
grant execute on function public.review_clip_set(text, bigint, text, int, int) to anon, authenticated;

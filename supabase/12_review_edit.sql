-- 복기하기: 피드백 내용 고치기 (쓴 사람 또는 구단주). 여러 번 실행해도 안전해요.
create or replace function public.review_edit(p_token text, p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); a text; b text := btrim(coalesce(p_body, ''));
begin
  select author into a from review_notes where id = p_id for update;
  if a is null then raise exception '피드백을 찾을 수 없어요'; end if;
  if a <> me and not _is_owner(me) then raise exception 'not allowed'; end if;
  if b = '' then raise exception '내용을 적어주세요'; end if;
  update review_notes set body = left(b, 1000) where id = p_id;
end $$;
revoke all on function public.review_edit(text, bigint, text) from public;
grant execute on function public.review_edit(text, bigint, text) to anon, authenticated;

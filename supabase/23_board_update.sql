-- 전술보드 편집: 제목 바꾸기 + (다시 녹화했으면) 움직임 바꾸기. 올린 사람 또는 구단주
create or replace function public.board_update(p_token text, p_id bigint, p_title text, p_data jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); t text := btrim(coalesce(p_title, ''));
begin
  if not exists (select 1 from boards where id = p_id and (author = me or _is_owner(me))) then raise exception '올린 사람이나 구단주만 고칠 수 있어요'; end if;
  if t = '' then raise exception '제목을 적어주세요'; end if;
  if p_data is not null and (jsonb_typeof(p_data->'f') <> 'array' or jsonb_array_length(p_data->'f') < 2 or octet_length(p_data::text) > 400000) then
    raise exception '녹화한 움직임이 없어요';
  end if;
  update boards set title = left(t, 40), data = coalesce(p_data, data) where id = p_id;
end $$;
revoke all on function public.board_update(text, bigint, text, jsonb) from public;
grant execute on function public.board_update(text, bigint, text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';

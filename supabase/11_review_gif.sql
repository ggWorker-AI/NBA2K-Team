-- 복기하기: 사진에 GIF(움짤)도 올리기. GIF는 줄이지 않고 그대로 저장해서 한 장 최대 약 3MB.
-- 여러 번 실행해도 안전해요.
alter table public.review_photos drop constraint if exists review_photos_data_check;
alter table public.review_photos add constraint review_photos_data_check check (
  data ~ '^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$'
  and length(data) <= case when data like 'data:image/gif;%' then 4200000 else 700000 end);

-- 사진은 한 장씩 따로 보내요 (여러 장을 한 번에 보내면 서버 시간 제한 3초에 걸려요).
-- 피드백을 쓴 사람(또는 구단주)만, 피드백 하나에 최대 6장.
create or replace function public.review_photo_add(p_token text, p_note bigint, p_data text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); a text; n int; nid bigint;
begin
  select author into a from review_notes where id = p_note for update;
  if a is null then raise exception '피드백을 찾을 수 없어요'; end if;
  if a <> me and not _is_owner(me) then raise exception 'not allowed'; end if;
  select count(*) into n from review_photos where note_id = p_note;
  if n >= 6 then raise exception '사진은 6장까지예요'; end if;
  insert into review_photos (note_id, idx, data) values (p_note, n + 1, p_data) returning id into nid;
  return nid;
end $$;
revoke all on function public.review_photo_add(text, bigint, text) from public;
grant execute on function public.review_photo_add(text, bigint, text) to anon, authenticated;

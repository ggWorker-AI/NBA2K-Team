-- 복기하기: 팀원이 피드백 쓸 때 사진(최대 6장)을 직접 올리기
-- 사진은 앱에서 줄여서(긴 쪽 1280px, JPEG) 보내고, 로그인한 팀원만 RPC로 볼 수 있어요.
-- 피드백을 지우면 사진도 같이 지워져요. 여러 번 실행해도 안전해요.
create table if not exists public.review_photos (
  id bigserial primary key,
  note_id bigint not null references public.review_notes(id) on delete cascade,
  idx int not null default 0,
  data text not null check (data ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(data) <= 700000),
  created_at timestamptz not null default now()
);
create index if not exists review_photos_note on public.review_photos(note_id, idx);
alter table public.review_photos enable row level security;
revoke all on public.review_photos from anon, authenticated;

create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', n.id, 'role', n.role, 'target', n.target, 'author', n.author, 'body', n.body,
                   'images', n.images,
                   'photos', (select json_agg(p.id order by p.idx, p.id) from review_photos p where p.note_id = n.id),
                   'created_at', n.created_at) order by n.created_at desc) from review_notes n), '[]'::json);
end $$;

drop function if exists public.review_add(text, int, text, text);
create or replace function public.review_add(p_token text, p_role int, p_body text, p_target text default null, p_photos text[] default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); b text := btrim(coalesce(p_body, '')); t text := nullif(btrim(coalesce(p_target, '')), ''); nid bigint;
  ph text[] := coalesce(p_photos, '{}'); i int;
begin
  if p_role not between 1 and 5 then raise exception '롤을 골라주세요'; end if;
  if b = '' and cardinality(ph) = 0 then raise exception '내용을 적어주세요'; end if;
  if t is not null and not exists (select 1 from roster where name = t) then raise exception '명단에 없는 사람이에요'; end if;
  if cardinality(ph) > 6 then raise exception '사진은 6장까지예요'; end if;
  insert into review_notes (role, target, author, body) values (p_role, t, me, left(case when b = '' then '📷 사진' else b end, 1000)) returning id into nid;
  for i in 1 .. cardinality(ph) loop
    insert into review_photos (note_id, idx, data) values (nid, i, ph[i]);
  end loop;
  return nid;
end $$;
revoke all on function public.review_add(text, int, text, text, text[]) from public;
grant execute on function public.review_add(text, int, text, text, text[]) to anon, authenticated;

create or replace function public.review_photo(p_token text, p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return (select data from review_photos where id = p_id);
end $$;
revoke all on function public.review_photo(text, bigint) from public;
grant execute on function public.review_photo(text, bigint) to anon, authenticated;

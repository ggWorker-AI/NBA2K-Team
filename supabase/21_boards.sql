-- 전술보드 저장: 영상 대신 움직임(좌표)만 저장. 로그인한 팀원만 보기·저장, 지우기는 올린 사람 또는 구단주
create table if not exists public.boards (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 40),
  data jsonb not null check (octet_length(data::text) <= 400000),
  author text not null,
  created_at timestamptz not null default now()
);
alter table public.boards enable row level security;
revoke all on public.boards from anon, authenticated;

create or replace function public.board_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', b.id, 'title', b.title, 'author', b.author, 'created_at', b.created_at,
                   'sec', round(coalesce((b.data->'f'->-1->>0)::numeric, 0) / 1000, 1)) order by b.created_at desc) from boards b), '[]'::json);
end $$;

create or replace function public.board_get(p_token text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return (select data from boards where id = p_id);
end $$;

create or replace function public.board_save(p_token text, p_title text, p_data jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); t text := btrim(coalesce(p_title, '')); nid bigint;
begin
  if t = '' then raise exception '제목을 적어주세요'; end if;
  if jsonb_typeof(p_data->'f') <> 'array' or jsonb_array_length(p_data->'f') < 2 then raise exception '녹화한 움직임이 없어요'; end if;
  insert into boards (title, data, author) values (left(t, 40), p_data, me) returning id into nid;
  return nid;
end $$;

create or replace function public.board_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  if not exists (select 1 from boards where id = p_id and (author = me or _is_owner(me))) then raise exception '올린 사람이나 구단주만 지울 수 있어요'; end if;
  delete from boards where id = p_id;
end $$;

revoke all on function public.board_list(text), public.board_get(text, bigint), public.board_save(text, text, jsonb), public.board_delete(text, bigint) from public;
grant execute on function public.board_list(text), public.board_get(text, bigint), public.board_save(text, text, jsonb), public.board_delete(text, bigint) to anon, authenticated;
notify pgrst, 'reload schema';

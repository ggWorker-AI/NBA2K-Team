-- NBA2K 팀 스케줄: 복기하기 (롤별 피드백 기록)
-- 팀원만 읽고 쓸 수 있어요 (로그인 토큰 확인). 여러 번 실행해도 안전해요.
create table if not exists public.review_notes (
  id bigint generated always as identity primary key,
  role smallint not null check (role between 1 and 5),   -- 1 PG, 2 SG, 3 SF, 4 PF, 5 C
  author text not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists review_notes_role_idx on public.review_notes (role, created_at desc);
alter table public.review_notes enable row level security;
revoke all on public.review_notes from anon, authenticated;

-- 목록 (로그인한 팀원)
create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', id, 'role', role, 'author', author, 'body', body, 'created_at', created_at)
                   order by created_at desc) from review_notes), '[]'::json);
end $$;

-- 등록
create or replace function public.review_add(p_token text, p_role int, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); b text := btrim(coalesce(p_body, '')); nid bigint;
begin
  if p_role not between 1 and 5 then raise exception '롤을 골라주세요'; end if;
  if b = '' then raise exception '내용을 적어주세요'; end if;
  insert into review_notes (role, author, body) values (p_role, me, left(b, 1000)) returning id into nid;
  return nid;
end $$;

-- 삭제 (쓴 사람 또는 구단주)
create or replace function public.review_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  delete from review_notes where id = p_id and (author = me or _is_owner(me));
  if not found then raise exception 'not allowed'; end if;
end $$;

revoke all on function public.review_list(text), public.review_add(text, int, text), public.review_delete(text, bigint) from public;
grant execute on function public.review_list(text), public.review_add(text, int, text), public.review_delete(text, bigint) to anon, authenticated;

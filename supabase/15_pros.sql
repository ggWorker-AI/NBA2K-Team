-- 영상 > 고수: 고수 유튜브를 팀원이 직접 추가 (선수 이름 · 플레이어 특징 · 유튜브 링크).
-- 누구나 읽기, 추가는 로그인한 팀원, 지우기·고치기는 올린 사람 또는 구단주. 여러 번 실행해도 안전해요.
create table if not exists public.pros (
  id bigserial primary key,
  name text not null check (char_length(name) between 1 and 40),
  tag text check (char_length(tag) <= 30),          -- 짧은 꼬리표 (예: 한국 4번 고수)
  feature text check (char_length(feature) <= 300), -- 플레이어 특징
  look text[],                                      -- 이것만 보기 (선택)
  url text not null check (url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' and char_length(url) <= 300),
  added_by text not null,
  created_at timestamptz not null default now()
);
alter table public.pros enable row level security;
drop policy if exists read_all on public.pros;
create policy read_all on public.pros for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.pros from anon, authenticated;
grant select on public.pros to anon, authenticated;

create or replace function public.pro_add(p_token text, p_name text, p_feature text, p_url text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); n text := btrim(coalesce(p_name, '')); u text := btrim(coalesce(p_url, '')); nid bigint;
begin
  if n = '' then raise exception '선수 이름을 적어주세요'; end if;
  if u !~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' then raise exception '유튜브 링크를 넣어주세요'; end if;
  insert into pros (name, feature, url, added_by) values (left(n, 40), nullif(left(btrim(coalesce(p_feature, '')), 300), ''), left(u, 300), me)
  returning id into nid;
  return nid;
end $$;

create or replace function public.pro_update(p_token text, p_id bigint, p_name text, p_feature text, p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); n text := btrim(coalesce(p_name, '')); u text := btrim(coalesce(p_url, ''));
begin
  if n = '' then raise exception '선수 이름을 적어주세요'; end if;
  if u !~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' then raise exception '유튜브 링크를 넣어주세요'; end if;
  update pros set name = left(n, 40), feature = nullif(left(btrim(coalesce(p_feature, '')), 300), ''), url = left(u, 300)
   where id = p_id and (added_by = me or _is_owner(me));
  if not found then raise exception 'not allowed'; end if;
end $$;

create or replace function public.pro_delete(p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  delete from pros where id = p_id and (added_by = me or _is_owner(me));
  if not found then raise exception 'not allowed'; end if;
end $$;

revoke all on function public.pro_add(text, text, text, text), public.pro_update(text, bigint, text, text, text), public.pro_delete(text, bigint) from public;
grant execute on function public.pro_add(text, text, text, text), public.pro_update(text, bigint, text, text, text), public.pro_delete(text, bigint) to anon, authenticated;

-- 구단주가 처음 추천한 고수 (예전엔 앱 코드에 있었어요)
insert into pros (name, tag, feature, look, url, added_by)
select '웅진코웨이', '한국 4번 고수', '빡팀 상대론 턴오버 이끌어내기 힘들어요. 이 두 가지만 100% 따라 해도 2인자!',
       array['어떤 상황에서 어떤 콜을 하는지', '수비 위치'], 'https://www.youtube.com/@Woonginkoway', 'ggWorker'
where not exists (select 1 from pros where url = 'https://www.youtube.com/@Woonginkoway');

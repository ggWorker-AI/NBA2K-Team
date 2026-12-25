-- 복기하기 "팀 전체": role 0 + 카테고리(cat: atk 공격 / def 수비). 팀 전체 피드백은 모든 팀원 화면과 알림에 같이
alter table public.review_notes add column if not exists cat text check (cat in ('atk', 'def'));
alter table public.review_notes drop constraint if exists review_notes_role_check;
alter table public.review_notes add constraint review_notes_role_check check (role between 0 and 5);

drop function if exists public.review_add(text, integer, text, text, text[]);
create or replace function public.review_add(p_token text, p_role integer, p_body text, p_target text default null, p_photos text[] default null, p_cat text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); b text := btrim(coalesce(p_body, '')); t text := nullif(btrim(coalesce(p_target, '')), ''); nid bigint;
  ph text[] := coalesce(p_photos, '{}'); i int; c text := nullif(p_cat, '');
begin
  if p_role not between 0 and 5 then raise exception '롤을 골라주세요'; end if;
  if p_role = 0 then
    if c is null or c not in ('atk', 'def') then raise exception '공격 / 수비 중에 골라주세요'; end if;
    t := null;
  else
    c := null;
  end if;
  if b = '' and cardinality(ph) = 0 then raise exception '내용을 적어주세요'; end if;
  if t is not null and not exists (select 1 from roster where name = t) then raise exception '명단에 없는 사람이에요'; end if;
  if cardinality(ph) > 6 then raise exception '사진은 6장까지예요'; end if;
  insert into review_notes (role, target, author, body, cat) values (p_role, t, me, left(case when b = '' then '📷 사진' else b end, 1000), c) returning id into nid;
  for i in 1 .. cardinality(ph) loop
    insert into review_photos (note_id, idx, data) values (nid, i, ph[i]);
  end loop;
  return nid;
end $$;
revoke all on function public.review_add(text, integer, text, text, text[], text) from public;
grant execute on function public.review_add(text, integer, text, text, text[], text) to anon, authenticated;

create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', n.id, 'role', n.role, 'target', n.target, 'author', n.author, 'body', n.body,
                   'cat', n.cat, 'images', n.images, 'clips', n.clips,
                   'photos', (select json_agg(p.id order by p.idx, p.id) from review_photos p where p.note_id = n.id),
                   'created_at', n.created_at) order by n.created_at desc) from review_notes n), '[]'::json);
end $$;

-- 새 피드백 알림: 나에게 온 것 + 내 롤 공통 + 팀 전체 (내가 쓴 것 제외)
create or replace function public.review_unseen(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); since timestamptz; myroles smallint[];
begin
  select seen_at into since from review_seen where member = me;
  if since is null then
    insert into review_seen (member, seen_at) values (me, now()) on conflict (member) do nothing;
    return '[]'::json;
  end if;
  select roles into myroles from roster where name = me;
  return coalesce((select json_agg(json_build_object('id', n.id, 'role', n.role, 'target', n.target, 'author', n.author,
                   'body', n.body, 'cat', n.cat, 'created_at', n.created_at) order by n.created_at desc)
    from review_notes n
    where n.created_at > since and n.author <> me
      and (n.target = me or (n.target is null and (n.role = 0 or n.role = any(coalesce(myroles, '{}')))))), '[]'::json);
end $$;
notify pgrst, 'reload schema';

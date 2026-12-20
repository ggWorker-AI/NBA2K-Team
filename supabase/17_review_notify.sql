-- 복기하기 알림: 나에게 새 피드백이 생기면 다음 접속 때 한 번만 팝업.
-- '나에게' = target 이 나, 또는 내 롤의 공통 피드백(target null). 내가 쓴 건 빼요.
-- 확인 시각은 사람마다 서버에 저장 (기기 바꿔도 다시 안 떠요). 여러 번 실행해도 안전해요.
create table if not exists public.review_seen (
  member text primary key,
  seen_at timestamptz not null default now()
);
alter table public.review_seen enable row level security;
revoke all on public.review_seen from anon, authenticated;

-- 이 기능 전 피드백은 알리지 않도록, 지금 명단 모두 '지금까지 봤음'으로 시작
insert into review_seen (member, seen_at) select name, now() from roster on conflict (member) do nothing;

create or replace function public.review_unseen(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); since timestamptz; myroles smallint[];
begin
  select seen_at into since from review_seen where member = me;
  if since is null then   -- 새 팀원: 지금부터
    insert into review_seen (member, seen_at) values (me, now()) on conflict (member) do nothing;
    return '[]'::json;
  end if;
  select roles into myroles from roster where name = me;
  return coalesce((select json_agg(json_build_object('id', n.id, 'role', n.role, 'target', n.target, 'author', n.author,
                   'body', n.body, 'created_at', n.created_at) order by n.created_at desc)
    from review_notes n
    where n.created_at > since and n.author <> me
      and (n.target = me or (n.target is null and n.role = any(coalesce(myroles, '{}'))))), '[]'::json);
end $$;

create or replace function public.review_seen_ack(p_token text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  insert into review_seen (member, seen_at) values (me, now())
  on conflict (member) do update set seen_at = now();
end $$;

revoke all on function public.review_unseen(text), public.review_seen_ack(text) from public;
grant execute on function public.review_unseen(text), public.review_seen_ack(text) to anon, authenticated;

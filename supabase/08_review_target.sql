-- 복기하기: 피드백 받을 사람(target) 추가 + 구단주가 준 첫 피드백 8개
-- 여러 번 실행해도 안전해요.
alter table public.review_notes add column if not exists target text;

create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', id, 'role', role, 'target', target, 'author', author, 'body', body, 'created_at', created_at)
                   order by created_at desc) from review_notes), '[]'::json);
end $$;

drop function if exists public.review_add(text, int, text);
create or replace function public.review_add(p_token text, p_role int, p_body text, p_target text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); b text := btrim(coalesce(p_body, '')); t text := nullif(btrim(coalesce(p_target, '')), ''); nid bigint;
begin
  if p_role not between 1 and 5 then raise exception '롤을 골라주세요'; end if;
  if b = '' then raise exception '내용을 적어주세요'; end if;
  if t is not null and not exists (select 1 from roster where name = t) then raise exception '명단에 없는 사람이에요'; end if;
  insert into review_notes (role, target, author, body) values (p_role, t, me, left(b, 1000)) returning id into nid;
  return nid;
end $$;
revoke all on function public.review_add(text, int, text, text) from public;
grant execute on function public.review_add(text, int, text, text) to anon, authenticated;

-- 첫 피드백 (작성: 구단주) — 1번이 맨 위에 오도록 시간 차이
insert into review_notes (role, target, author, body, created_at)
select v.role, v.target, 'ggWorker', v.body, now() - (v.n || ' seconds')::interval
from (values
  (1, 2, 'Grracias', 'L2로 너무 수비해서 픽 많이 걸리지 않기'),
  (2, 3, 'jin_0857', '더블팀했는데 안 뺏으면 파울해야 함'),
  (3, 1, 'ggWorker', '동글 빈 거 좀 체크할 것 (핸들러)'),
  (4, 2, 'Grracias', '2번이 공 잡고 센터 롤할 때 코너도 한번 보기'),
  (5, 5, 'HO-SHIN', '스윙하다가 센터가 상대 비었을 때 콜하거나 아니면 컷 들어갈 것. 빡팀 상대로는 센터가 그냥 들어가는 게 나을 것 같다 (인셉 확률 높음)'),
  (6, 5, 'HO-SHIN', '상대방 날라가는 상황 되면 센터가 그냥 들어가는 게 낫다'),
  (7, 2, 'jin_0857', '속공 때는 달리는 사람이 콜을 하고 뛰어가는 것이 좋다 (2번 or 3번)'),
  (8, 2, 'Grracias', '속공 때는 달리는 사람이 콜을 하고 뛰어가는 것이 좋다 (2번 or 3번)'),
  (9, 5, 'HO-SHIN', '골밑 공격할 때 템포 조절 및 페이스 조절 꼭 할 것 (중요!)')
) as v(n, role, target, body)
where not exists (select 1 from review_notes r where r.target = v.target and r.body = v.body);

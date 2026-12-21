-- 팀명 투표: 투표 기간이 되면 모두에게 이름별 득표 수 보이기 (누가 뭘 골랐는지는 그대로 비공개)
CREATE OR REPLACE FUNCTION public.events_list(p_token text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me text := _who(p_token); own boolean := _is_owner(me);
begin
  return coalesce((
    select json_agg(json_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'body', e.body, 'vote_at', e.vote_at,
      'status', e.status, 'result', e.result, 'created_at', e.created_at,
      'phase', case when e.status = 'decided' then 'decided'
                    when e.kind <> 'team_name' then 'notice'
                    when e.vote_at is null or now() < e.vote_at then 'propose' else 'vote' end,
      'my_count', (select count(*) from event_proposals p where p.event_id = e.id and p.member = me),
      'my_vote', (select proposal_id from event_votes v where v.event_id = e.id and v.member = me),
      'voted', (select count(*) from event_votes v where v.event_id = e.id),
      'members', (select count(*) from roster),
      'waiting', case when own then (select coalesce(json_agg(r.name order by r.name), '[]') from roster r
                   where not exists (select 1 from event_votes v where v.event_id = e.id and v.member = r.name)) end,
      'proposals', (select coalesce(json_agg(json_build_object(
          'id', p.id, 'name', p.name, 'mine', p.member = me,
          'votes', case when own or e.status = 'decided' or (e.kind = 'team_name' and e.vote_at is not null and now() >= e.vote_at)
                        then (select count(*) from event_votes v where v.proposal_id = p.id) end
        ) order by p.created_at), '[]') from event_proposals p where p.event_id = e.id)
    ) order by e.created_at desc)
    from events e), '[]');
end $function$;

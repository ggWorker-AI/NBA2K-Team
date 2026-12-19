-- 복기하기: 피드백에 사진(캡처) 붙이기 + 호두님 인사이드 플레이 캡처 9장 (5번 호신님)
-- 사진 파일은 저장소의 img/review/ 에 있어요. 여러 번 실행해도 안전해요.
alter table public.review_notes add column if not exists images text[];

create or replace function public.review_list(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  return coalesce((select json_agg(json_build_object('id', id, 'role', role, 'target', target, 'author', author, 'body', body,
                   'images', images, 'created_at', created_at) order by created_at desc) from review_notes), '[]'::json);
end $$;

insert into review_notes (role, target, author, body, images)
select 5, 'HO-SHIN', 'ggWorker', '호두님 인사이드 플레이 (캡처 9장, 눌러서 크게 보기)',
       array(select 'img/review/hodu-inside-' || g || '.webp' from generate_series(1, 9) g)
where not exists (select 1 from review_notes where body like '호두님 인사이드 플레이%');

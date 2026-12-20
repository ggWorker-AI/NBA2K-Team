-- 팀전술 아래 주의사항 (공격: 핸들러 주의사항 / 수비: 락디 주의사항, 롤수비 주의사항).
-- 누구나 읽기, 고치기는 구단주만 (tactic_note_save: 줄 목록 통째로 저장). 여러 번 실행해도 안전해요.
create table if not exists public.tactic_notes (
  id bigserial primary key,
  side text not null check (side in ('attack', 'defense')),
  ord int not null default 0,
  title text not null check (char_length(title) <= 40),
  lines text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.tactic_notes enable row level security;
drop policy if exists read_all on public.tactic_notes;
create policy read_all on public.tactic_notes for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.tactic_notes from anon, authenticated;
grant select on public.tactic_notes to anon, authenticated;

create or replace function public.tactic_note_save(p_token text, p_id bigint, p_lines text[]) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); clean text[];
begin
  if not _is_owner(me) then raise exception 'not allowed'; end if;
  select coalesce(array_agg(left(btrim(x), 200) order by o), '{}') into clean
    from unnest(coalesce(p_lines, '{}')) with ordinality u(x, o) where btrim(x) <> '';
  if cardinality(clean) > 30 then raise exception '30줄까지예요'; end if;
  update tactic_notes set lines = clean, updated_at = now() where id = p_id;
  if not found then raise exception '찾을 수 없어요'; end if;
end $$;
revoke all on function public.tactic_note_save(text, bigint, text[]) from public;
grant execute on function public.tactic_note_save(text, bigint, text[]) to anon, authenticated;

insert into tactic_notes (side, ord, title, lines)
select v.side, v.ord, v.title, v.lines from (values
  ('attack', 1, '⚠️ 핸들러 주의사항', array['픽을 기다리는 여유!!', '픽을 길게 타는 것도 자주 섞어라!!', '스텝백 자주 쓰는 버릇 고칠 것',
     '패스할 곳 먼저 보고 전술', '상대방 코너 매치업 움직임 확인', '순간 판단보다 상황에 대한 유추 (그림 그릴 것)']),
  ('defense', 1, '🔒 락디 주의사항', array['한쪽만 막고 반대로 유도', '픽 지날 때 L2·R2 ❌ · L스틱 미세하게', '오프볼: 무조건 골대와 상대 사이',
     '림프콜이면 블록 ❌ → 3점만 막기 (45로 빠지기)', '하드픽 → 바로 "스위치" 콜', '넓은 탑 위주로 막기', '맨투로 막았으면 한 번 더 맨투',
     '인바운드: 자기 자리 맨투 (없으면 찾아가기)']),
  ('defense', 2, '🛡️ 롤수비 주의사항', '{}'::text[])
) v(side, ord, title, lines)
where not exists (select 1 from tactic_notes t where t.side = v.side and t.title = v.title);
notify pgrst, 'reload schema';

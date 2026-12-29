-- 팀 사다리 실력 균형: 구단주 개인 기준 별점 (아무도 직접 못 읽어요)
-- 앱이 후보 팀 나누기 여러 개를 보내면, 별점 합이 비슷한 것 하나를 골라줘요 (별점 자체는 안 돌려줌)
create table if not exists public.ladder_stars (name text primary key, stars int not null check (stars between 1 and 5));
alter table public.ladder_stars enable row level security;
revoke all on public.ladder_stars from anon, authenticated;

-- p_cands: [{"a":[이름..],"b":[이름..],"s":기본점수}, ...]  → 고른 후보 번호(0부터)
create or replace function public.ladder_pick(p_token text, p_cands jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token); i int; c jsonb; sa numeric; sb numeric; na int; nb int; cap int; sc numeric; best numeric := 1e9; pick int := 0; ties int := 0;
begin
  if jsonb_typeof(p_cands) <> 'array' or jsonb_array_length(p_cands) = 0 or jsonb_array_length(p_cands) > 400 then return 0; end if;
  for i in 0 .. jsonb_array_length(p_cands) - 1 loop
    c := p_cands -> i;
    select coalesce(sum(coalesce(s.stars, 3)), 0), count(*) into sa, na from jsonb_array_elements_text(c -> 'a') x(n) left join ladder_stars s on s.name = x.n;
    select coalesce(sum(coalesce(s.stars, 3)), 0), count(*) into sb, nb from jsonb_array_elements_text(c -> 'b') x(n) left join ladder_stars s on s.name = x.n;
    cap := greatest(na, nb);
    -- 인원이 적은 팀은 용병을 별 3개로 쳐요
    sc := coalesce((c ->> 's')::numeric, 0) + 2 * abs((sa + 3 * (cap - na)) - (sb + 3 * (cap - nb)));
    if sc < best then best := sc; pick := i; ties := 1;
    elsif sc = best then ties := ties + 1; if random() < 1.0 / ties then pick := i; end if;
    end if;
  end loop;
  return pick;
end $$;
revoke all on function public.ladder_pick(text, jsonb) from public;
grant execute on function public.ladder_pick(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';

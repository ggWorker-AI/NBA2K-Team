-- 출석·시간: 날짜별 출발 시간 (구단주가 정하면 그 시간, 없으면 앱이 3명 모이는 시간으로 계산)
create table if not exists public.depart_times (
  day date primary key,
  start_time text not null check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  set_by text,
  updated_at timestamptz not null default now()
);
alter table public.depart_times enable row level security;
drop policy if exists read_all on public.depart_times;
create policy read_all on public.depart_times for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.depart_times from anon, authenticated;
grant select on public.depart_times to anon, authenticated;

-- 구단주만: 시간 넣기/바꾸기, 빈 값이면 지워서 기본(3명 모이는 시간)으로
create or replace function public.depart_set(p_token text, p_day date, p_time text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := _who(p_token);
begin
  if not _is_owner(me) then raise exception '구단주만 바꿀 수 있어요'; end if;
  if coalesce(p_time, '') = '' then
    delete from depart_times where day = p_day;
  else
    if p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception '시간 형식이 맞지 않아요'; end if;
    insert into depart_times (day, start_time, set_by) values (p_day, p_time, me)
    on conflict (day) do update set start_time = excluded.start_time, set_by = excluded.set_by, updated_at = now();
  end if;
end $$;
revoke all on function public.depart_set(text, date, text) from public;
grant execute on function public.depart_set(text, date, text) to anon, authenticated;
notify pgrst, 'reload schema';

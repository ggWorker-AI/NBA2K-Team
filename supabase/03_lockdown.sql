-- NBA2K 팀 스케줄: 새 화면(PIN 로그인)을 배포한 "뒤에" 실행하세요.
-- 사이트에서는 읽기만 직접 하고, 저장·수정·삭제는 전부 PIN 로그인 함수로만 하게 막아요.

-- 출석·시간·영상: 누구나 읽기만
drop policy if exists "open access" on public.attendance;
drop policy if exists "open access" on public.availability;
drop policy if exists "open access" on public.videos;
drop policy if exists read_all on public.attendance;
drop policy if exists read_all on public.availability;
drop policy if exists read_all on public.videos;
create policy read_all on public.attendance   for select to anon, authenticated using (true);
create policy read_all on public.availability for select to anon, authenticated using (true);
create policy read_all on public.videos       for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.attendance, public.availability, public.videos from anon, authenticated;
grant select on public.attendance, public.availability, public.videos to anon, authenticated;

-- 요청하기: 직접 저장 막기 (request_send 함수로만)
drop policy if exists requests_insert on public.requests;
revoke insert on public.requests from anon, authenticated;

-- 예전 구단주 비밀번호 함수는 더 이상 안 써요 (비밀번호 대입 시도 막기)
drop function if exists public.owner_check(text);
drop function if exists public.roster_save(text, text, smallint[]);
drop function if exists public.roster_delete(text, text);
drop function if exists public.requests_list(text);
drop function if exists public.requests_delete(text, bigint);

notify pgrst, 'reload schema';

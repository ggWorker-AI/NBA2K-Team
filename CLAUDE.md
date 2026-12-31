# NBA2K 팀 스케줄

2K27 팀이 쓰는 모바일 웹앱(한국어): `index.html` + `tactics.js`(팀전술 탭: 공격·수비 움짤 데이터와 엔진) + `board.js`(팀전술 맨 위 빨간 "전술보드" 버튼: 선수·공을 손으로 옮기고 녹화·재생, 캔버스. 저장은 영상 대신 좌표만 → 아래 목록. PC 넓은 화면(1200px↑)이면 오른쪽에 내 라이브 플레이어·목록). 출석·시간 체크, 팀전술, 복기하기(롤별 피드백), 영상 공유(라이브 / 개별 추가 / 고수 탭, 고수는 팀원이 추가), 팀 인원 현황, 이벤트, 구단주에게 요청하기.

## 관리 링크 (구단주가 필요할 때 Claude가 알려주기)

- GitHub 저장소: https://github.com/ggWorker-AI/NBA2K-Team
- Vercel (배포, `main`에 머지되면 자동 배포): https://vercel.com/nba-2-k-team/nba2k-team
- Supabase SQL Editor: https://supabase.com/dashboard/project/mxearjfzsyoxoskrucqz/sql/27239282-5eba-4e4d-b07b-a55f8a56f561
  - 프로젝트 ref: `mxearjfzsyoxoskrucqz`

## 구조

- 구단주: `ggWorker` (전체 수정·삭제, 요청받은 내용, 팀원 관리, PIN 초기화)
- 로그인: 명단 이름 버튼 → 이름 재입력 → 숫자 4자리 PIN (암호화 저장). 기기마다 토큰을 `localStorage['auth2k']`에 보관.
- 데이터는 Supabase. 사이트(공개 키)는 읽기만 직접 하고, 쓰기는 전부 토큰을 확인하는 RPC 함수로만 해요.
- SQL 파일은 `supabase/` 에 순서대로:
  1. `setup.sql` — roster, requests, owner_secret
  2. `02_pin_login.sql` — PIN 로그인과 권한 함수 (실행됨)
  3. `03_lockdown.sql` — 직접 쓰기 차단 (실행됨)
  4. `04_youtube_live.sql` — 구단주 유튜브 라이브(@eles1008) 자동 등록, 15분마다 (실행됨)
  5. `05_youtube_backfill.sql` — RSS 15개보다 오래된 라이브 한 번에 채우기 (실행 안 함, 구단주가 15개로 충분하다고 함)
  6. `06_events.sql` — 이벤트(구단주만 작성), 팀명 제안(1인 2개, 제안자는 구단주에게도 비공개)·다수결 투표, 결정되면 app_settings.team_name 으로 앱 제목 변경 (실행됨). 첫 이벤트 "팀명 정하기" 투표 2026-12-21 21:00 KST
  7. `07_review.sql` — 복기하기: 롤(1~5)별 피드백 review_notes. 로그인한 팀원만 RPC로 읽기·쓰기, 삭제는 쓴 사람 또는 구단주 (실행됨)
  8. `08_review_target.sql` — 복기 피드백에 받을 사람(target) 추가, 구단주가 준 첫 피드백 넣기 (실행됨)
  9. `09_review_images.sql` — 복기 피드백에 사진(images, 저장소 `img/review/` 경로) 붙이기, 호두님 인사이드 플레이 캡처 9장 → 5번 호신님 (실행됨)
  10. `10_review_photos.sql` — 팀원이 복기 피드백에 사진 최대 6장 직접 올리기 (앱에서 1280px JPEG로 줄여 review_photos에 저장, 로그인한 팀원만 review_photo RPC로 보기, 피드백 지우면 같이 지워짐) (실행됨)
  11. `11_review_gif.sql` — 사진에 GIF 움짤 허용(그대로 저장, 3MB까지), 사진은 review_photo_add 로 한 장씩 올림 (anon 시간 제한 3초 때문) (실행됨)
  12. `12_review_edit.sql` — 피드백 내용 편집 review_edit (쓴 사람 또는 구단주) (실행됨)
  13. `13_review_clips.sql` — 유튜브 구간 움짤 review_notes.clips [{v,s,d}], review_clip_add (영상 ID·시작 초·3~30초). 앱에서 소리 없이 그 구간만 반복, 화면에 보일 때만 재생 (실행됨)
  14. `14_review_clip_set.sql` — 편집에서 유튜브 구간 넣기·바꾸기·지우기 review_clip_set (피드백 하나에 1개, 기본 8초) (실행됨)
  15. `15_pros.sql` — 영상 > 고수: pros 테이블(선수 이름·특징·유튜브 링크). 누구나 읽기, pro_add(로그인), pro_update·pro_delete(올린 사람 또는 구단주). 웅진코웨이 넣어둠 (실행됨)
  16. `16_tactic_notes.sql` — 팀전술 아래 주의사항 tactic_notes (공격: 핸들러 주의사항 / 수비: 락디 주의사항, 롤수비 주의사항). 누구나 읽기, tactic_note_save 는 구단주만 (실행됨)
  17. `17_review_notify.sql` — 새 복기 피드백 알림: review_seen(사람별 확인 시각), review_unseen(나에게 온 것 + 내 롤 공통, 내가 쓴 것 제외), review_seen_ack. 접속 시 한 번 팝업, 닫기·바로가기 누르면 확인 처리 (실행됨)
  18. `18_depart.sql` — 출석·시간 출발 시간 depart_times(날짜별). 기본은 앱이 계산(참석자 중 3번째로 빠른 시작 시간), 구단주가 depart_set 으로 바꾸거나 비워서 자동으로. 용병 = 5 − 출발 시간에 있는 사람. "카톡에 현황 전달" 버튼은 공유 시트/복사 (실행됨)
  19. `19_vote_counts.sql` — 팀명 투표 기간이 되면 모두에게 이름별 득표 수 보이기 (누가 뭘 골랐는지는 비공개). 투표 안 한 사람은 접속 시 투표 팝업 (실행됨)
  20. `20_review_team.sql` — 복기 "팀 전체": review_notes.role 0 + cat(atk 공격 / def 수비), review_add 에 p_cat. 팀 전체 피드백은 모든 사람 개인 화면과 알림(review_unseen)에 같이 (실행됨)
  21. `21_boards.sql` — 전술보드 저장 boards(title, data={v,opp,f:[[ms,x,y…]]} 50ms 간격 좌표, author). 로그인한 팀원만 board_list·board_get, board_save, board_delete(올린 사람 또는 구단주) (실행됨)
  22. `22_youtube_now.sql` — 지금 라이브 감지: 2분마다 채널 /streams 페이지에서 LIVE 배지 영상 찾기(yt_live_check, RSS 막혀도 동작) → yt_config.live_id, videos 에도 바로 넣음. 앱은 yt_now() 로 읽어서 라이브 탭 맨 위 플레이어·목록에 "● 방송 중" (실행됨)
  23. `23_board_update.sql` — 전술보드 편집 board_update(제목, 다시 녹화했으면 data). 올린 사람 또는 구단주 (실행됨)
  24. `24_ladder_stars.sql` — 팀 사다리 실력 균형: ladder_stars(구단주 개인 별점, 아무도 못 읽음, 값은 저장소에 안 적음) + ladder_pick(후보들 중 별점 합 비슷한 것 번호만 돌려줌, 용병은 별 3) (실행됨)
- 팀명이 결정되면 접속 시 축하 팝업(#cele, 기기마다 한 번, localStorage `cele2k:<이벤트 id>`). LOOP·AURA·Synergy·Homies 는 전용 아이콘·바탕, 그 밖의 이름은 기본(파랑+농구공).
- 메뉴 > 🪜 팀 사다리: 오늘(새벽 6시 전은 어제) 참석한 사람 전원(늦게 오는 사람 포함) 6명 이상이면 룰렛으로 2팀 (한 팀 최대 ceil(n/2), 10명 넘으면 대기). 주 포지션 순서는 index.html `MAIN_POS` (화면엔 안 보임), 1번 → 5번은 꼭 채우고(주 포지션 아니어도), ggWorker·kodorious 는 다른 팀(`APART`). 빈 자리는 "용병 모집". 팀 이름 아래 출발 가능 시간 = 그 팀에서 가장 늦은 시작 시간.
- 팀전술 수비: 픽 대응·2-3 존은 지웠고, 로테이션 6개(리버스~하이퍼)가 각각 맨 위 버튼이에요.
- 복기하기 화면: 맨 왼쪽 "팀 전체" 탭(보라, 아래 공격·수비 버튼) + 포지션 탭 → 사람 버튼(맨 앞 "PG 공통" 등, 누르면 펼침) → 피드백 등록(위에서 고른 사람에게) → 목록. 공통 피드백은 target 이 null 이고 그 포지션 모든 사람 목록에 같이 보여요(보라 캡슐). 사람 화면에는 팀 전체 피드백도 같이. 사진 올리기 칸은 뺐어요(유튜브 구간만).

## 주의

- 구단주 비밀번호(`owner_secret`)와 PIN 같은 비밀 값은 저장소에 적지 않아요.
- 저장소는 공개(public)예요.

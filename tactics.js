/* 팀전술: 상황별 움직이는 코트 그림 + 짧은 설명
   파란 = 우리 팀, 빨간 = 상대 팀, 주황 = 공
   점선 화살표 = 이동, 주황 점선 = 패스, 남색 막대 = 스크린(픽)
   좌표: 코트 위쪽이 골대 (가로 500 x 세로 400) */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  // 자주 쓰는 자리
  const S = {
    TOP: [250, 322], LW: [88, 238], RW: [412, 238], LC: [34, 44], RC: [466, 44],
    LE: [178, 182], RE: [322, 182], RIM: [250, 92], LT: [172, 300], RT: [328, 300]
  };
  const P = v => (typeof v === 'string' ? S[v] : v);
  const OFF = { b1: 'TOP', b2: 'RW', b3: 'RC', b4: 'LC', b5: 'LE', ball: 'b1' };
  // 스윙(렙): 1번·2번이 양쪽 45, 5번 자유투 라인
  const SW = { b1: [112, 248], b2: [388, 248], b3: 'RC', b4: 'LC', b5: [250, 168], ball: 'b1' };

  /* ---------------- 공격 ---------------- */
  const ATTACK = [
    { g: 'Wrap', n: '렙 컷', btn: '●', tip: '많이 써라! · 1번·2번이 45에서 자리 바꾸기(스윙)', start: SW, steps: [
      { c: '1번·2번 스윙 시작', mv: { b1: [[160, 290], [205, 312]], b2: [[340, 290], [300, 305]] } },
      { c: '2번 스윙하다 골밑 컷', mv: { b2: [[270, 240], [258, 118]], b1: [252, 318] } },
      { c: '● 패스 → 레이업', pass: 'b2' }] },
    { g: 'Wrap', n: '렙 백', btn: '●', tip: '스윙 + 5번이 내 수비에 픽 → 돌려받아 3점',
      start: { ...SW, r1: [140, 226] }, steps: [
      { c: '1번·2번 스윙 (자리 바꾸기)', mv: { b1: [[180, 300], [300, 300], [350, 270]], r1: [[195, 278], [300, 276], [338, 246]], b2: [[330, 300], [200, 300], [150, 270]] } },
      { c: '1번 → 2번 패스', pass: 'b2' },
      { c: '5번이 내 수비에 픽', mv: { b5: [326, 232] }, scr: ['b5'] },
      { c: '1번 픽 뒤로 빠지기', mv: { b1: [[380, 285], [418, 250]] } },
      { c: '다시 패스 받아 → 3점', pass: 'b1' }] },
    { g: 'Wrap', n: '렙 슬립', btn: 'L2', tip: '스윙 + 5번 픽 서는 척 → 골밑',
      start: SW, steps: [
      { c: '1번·2번 스윙', mv: { b1: [[180, 300], [300, 300], [350, 270]], b2: [[330, 300], [200, 300], [150, 270]] } },
      { c: '5번 한쪽 픽 서는 척', mv: { b5: [326, 238] } },
      { c: '5번 골대로 슬립', mv: { b5: [[300, 190], [258, 118]] } },
      { c: 'L2 패스 → 골밑', pass: 'b5' }] },
    { g: 'Wrap', n: '페이크 렙', btn: '', tip: '절반만 스윙하고 제자리로', start: SW, steps: [
      { c: '1번·2번 절반만 스윙', mv: { b1: [[160, 290], [200, 308]], b2: [[340, 290], [300, 308]] } },
      { c: '수비 속이고 제자리로', mv: { b1: [[160, 290], [112, 248]], b2: [[340, 290], [388, 248]] } },
      { c: '빈 곳으로 패스', pass: 'b2' }] },

    { g: 'PP', n: 'PP', btn: '▲→●', start: OFF, steps: [
      { c: '▲ 코너 컷', mv: { b3: [[420, 110], [300, 118], [262, 106]] } },
      { c: '2번 코너로', mv: { b2: 'RC' } },
      { c: '● 패스 → 코너 슛', pass: 'b2' }] },
    { g: 'PP', n: '리버스PP', btn: '●→▲', start: OFF, steps: [
      { c: '● 2번 컷', mv: { b2: [[360, 190], [262, 108]] } },
      { c: '코너 → 윙으로', mv: { b3: [[460, 140], 'RW'] } },
      { c: '▲ 패스', pass: 'b3' }] },

    { g: 'OFF Pick', n: '오프픽', btn: '', start: OFF, steps: [
      { c: '5번 2번 쪽 픽', mv: { b5: [372, 214] }, scr: ['b5'] },
      { c: '2번 픽 타고 올라오기', mv: { b2: [[396, 272], [352, 300], [318, 296]] } },
      { c: '패스 → 슛', pass: 'b2' }] },
    { g: 'OFF Pick', n: '오프픽 슬립', btn: '', start: OFF, steps: [
      { c: '5번 픽 서는 척', mv: { b5: [372, 214] } },
      { c: '바로 골밑 슬립', mv: { b5: [262, 108] } },
      { c: '패스 → 골밑', pass: 'b5' }] },

    { g: 'Flare Up', n: '플레어업', btn: '■', start: { ...OFF, b2: 'RT' }, steps: [
      { c: '■ 코너 → 윙으로 올리기', mv: { b3: [[470, 120], [430, 210]] } },
      { c: '패스 → 슛', pass: 'b3' }] },
    { g: 'Flare Up', n: '덱스터', btn: '●', start: OFF, steps: [
      { c: '● 코너 → 윙으로', mv: { b3: [[470, 130], [436, 186]], b2: [350, 170] } },
      { c: '2번 V컷 → 코너 복귀', mv: { b2: [[400, 110], 'RC'] } },
      { c: '패스 → 캐치앤슛', pass: 'b2' }] },

    { g: '인바운드', n: '인바운드', btn: '▲ ●', tip: '▲ 먼저 확인!',
      start: { b4: [330, 8], b1: [250, 210], b2: [190, 170], b3: [318, 168], b5: [250, 128], ball: 'b4' }, steps: [
      { c: '▲ 먼저: 컷으로 받기 확인', mv: { b1: [250, 300] } },
      { c: '● 스크린 → 매치업 바꾸기', mv: { b5: [210, 160] }, scr: ['b5'] },
      { c: '2번 빠져나와 받기', mv: { b2: [[220, 150], [330, 250]] } },
      { c: '패스', pass: 'b2' }] },

    { g: 'OverLoad', n: '오버로드', btn: '■', start: OFF, steps: [
      { c: '1번 코너 쪽으로 드리블', mv: { b1: [[340, 300], [430, 120]] } },
      { c: '코너는 탑으로 (컷 or 스윙)', mv: { b3: [[400, 140], [330, 220], [270, 318]] } },
      { c: '■ 패스', pass: 'b3' }] },

    { g: 'Wing Cut', n: '윙 컷', btn: '■▲', start: OFF, steps: [
      { c: '윙 골밑 컷', mv: { b2: [[350, 200], [262, 108]] } },
      { c: '패스 → 레이업', pass: 'b2' }] },
    { g: 'Wing Cut', n: '윙 스탑', btn: '■▲', start: OFF, steps: [
      { c: '윙 컷 들어가다…', mv: { b2: [350, 200] } },
      { c: '멈춰서 받기', pass: 'b2' }] },

    { g: '나오스', n: '나오스', btn: '', start: OFF, steps: [
      { c: '2번에게 패스', pass: 'b2' },
      { c: '1번 코너로 / 코너는 반대 45로 컷', mv: { b1: [[350, 260], [430, 110]], b3: [[380, 140], [250, 160], 'LW'] } },
      { c: '센터 1번 위해 픽', mv: { b5: [420, 140] }, scr: ['b5'] },
      { c: '1번 코너 → 캐치앤슛', mv: { b1: 'RC' } },
      { c: '패스', pass: 'b1' }] },

    { g: '속공', n: '일자', btn: '', start: { b1: [250, 395], b2: [120, 395], b3: [380, 395], b4: [200, 395], b5: [300, 395], ball: 'b1' }, steps: [
      { c: '양쪽 일자로 달리기', mv: { b1: [250, 300], b2: [60, 130], b3: [440, 130], b4: [180, 330], b5: [320, 330] } },
      { c: '중앙 → 빈 쪽으로 패스', pass: 'b3' }] },
    { g: '속공', n: '크로스', btn: '', start: { b1: [250, 395], b2: [150, 395], b3: [350, 395], b4: [200, 395], b5: [300, 395], ball: 'b1' }, steps: [
      { c: '2번 · 3번 X자로 교차', mv: { b1: [250, 300], b2: [400, 140], b3: [100, 140], b4: [180, 330], b5: [320, 330] } },
      { c: '빈 쪽으로 패스', pass: 'b2' }] },
    { g: '속공', n: '크로스백', btn: '', start: { b1: [250, 395], b2: [150, 395], b3: [350, 395], b4: [200, 395], b5: [300, 395], ball: 'b1' }, steps: [
      { c: '2번 · 3번 교차하다가…', mv: { b1: [250, 320], b2: [250, 250], b3: [250, 230] } },
      { c: '카메라 돌 때 각자 코너 복귀', mv: { b2: 'LC', b3: 'RC', b4: [180, 330], b5: [320, 330] } },
      { c: '코너로 패스', pass: 'b3' }] }
  ];

  /* ---------------- 수비 ---------------- */
  // 빨간 1번이 공 가진 핸들러, 빨간 5번이 픽
  const D0 = { r1: [462, 300], r5: [430, 236], r4: [476, 40], r3: [24, 40], r2: [50, 300], ball: 'r1' };
  const DEFENSE = [
    { g: '로테이션', n: '리버스', tip: '롤 → 우리 5번 블록 · 빈 코너 3번 · 핸들러 4번',
      start: { ...D0, b5: [444, 62], b3: [404, 222], b4: [408, 300], b1: [76, 62], b2: [104, 252] }, steps: [
      { c: '상대 5번 픽', mv: { r5: [424, 276] }, scr: ['r5'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[380, 220], [278, 128]], b5: [[400, 96], [292, 112]], r1: [[430, 280], [396, 262]] } },
      { c: '빈 코너는 3번 · 핸들러는 4번', mv: { b3: [446, 72], b4: [372, 248] } }] },
    { g: '로테이션', n: '트라이앵글', tip: '롤 → 우리 5번 블록 · 빈 코너 4번 · 핸들러 3번',
      start: { ...D0, b5: [444, 62], b4: [404, 222], b3: [408, 300], b1: [76, 62], b2: [104, 252] }, steps: [
      { c: '상대 5번 픽', mv: { r5: [424, 276] }, scr: ['r5'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[380, 220], [278, 128]], b5: [[400, 96], [292, 112]], r1: [[430, 280], [396, 262]] } },
      { c: '빈 코너는 4번 · 핸들러는 3번', mv: { b4: [446, 72], b3: [372, 248] } }] },
    { g: '로테이션', n: '킹스', tip: '롤 → 우리 5번 블록 · 3번 핸들러 · 4번 2번쪽 · 2번 코너',
      start: { r1: [446, 330], r5: [404, 262], r4: [476, 40], r3: [24, 40], r2: [50, 296], ball: 'r1', b5: [66, 60], b1: [444, 62], b2: [110, 250], b3: [410, 230], b4: [344, 322] }, steps: [
      { c: '상대 5번 픽', mv: { r5: [424, 304] }, scr: ['r5'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[370, 230], [274, 128]], b5: [[150, 90], [246, 112]] } },
      { c: '3번 핸들러 · 4번 더블팀 척', mv: { b3: [420, 296], b4: [396, 318] } },
      { c: '4번 → 2번 자리 · 2번 → 빈 코너', mv: { b4: [[300, 320], [112, 282]], b2: [70, 82] } }] },
    { g: '로테이션', n: '리버스 스택', tip: '롤 → 우리 5번 블록 · 4번 핸들러 · 3번 2번쪽 · 2번 코너',
      start: { r1: [446, 330], r5: [404, 262], r4: [476, 40], r3: [24, 40], r2: [50, 296], ball: 'r1', b5: [66, 60], b1: [444, 62], b2: [110, 250], b4: [410, 230], b3: [344, 322] }, steps: [
      { c: '상대 5번 픽', mv: { r5: [424, 304] }, scr: ['r5'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[370, 230], [274, 128]], b5: [[150, 90], [246, 112]] } },
      { c: '4번 핸들러 붙기', mv: { b4: [420, 296] } },
      { c: '3번 → 2번 자리 · 2번 → 빈 코너', mv: { b3: [[300, 330], [112, 282]], b2: [70, 82] } }] },
    { g: '로테이션', n: '펀치', tip: '2번·4번이 막고 있을 때',
      start: { r1: [440, 330], r5: [400, 300], r4: [476, 40], r3: [24, 40], r2: [44, 280], ball: 'r1', b2: [400, 262], b4: [330, 280], b3: [120, 210], b5: [60, 60], b1: [440, 64] }, steps: [
      { c: '반대 45 3번 → 골밑', mv: { b3: [[160, 170], [240, 110]] } },
      { c: '4번 → 반대 45 채우기', mv: { b4: [[230, 300], [100, 272]] } },
      { c: '5번 가는 척 → 패스 끊기', mv: { b5: [[140, 110], [80, 80]] } }] },
    { g: '로테이션', n: '하이퍼', tip: '샷클락 얼마 없을 때 / 상대 5번 골밑에 박혔을 때',
      start: { r1: [440, 360], r5: [262, 130], r4: [476, 40], r3: [24, 40], r2: [54, 300], ball: 'r1', b4: [236, 112], b5: [70, 54], b1: [440, 64], b2: [104, 250], b3: [420, 330] }, steps: [
      { c: '상대 5번 골밑에 박힘', mv: { r5: [262, 120] } },
      { c: '우리 5번 ↔ 4번 자리 바꾸기', mv: { b5: [[150, 70], [236, 104]], b4: [[150, 112], [60, 100]] } },
      { c: '수비 리바운드 확률 UP' }] },

    { g: '픽 대응', n: '① 투맨 따라붙기', tip: '픽이 약할 때 · 콜 미리 하지 말고 끝까지 따라붙기',
      start: { r1: [250, 330], r4: [190, 230], b1: [250, 300], b4: [200, 205], r2: 'LW', r3: 'RW', r5: [250, 120], ball: 'r1' }, steps: [
      { c: '상대 픽', mv: { r4: [282, 300] }, scr: ['r4'] },
      { c: '핸들러 픽 타기', mv: { r1: [[300, 330], [360, 280]] } },
      { c: '나는 픽 위로 넘어 붙기', mv: { b1: [[272, 268], [340, 262]], b4: [262, 270] } }] },
    { g: '픽 대응', n: '② 4번 따라가기 요청', tip: '하드픽일 때 · "따라가 주세요"',
      start: { r1: [250, 330], r4: [190, 230], b1: [250, 300], b4: [200, 205], r2: 'LW', r3: 'RW', r5: [250, 120], ball: 'r1' }, steps: [
      { c: '하드픽!', mv: { r4: [282, 300] }, scr: ['r4'] },
      { c: '4번이 핸들러 따라가 줌', mv: { r1: [[300, 330], [350, 290]], b4: [[300, 290], [338, 266]] } },
      { c: '나는 돌아와서 다시 붙기 → 4번 복귀', mv: { b1: [[300, 266], [352, 262]], b4: [[300, 260], [282, 250]] } }] },
    { g: '픽 대응', n: '③ 스위치', tip: '픽이 너무 세고 상대도 빠를 때',
      start: { r1: [250, 330], r4: [190, 230], b1: [250, 300], b4: [200, 205], r2: 'LW', r3: 'RW', r5: [250, 120], ball: 'r1' }, steps: [
      { c: '상대 픽', mv: { r4: [282, 300] }, scr: ['r4'] },
      { c: '"스위치!" 4번이 핸들러', mv: { r1: [[300, 330], [350, 290]], b4: [338, 268] } },
      { c: '나는 언더로 → 스크리너 롤 막기', mv: { r4: [[270, 240], [255, 160]], b1: [[262, 250], [248, 148]] } }] },
    { g: '픽 대응', n: '④ 로테이션', tip: '5아웃 · 너무 빠른 상대일 때',
      start: { r1: [250, 330], b1: [250, 300], r2: 'LW', r3: 'RW', r4: 'LC', r5: 'RC', b2: [110, 220], b3: [390, 220], b4: [70, 70], b5: [430, 70], ball: 'r1' }, steps: [
      { c: '핸들러 돌파', mv: { r1: [[290, 260], [300, 160]] } },
      { c: '가까운 5번이 막고, 나머지 한 칸씩', mv: { b5: [292, 130], b3: [440, 110], b1: [380, 226] } }] },

    { g: '2-3 존', n: '2-3 존 깨기', tip: '공방에선 비추 · 연습 필요',
      start: { b1: [180, 260], b2: [320, 260], b3: [110, 120], b5: [250, 110], b4: [390, 120], r1: [250, 340], r2: 'LW', r3: 'RW', r4: 'LC', r5: 'RC', ball: 'r1' }, steps: [
      { c: '핸들러가 한쪽으로 파고들기', mv: { r1: [[300, 290], [360, 200]] } },
      { c: '중앙 수비가 끌려옴', mv: { b5: [320, 160], b4: [400, 160] } },
      { c: '반대로 패스 → 오픈', pass: 'r4' }] }
  ];

  /* ---------------- 짧은 정리 ---------------- */
  const NOTES = {
    attack: [['💡 기억할 것', [
      '픽 기다리는 여유! 길게 타는 것도 섞기',
      '스텝백 버릇 ❌',
      '패스할 곳 먼저 보고 → 전술',
      '패스는 상대가 나한테 오려 할 때 (오고 나면 늦음)',
      '코너에선 코너에서만 드리블 (45로 ❌)',
      '반대쪽 코너로 패스 ❌',
      '우리가 슛 쏘면 → 무조건 공격 리바운드'
    ]], ['🎮 패스 버튼', ['● 일반 패스   ▲ 컷 부르기   ■ 바운스·스윙   L2 슬립']]],
    defense: [['🔒 락디 핵심', [
      '한쪽만 막고 반대로 유도',
      '픽 지날 때 L2·R2 ❌ · L스틱 미세하게',
      '오프볼: 무조건 골대와 상대 사이',
      '림프콜이면 블록 ❌ → 3점만 막기 (45로 빠지기)',
      '하드픽 → 바로 "스위치" 콜',
      '넓은 탑 위주로 막기',
      '맨투로 막았으면 한 번 더 맨투',
      '인바운드: 자기 자리 맨투 (없으면 찾아가기)'
    ]], ['🎙️ 보이스 콜', [
      '✅ "하드픽 걸린 것만 봐주세요"',
      '✅ "온볼러 넘어가면 스위치하시죠"',
      '✅ "1번한테 먹힐 테니 헬프 오지 마세요"',
      '✅ "○○님 림프 오세요, 중앙 채워주세요"',
      '✅ 3점 놓치면 "쏘리요" 한마디면 끝',
      '❌ "죄송합니다" · "스위치해야 하나요?"'
    ]]]
  };

  /* ---------------- 그리기 ---------------- */
  const svg = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };
  function drawCourt(root) {
    svg('rect', { x: 0, y: 0, width: 500, height: 400, rx: 10, fill: '#d49a5a' }, root);
    const L = { fill: 'none', stroke: '#fff', 'stroke-width': 3, opacity: .8 };
    svg('rect', { x: 10, y: 20, width: 480, height: 380, ...L }, root);
    svg('rect', { x: 170, y: 20, width: 160, height: 170, ...L }, root);
    svg('circle', { cx: 250, cy: 190, r: 58, ...L }, root);
    svg('path', { d: 'M30 20 L30 140 A230 230 0 0 0 470 140 L470 20', ...L }, root);
    svg('path', { d: 'M212 66 A38 38 0 0 0 288 66', ...L }, root);
    svg('line', { x1: 222, y1: 52, x2: 278, y2: 52, stroke: '#fff', 'stroke-width': 4 }, root);
    svg('circle', { cx: 250, cy: 64, r: 9, fill: 'none', stroke: '#f26b21', 'stroke-width': 3 }, root);
    const defs = svg('defs', {}, root);
    [['ab', '#1f4fd1'], ['ar', '#c0392b'], ['ao', '#f26b21']].forEach(([id, c]) => {
      const m = svg('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
      svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: c }, m);
    });
  }
  const ease = u => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function along(pts, u) {
    if (pts.length === 1) return pts[0];
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const d = dist(pts[i - 1], pts[i]); seg.push(d); total += d; }
    let want = total * u;
    for (let i = 0; i < seg.length; i++) {
      if (want <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, want / seg[i]) : 1; const a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
      want -= seg[i];
    }
    return pts[pts.length - 1];
  }
  // 단계별 시작·끝 자리 계산
  function build(play) {
    const st = {}; let holder = play.start.ball;
    for (const k in play.start) if (k !== 'ball') st[k] = P(play.start[k]);
    const steps = play.steps.map(s => {
      const from = { ...st }, paths = {};
      for (const id in (s.mv || {})) {
        const v = s.mv[id];
        const pts = (Array.isArray(v) && Array.isArray(v[0])) || (Array.isArray(v) && typeof v[0] === 'string') ? v.map(P) : [P(v)];
        paths[id] = [from[id], ...pts];
        st[id] = pts[pts.length - 1];
      }
      const r = { ...s, from, paths, to: { ...st }, holder, dur: s.mv ? 1300 : 900 };
      if (s.pass) holder = s.pass;
      return r;
    });
    return steps;
  }

  /* ---------------- 플레이어(애니메이션) ---------------- */
  let raf = 0, cur = null;
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function mount(box, play, onStep) {
    stop();
    box.textContent = '';
    const root = svg('svg', { viewBox: '0 0 500 400', class: 'court', role: 'img', 'aria-label': play.n + ' 움직임' }, box);
    drawCourt(root);
    const trails = svg('g', {}, root), scr = svg('g', {}, root), dots = svg('g', {}, root);
    const steps = build(play);
    const ids = Object.keys(steps[0].from);
    const nodes = {};
    ids.forEach(id => {
      const g = svg('g', {}, dots);
      svg('circle', { r: 16, fill: id[0] === 'b' ? '#1f4fd1' : '#c0392b', stroke: '#fff', 'stroke-width': 3 }, g);
      const t = svg('text', { 'text-anchor': 'middle', y: 6, fill: '#fff', 'font-size': 17, 'font-weight': 700, 'font-family': 'sans-serif' }, g);
      t.textContent = id[1];
      nodes[id] = g;
    });
    const ball = svg('circle', { r: 8, fill: '#f28c28', stroke: '#7a3a00', 'stroke-width': 2 }, dots);
    const HOLD = 1600;
    const total = steps.reduce((n, s) => n + s.dur, 0) + HOLD;
    let t0 = performance.now(), paused = false, pausedAt = 0, lastI = -1;
    function frame(now) {
      if (!box.isConnected) return stop();
      if (paused) { raf = requestAnimationFrame(frame); return; }
      let t = (now - t0) % total, i = 0;
      while (i < steps.length && t > steps[i].dur) { t -= steps[i].dur; i++; }
      const done = i >= steps.length;
      const s = steps[Math.min(i, steps.length - 1)];
      const u = done ? 1 : ease(Math.min(1, t / s.dur));
      if (i !== lastI) { lastI = i; drawGuides(s); onStep(Math.min(i, steps.length - 1)); }
      const pos = {};
      ids.forEach(id => { pos[id] = s.paths[id] ? along(s.paths[id], u) : s.to[id]; nodes[id].setAttribute('transform', `translate(${pos[id][0]},${pos[id][1]})`); });
      let bp;
      if (s.pass) {
        const k = Math.max(0, (u - .3) / .7);
        const a = pos[s.holder], b = pos[s.pass];
        bp = k <= 0 ? [a[0] + 12, a[1] - 12] : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      } else { const a = pos[s.holder]; bp = [a[0] + 12, a[1] - 12]; }
      ball.setAttribute('cx', bp[0]); ball.setAttribute('cy', bp[1]);
      raf = requestAnimationFrame(frame);
    }
    function drawGuides(s) {
      trails.textContent = ''; scr.textContent = '';
      for (const id in s.paths) {
        const d = 'M' + s.paths[id].map(p => p.join(' ')).join(' L');
        svg('path', { d, fill: 'none', stroke: id[0] === 'b' ? '#1f4fd1' : '#c0392b', 'stroke-width': 4, 'stroke-dasharray': '9 7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'marker-end': `url(#a${id[0]})`, opacity: .85 }, trails);
      }
      if (s.pass) {
        const a = s.to[s.holder], b = s.to[s.pass];
        svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#f26b21', 'stroke-width': 4, 'stroke-dasharray': '3 7', 'stroke-linecap': 'round', 'marker-end': 'url(#ao)' }, trails);
      }
      (s.scr || []).forEach(id => { const p = s.to[id]; svg('rect', { x: p[0] - 20, y: p[1] + 15, width: 40, height: 7, rx: 3, fill: '#16284d' }, scr); });
    }
    root.addEventListener('click', () => {
      paused = !paused;
      if (paused) pausedAt = performance.now(); else t0 += performance.now() - pausedAt;
      box.classList.toggle('paused', paused);
    });
    cur = { restart() { t0 = performance.now(); lastI = -1; paused = false; box.classList.remove('paused'); } };
    raf = requestAnimationFrame(frame);
  }

  /* ---------------- 화면 ---------------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let side = 'attack', group = null, idx = 0;
  function render() {
    const root = document.getElementById('tacticBody'); if (!root) return;
    const list = side === 'attack' ? ATTACK : DEFENSE;
    const groups = [...new Set(list.map(p => p.g))];
    if (!groups.includes(group)) { group = groups[0]; idx = 0; }
    document.querySelectorAll('#tacticSeg button').forEach(b => b.classList.toggle('on', b.dataset.side === side));
    root.textContent = '';

    // 1) 전술 묶음 고르기 (옆으로 스크롤)
    const chips = el('div', 'chips tchips');
    groups.forEach(g => {
      const b = el('button', g === group ? 'on' : '', g); b.type = 'button';
      b.onclick = () => { group = g; idx = 0; render(); };
      chips.append(b);
    });
    root.append(chips);
    requestAnimationFrame(() => { const on = chips.querySelector('.on'); if (on) chips.scrollLeft = on.offsetLeft - 14; });

    // 2) 세부 전술
    const plays = list.filter(p => p.g === group);
    if (idx >= plays.length) idx = 0;
    if (plays.length > 1) {
      const vs = el('div', 'tvar');
      plays.forEach((p, i) => {
        const b = el('button', i === idx ? 'on' : '', p.n); b.type = 'button';
        b.onclick = () => { idx = i; render(); };
        vs.append(b);
      });
      root.append(vs);
    }
    const play = plays[idx];
    const card = el('div', 'card tcard');
    const head = el('div', 'thead');
    const nm = el('div', 'tname', play.n);
    if (play.btn) nm.append(el('span', 'tbtn', play.btn));
    const re = el('button', 'treplay', '↺ 처음부터'); re.type = 'button'; re.onclick = () => cur && cur.restart();
    head.append(nm, re);
    card.append(head);
    if (play.tip) card.append(el('div', 'ttip', play.tip));
    const stage = el('div', 'tstage');
    const cap = el('div', 'tcap');
    const stepsEl = el('ol', 'tsteps');
    play.steps.forEach(s => stepsEl.append(el('li', '', s.c)));
    card.append(stage, cap, stepsEl, el('div', 'tlegend', '🔵 우리  🔴 상대  ┅ 이동  ┈ 패스  ▬ 스크린 · 그림 누르면 멈춤'));
    root.append(card);
    mount(stage, play, i => {
      cap.textContent = (i + 1) + '. ' + play.steps[i].c;
      [...stepsEl.children].forEach((li, k) => li.classList.toggle('on', k === i));
    });

    // 3) 짧은 정리
    NOTES[side].forEach(([title, items]) => {
      const c = el('div', 'card tnote');
      c.append(el('h2', '', title));
      const ul = el('ul');
      items.forEach(t => ul.append(el('li', '', t)));
      c.append(ul);
      root.append(c);
    });
  }
  window.Tactics = {
    show() {
      const seg = document.getElementById('tacticSeg');
      if (seg && !seg.dataset.ready) {
        seg.dataset.ready = '1';
        seg.querySelectorAll('button').forEach(b => { b.onclick = () => { side = b.dataset.side; group = null; render(); }; });
      }
      render();
    },
    hide: stop,
    _data: { ATTACK, DEFENSE }
  };
})();

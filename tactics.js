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
  // 모든 공격: 3번 왼쪽, 4번 오른쪽, 2번 오른쪽 45
  const OFF = { b1: 'TOP', b2: 'RW', b3: 'LC', b4: 'RC', b5: 'LE', ball: 'b1' };
  const OFFL = { ...OFF, b1: 'LW' };   // 1번 왼쪽 45 시작
  // 스윙(렙): 1번·2번이 양쪽 45, 5번은 가운데 3점 라인 근처
  const SW = { b1: [112, 248], b2: [388, 248], b3: 'LC', b4: 'RC', b5: [250, 282], ball: 'b1' };
  // 1번·2번 둘 다 바깥(탑 쪽)으로 빙 돌아 서로 45 자리 바꾸기 (1번이 조금 더 크게 돌아 뒤로 지나감)
  const L1a = [[150, 312], [200, 350], [250, 364]], L1b = [[300, 350], [350, 312], [388, 248]];
  const L2a = [[352, 300], [300, 320], [250, 326]], L2b = [[200, 320], [148, 300], [112, 248]];
  // 공격 그림의 상대(빨강)는 자동으로 '자기 사람과 골대 사이'에 서서 따라다녀요.
  // 이유가 있는 움직임(디나이·헬프·스크린에 걸림)만 직접 적어요. stuck = 스크린에 걸려 못 움직임
  // 좌우 뒤집기 (속공: 2번 오른쪽 레인, 3번 왼쪽 레인)
  const MS = { LW: 'RW', RW: 'LW', LC: 'RC', RC: 'LC', LE: 'RE', RE: 'LE', LT: 'RT', RT: 'LT' };
  const mp = v => typeof v === 'string' ? (MS[v] || v) : Array.isArray(v) && Array.isArray(v[0]) || (Array.isArray(v) && typeof v[0] === 'string') ? v.map(mp) : Array.isArray(v) ? [500 - v[0], v[1]] : v;
  const mir = pl => {
    const st = {}; for (const k in pl.start) st[k] = k === 'ball' ? pl.start[k] : mp(pl.start[k]);
    return { ...pl, start: st, steps: pl.steps.map(x => { if (!x.mv) return x; const mv = {}; for (const k in x.mv) mv[k] = mp(x.mv[k]); return { ...x, mv }; }) };
  };
  // 윙 컷·윙 스탑: 속공 상황 (4번·5번은 아직 못 올라옴)
  const WC = { b1: [250, 372], b3: [130, 394], b2: [380, 394], b4: [196, 398], b5: [304, 398], ball: 'b1' };
  // 속공 패스백: 5번이 멀리서 공 줌, 1번은 할 일 없음
  // 속공은 전부 5번이 뒤에서 뿌려요 (1번·4번은 안 보이게, 5번은 화면 아래 끝에 살짝 걸침)
  const FB5 = { b5: [250, 391], b2: [120, 395], b3: [380, 395], ball: 'b5' };

  // 탑키: 4번이 오른쪽 코트 밖에서 1번에게 인바운드, 5번은 골밑 쪽
  const TK = { b4: [500, 352], b1: [420, 352], b2: [88, 238], b3: 'LC', b5: [262, 176], ball: 'b4' };

  /* ---------------- 공격 ---------------- */
  const ATTACK = [
    { g: 'Wrap', n: '렙 컷', btn: '●', tip: '빙 돌다 탑→45 넘어갈 때(또는 45에서) 골밑 컷', start: SW, steps: [
      { c: '1번·2번 밖으로 빙 돌기 · 2번 수비 5번에 걸림', mv: { b1: L1a, b2: L2a, r2: [[350, 270], [284, 272]] }, scr: ['b5'] },
      { c: '2번 탑→45 넘어가며 골밑 컷', mv: { b2: [[200, 318], [222, 220], [254, 114]], b1: L1b }, stuck: ['r2'] },
      { c: '● 패스 → 레이업', pass: 'b2', stuck: ['r2'] }] },
    { g: 'Wrap', n: '렙 백', btn: '●', tip: '거의 45 도착할 때 2번 주고 → 도착하자마자 돌려받아 3점', start: { ...SW, b5: [250, 252] }, steps: [
      { c: '1번·2번 밖으로 빙 돌기', mv: { b1: [...L1a, [300, 350], [350, 312]], b2: [...L2a, [200, 320], [148, 300]] } },
      { c: '거의 다 왔을 때 1번 → 2번 패스', pass: 'b2' },
      { c: '45 도착 · 5번이 1번 수비 픽', mv: { b1: [388, 248], b2: [112, 248], b5: [336, 296] }, scr: ['b5'] },
      { c: '도착하자마자 2번 → 1번 패스 → 3점', pass: 'b1' }] },
    { g: 'Wrap', n: '렙 슬립', btn: 'L2', tip: '빙 도는 사이 5번 픽 서는 척 → 골밑', start: SW, steps: [
      { c: '1번·2번 밖으로 빙 돌기 · 5번 픽 서는 척', mv: { b1: L1a, b2: L2a, b5: [290, 300], r5: [[270, 262], [316, 286]] } },
      { c: '상대 5번 픽 막으러 올라옴 → 5번 골대로', mv: { b5: [[276, 220], [256, 114]], b1: L1b, b2: L2b }, stuck: ['r5'] },
      { c: 'L2 패스 → 골밑', pass: 'b5', stuck: ['r5'] }] },
    { g: 'Wrap', n: '페이크 렙', btn: '', tip: '수비가 스위치 준비하면 → 제자리로', start: SW, steps: [
      { c: '1번·2번 절반만 스윙', mv: { b1: [[160, 290], [196, 300]], b2: [[340, 290], [304, 300]] } },
      { c: '수비 둘이 스위치하러 가운데로', mv: { r1: [232, 280], r2: [268, 280] } },
      { c: '1번·2번 제자리로 → 수비 늦음', mv: { b1: [[160, 290], [112, 248]], b2: [[340, 290], [388, 248]] }, stuck: ['r1', 'r2'] },
      { c: '오픈된 2번에게 패스 → 3점', pass: 'b2', stuck: ['r1', 'r2'] }] },

    { g: 'PP', n: 'PP', btn: '▲→●', tip: '4번 컷 막으러 2번 수비가 도우면 → 2번이 4번 자리에서 3점', start: OFFL, steps: [
      { c: '▲ 4번 코너 → 골밑 컷', mv: { b4: [[436, 80], [384, 102]] } },
      { c: '2번 수비가 4번 막으러 가는 순간 → 2번 4번 자리로', mv: { b4: [[322, 112], [262, 106]], b2: [[440, 160], 'RC'] } },
      { c: '● 패스 → 코너 3점', pass: 'b2' }] },
    { g: 'PP', n: '리버스PP', btn: '●→▲', tip: '2번 컷 막으러 상대 센터가 들어오면 → 4번 45에서 3점', start: OFFL, steps: [
      { c: '● 2번 골밑 컷', mv: { b2: [[380, 200], [340, 164]] } },
      { c: '상대 센터가 같이 막으러 들어오는 순간 → 4번 45로', mv: { b2: [[300, 130], [262, 108]], b4: [[462, 140], 'RW'] } },
      { c: '▲ 패스 → 3점', pass: 'b4' }] },

    { g: 'OFF Pick', n: '오프픽', btn: '', tip: '2번 수비를 픽에 걸기 · 꺾을 때 패스', start: OFFL, steps: [
      { c: '5번 2번 수비에 픽', mv: { b5: [356, 214] }, scr: ['b5'] },
      { c: '2번 픽 타고 위로 올라오기', mv: { b2: [[396, 272], [340, 302]] } },
      { c: '자기 자리 쪽으로 꺾을 때 → 1번 패스', mv: { b2: [[372, 286], [406, 258]] }, pass: 'b2' },
      { c: '캐치앤슛' }] },
    { g: 'OFF Pick', n: '오프픽 슬립', btn: 'L2', tip: '수비가 픽 미리 바꾸면 → 5번 골밑', start: OFFL, steps: [
      { c: '5번 픽 서는 척', mv: { b5: [356, 214] } },
      { c: '상대가 스위치 준비 (5번 수비 바깥으로)' },
      { c: '5번 바로 골밑 슬립', mv: { b5: [262, 108] } },
      { c: '패스 → 골밑', pass: 'b5' }] },

    { g: 'Top-Key', n: '탑키', btn: '', tip: '4번 인바운드 → 코너 가는 척 → 탑에서 받기', start: TK, steps: [
      { c: '4번 → 1번 인바운드 패스', pass: 'b1' },
      { c: '4번 코너로 가는 척', mv: { b4: [[468, 300], [456, 190]], b1: [396, 334] } },
      { c: '4번 탑으로 · 1번은 코너 빈자리 쪽으로', mv: { b4: [[420, 250], [330, 312], [256, 320]], b1: [[430, 280], [444, 196]] } },
      { c: '1번 → 4번 탑 패스', pass: 'b4' }] },
    { g: 'Top-Key', n: '탑키 슬립', btn: 'L2', tip: '5번 골밑 가는 척 → 오프스크린 → 골밑 슬립', start: TK, steps: [
      { c: '4번 → 1번 인바운드 패스', pass: 'b1' },
      { c: '4번 코너 가는 척 · 5번 골밑 가는 척', mv: { b4: [[468, 300], [456, 190]], b5: [258, 128], b1: [396, 334] } },
      { c: '5번 나와서 4번에게 오프스크린', mv: { b5: [[320, 170], [408, 224]] }, scr: ['b5'] },
      { c: '4번 스크린 타고 탑으로 · 1번 코너 빈자리로', mv: { b4: [[430, 262], [340, 314], [256, 320]], b1: [[430, 290], [450, 196]] } },
      { c: '1번 → 4번 패스', pass: 'b4' },
      { c: '5번 바로 골밑 슬립', mv: { b5: [[350, 200], [262, 112]] } },
      { c: 'L2 패스 → 골밑', pass: 'b5' }] },
    { g: 'Top-Key', n: '탑키 팝', btn: '', tip: '5번 골밑 가는 척 → 오프스크린 → 3점 라인으로 팝', start: TK, steps: [
      { c: '4번 → 1번 인바운드 패스', pass: 'b1' },
      { c: '4번 코너 가는 척 · 5번 골밑 가는 척', mv: { b4: [[468, 300], [456, 190]], b5: [258, 128], b1: [396, 334] } },
      { c: '5번 나와서 4번에게 오프스크린', mv: { b5: [[320, 170], [408, 224]] }, scr: ['b5'] },
      { c: '4번 스크린 타고 탑으로 · 1번 코너 빈자리로', mv: { b4: [[430, 262], [340, 314], [256, 320]], b1: [[430, 290], [450, 196]] } },
      { c: '1번 → 4번 패스', pass: 'b4' },
      { c: '5번 바깥으로 팝', mv: { b5: [[392, 262], [398, 282]] } },
      { c: '패스 → 3점', pass: 'b5' }] },

    { g: 'Flare Up', n: '플레어업', btn: '■', tip: '3번 왼쪽 코너 → 윙 · 5번이 따라오는 수비 픽', start: OFF, steps: [
      { c: '5번이 3번 수비 길목에 픽', mv: { b5: [100, 124] }, scr: ['b5'] },
      { c: '■ 3번 코너 → 윙으로 (수비는 픽에 걸림)', mv: { b3: [[34, 124], [72, 214]] } },
      { c: '패스 → 슛', pass: 'b3' }] },
    { g: 'Flare Up', n: '덱스터', btn: '●', tip: '4번 윙으로 · 2번 V컷 → 오른쪽 코너 (1번 왼쪽에서 패스)', start: OFFL, steps: [
      { c: '● 4번 코너 → 윙 · 2번 안으로', mv: { b4: [[470, 130], [436, 186]], b2: [350, 170] } },
      { c: '2번 V컷 → 오른쪽 코너', mv: { b2: [[400, 110], 'RC'] } },
      { c: '패스 → 캐치앤슛', pass: 'b2' }] },

    { g: 'OverLoad', n: '오버로드', btn: '■', tip: '3번 골밑 컷 → 탑으로 · 5번이 3번 수비 픽', start: OFF, steps: [
      { c: '1번 왼쪽 코너 쪽으로 드리블', mv: { b1: [[170, 300], [86, 160]] } },
      { c: '3번 골대까지 컷', mv: { b3: [[110, 92], [234, 100]] } },
      { c: '5번 픽 · 3번 탑으로 올라오기', mv: { b5: [218, 204], b3: [[260, 170], [262, 250], [250, 322]] }, scr: ['b5'] },
      { c: '■ 탑에서 받기 → 슛', pass: 'b3' }] },

    { g: 'Wing Cut', n: '윙 컷', btn: '■▲', tip: '속공 · 코너 가는 척 → 45에서 바로 컷', start: WC, steps: [
      { c: '3번 코너로 가는 척', mv: { b3: [[104, 300], [84, 238]], b2: [404, 290], b1: [250, 334] } },
      { c: '45에서 바로 골밑 컷', mv: { b3: [[150, 190], [240, 112]] } },
      { c: '패스 → 레이업', pass: 'b3' }] },
    { g: 'Wing Cut', n: '윙 스탑', btn: '■▲', tip: '속공 · 컷 안 하고 45에 머물러 캐샷', start: WC, steps: [
      { c: '3번 45에 멈추기 · 2번 코너 쪽으로 살짝', mv: { b3: [[108, 300], [94, 246]], b2: [[404, 290], [436, 214]], b1: [250, 334] } },
      { c: '■ 패스 → 캐치앤슛', pass: 'b3' }] },

    // 나오스: 왼쪽 사이드 인바운드. 4번이 밖에서 1번에게 → 1번이 탑으로 올라가는 2번에게
    { g: '나오스', n: '나오스', btn: '', tip: '왼쪽 인바운드 · 2번은 반대 45에서 탑으로 올라가며 받기 · 5번 픽은 1번과 동시에',
      start: { b4: [0, 346], b1: [78, 352], b2: [408, 264], b3: 'RC', b5: 'RE', ball: 'b4' }, steps: [
      { c: '4번 → 1번 인바운드 패스', pass: 'b1' },
      { c: '2번 탑으로 올라가며 받기 · 4번 코너로 복귀', mv: { b2: [[330, 300], 'TOP'], b4: [[20, 240], [26, 130], 'LC'] }, pass: 'b2' },
      { c: '1번 3점 라인 따라 돌아 코너로 · 5번 같이 움직여 픽 · 4번 골밑까지 컷',
        mv: { b1: [[92, 290], [62, 220], [42, 140], 'LC'], b5: [[210, 176], [96, 182]], b4: [[100, 66], [242, 96]] }, scr: ['b5'], stuck: ['r1'] },
      { c: '4번 골밑에서 반대 45로 빠지기', mv: { b4: [[320, 150], 'RW'] } },
      { c: '2번 → 1번 패스 → 캐치앤슛', pass: 'b1' }] },

    mir({ g: '속공', n: '일자', btn: '', tip: '수비 2명만 돌아왔을 때 · 5번이 뿌리기', start: FB5, steps: [
      { c: '양쪽 일자로 달리기', mv: { b2: [60, 130], b3: [440, 130] } },
      { c: '수비 2명이 공으로 몰림 → 5번이 빈 쪽 패스', pass: 'b3' }] }),
    mir({ g: '속공', n: '크로스', btn: '', tip: '수비가 자기 쪽만 보면 → 교차 · 5번이 뿌리기', start: { ...FB5, b2: [150, 395], b3: [350, 395] }, steps: [
      { c: '2번 · 3번 X자로 교차', mv: { b2: [400, 140], b3: [100, 140] } },
      { c: '5번 → 빈 쪽으로 패스', pass: 'b2' }] }),
    mir({ g: '속공', n: '크로스백', btn: '', tip: '수비가 교차 따라 움직이면 → 각자 코너로 · 5번이 뿌리기', start: { ...FB5, b2: [150, 395], b3: [350, 395] }, steps: [
      { c: '2번 · 3번 교차하다가…', mv: { b2: [250, 250], b3: [250, 230] } },
      { c: '카메라 돌 때 각자 코너 복귀', mv: { b2: 'LC', b3: 'RC' } },
      { c: '5번 → 코너로 패스', pass: 'b3' }] }),
    mir({ g: '속공', n: '속공 패스백', btn: '', tip: '5번이 멀리서 · 하프라인 넘자마자 멈춰서 받기', start: FB5, steps: [
      { c: '2번 하프라인 넘자마자 멈추기', mv: { b2: [120, 352], b3: [380, 300] } },
      { c: '5번 → 2번 롱패스', pass: 'b2' },
      { c: '2번 → 3번 패스', pass: 'b3' },
      { c: '2번 바로 코너로 달리기', mv: { b2: [[90, 240], 'LC'] } },
      { c: '3번 → 2번 패스백 → 캐치앤슛', pass: 'b2' }] }),
    mir({ g: '속공', n: '패스백 컷', btn: '▲', tip: '5번 → 3번 · 2번 골밑 컷인', start: FB5, steps: [
      { c: '하프라인 넘어 2번·3번 자리 잡기', mv: { b2: [120, 352], b3: [380, 300] } },
      { c: '5번 → 3번 패스', pass: 'b3' },
      { c: '2번 바로 골밑 컷인', mv: { b2: [[170, 240], [244, 112]] } },
      { c: '▲ 패스 → 레이업', pass: 'b2' }] })
  ].map(p => ({ ...p, noDef: true }));

  /* ---------------- 수비 ---------------- */
  // 빨간 1번이 공 가진 핸들러, 빨간 5번이 픽
  const D0 = { r1: [462, 300], r5: [430, 236], r4: [476, 40], r3: [24, 40], r2: [50, 300], ball: 'r1' };
  const DEFENSE = [
    { g: '리버스', n: '리버스', tip: '롤 → 우리 5번 블록 · 빈 코너 3번 · 핸들러 4번',
      start: { ...D0, b5: [444, 62], b3: [404, 222], b4: [408, 300], b1: [76, 62], b2: [104, 252] }, steps: [
      { c: '상대 5번 픽 · 4번이 작전 콜', mv: { r5: [424, 276] }, scr: ['r5'], say: ['b4', '리버스!'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[380, 220], [278, 128]], b5: [[400, 96], [292, 112]], r1: [[430, 280], [396, 262]] } },
      { c: '빈 코너는 3번 · 핸들러는 4번', mv: { b3: [446, 72], b4: [372, 248] } }] },
    { g: '트라이앵글', n: '트라이앵글', tip: '롤 → 우리 5번 블록 · 빈 코너 4번 · 핸들러 3번',
      start: { ...D0, b5: [444, 62], b4: [404, 222], b3: [408, 300], b1: [76, 62], b2: [104, 252] }, steps: [
      { c: '상대 5번 픽 · 4번이 작전 콜', mv: { r5: [424, 276] }, scr: ['r5'], say: ['b4', '트라이앵글!'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[380, 220], [278, 128]], b5: [[400, 96], [292, 112]], r1: [[430, 280], [396, 262]] } },
      { c: '빈 코너는 4번 · 핸들러는 3번', mv: { b4: [446, 72], b3: [372, 248] } }] },
    { g: '킹스', n: '킹스', tip: '롤 → 우리 5번 블록 · 3번 핸들러 · 4번 2번쪽 · 2번 코너',
      start: { r1: [446, 330], r5: [404, 262], r4: [476, 40], r3: [24, 40], r2: [50, 296], ball: 'r1', b5: [66, 60], b1: [444, 62], b2: [110, 250], b3: [410, 230], b4: [344, 322] }, steps: [
      { c: '상대 5번 픽 · 4번이 작전 콜', mv: { r5: [424, 304] }, scr: ['r5'], say: ['b4', '킹스!'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[370, 230], [274, 128]], b5: [[150, 90], [246, 112]] } },
      { c: '3번 핸들러 · 4번 더블팀 척', mv: { b3: [420, 296], b4: [396, 318] } },
      { c: '4번 → 2번 자리 · 2번 → 빈 코너', mv: { b4: [[300, 320], [112, 282]], b2: [70, 82] } }] },
    { g: '리버스 스택', n: '리버스 스택', tip: '롤 → 우리 5번 블록 · 4번 핸들러 · 3번 2번쪽 · 2번 코너',
      start: { r1: [446, 330], r5: [404, 262], r4: [476, 40], r3: [24, 40], r2: [50, 296], ball: 'r1', b5: [66, 60], b1: [444, 62], b2: [110, 250], b4: [410, 230], b3: [344, 322] }, steps: [
      { c: '상대 5번 픽 · 4번이 작전 콜', mv: { r5: [424, 304] }, scr: ['r5'], say: ['b4', '리버스 스택!'] },
      { c: '상대 5번 골밑 롤 → 우리 5번 블록', mv: { r5: [[370, 230], [274, 128]], b5: [[150, 90], [246, 112]] } },
      { c: '4번 핸들러 붙기', mv: { b4: [420, 296] } },
      { c: '3번 → 2번 자리 · 2번 → 빈 코너', mv: { b3: [[300, 330], [112, 282]], b2: [70, 82] } }] },
    { g: '펀치', n: '펀치', tip: '2번·4번이 막고 있을 때',
      start: { r1: [440, 330], r5: [400, 300], r4: [476, 40], r3: [24, 40], r2: [44, 280], ball: 'r1', b2: [400, 262], b4: [330, 280], b3: [120, 210], b5: [60, 60], b1: [440, 64] }, steps: [
      { c: '4번 "펀치!" 콜', say: ['b4', '펀치!'] },
      { c: '반대 45 3번 → 골밑', mv: { b3: [[160, 170], [240, 110]] } },
      { c: '4번 → 반대 45 채우기', mv: { b4: [[230, 300], [100, 272]] } },
      { c: '5번 가는 척 → 패스 끊기', mv: { b5: [[140, 110], [80, 80]] } }] },
    { g: '하이퍼', n: '하이퍼', tip: '샷클락 얼마 없을 때 / 상대 5번 골밑에 박혔을 때',
      start: { r1: [440, 360], r5: [262, 130], r4: [476, 40], r3: [24, 40], r2: [54, 300], ball: 'r1', b4: [236, 112], b5: [70, 54], b1: [440, 64], b2: [104, 250], b3: [420, 330] }, steps: [
      { c: '상대 5번 골밑에 박힘 · 4번이 작전 콜', mv: { r5: [262, 120] }, say: ['b4', '하이퍼!'] },
      { c: '우리 5번 ↔ 4번 자리 바꾸기', mv: { b5: [[150, 70], [236, 104]], b4: [[150, 112], [60, 100]] } },
      { c: '수비 리바운드 확률 UP' }] }
  ];

  /* ---------------- 주의사항 (Supabase tactic_notes, 구단주가 편집) ---------------- */
  let NOTE_ROWS = [];
  let noteOpts = { canEdit: false, save: null };
  const notesOf = which => NOTE_ROWS.filter(r => r.side === which).sort((a, b) => a.ord - b.ord);

  /* ---------------- 그리기 ---------------- */
  const svg = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };
  function drawCourt(root) {
    svg('rect', { x: -14, y: 0, width: 528, height: 400, rx: 10, fill: '#d49a5a' }, root);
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
  // 농구공: 주황 공 + 검은 줄(가로·세로·양옆 곡선)
  function ballSvg(parent) {
    const g = svg('g', {}, parent);
    svg('circle', { r: 9, fill: '#f28c28', stroke: '#5a2a00', 'stroke-width': 1.6 }, g);
    svg('path', { d: 'M-9 0H9M0 -9V9M-6.2 -6.5C-2.6 -2.6 -2.6 2.6 -6.2 6.5M6.2 -6.5C2.6 -2.6 2.6 2.6 6.2 6.5', fill: 'none', stroke: '#5a2a00', 'stroke-width': 1.3 }, g);
    return g;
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
  // 수비 자리: 자기 사람과 골대 사이
  const RIM = [250, 64];
  const guard = p => { const dx = RIM[0] - p[0], dy = RIM[1] - p[1], l = Math.hypot(dx, dy) || 1, d = Math.min(30, l * .5); return [p[0] + dx / l * d, p[1] + dy / l * d]; };
  function build(play) {
    const st = {}; let holder = play.start.ball;
    for (const k in play.start) if (k !== 'ball' && !(play.noDef && k[0] === 'r')) st[k] = P(play.start[k]);
    const autoIds = [];
    if (play.auto) for (let i = 1; i <= 5; i++) if (st['b' + i] && !st['r' + i]) { st['r' + i] = guard(st['b' + i]); autoIds.push('r' + i); }
    const steps = play.steps.map(s => {
      const from = { ...st }, paths = {};
      for (const id in (s.mv || {})) {
        if (play.noDef && id[0] === 'r') continue;
        const v = s.mv[id];
        const pts = (Array.isArray(v) && Array.isArray(v[0])) || (Array.isArray(v) && typeof v[0] === 'string') ? v.map(P) : [P(v)];
        paths[id] = [from[id], ...pts];
        st[id] = pts[pts.length - 1];
      }
      // 따로 적지 않은 상대는 자기 사람을 따라감 (스크린에 걸린 상대는 그대로)
      const held = new Set(s.stuck || []);
      autoIds.forEach(r => {
        if ((s.mv && s.mv[r]) || held.has(r)) return;
        const b = 'b' + r[1], bp = paths[b];
        const pts = bp ? bp.slice(1).map(guard) : [guard(st[b])];
        const end = pts[pts.length - 1];
        if (dist(end, st[r]) < 3) return;
        paths[r] = [from[r], ...pts]; st[r] = end;
      });
      const r = { ...s, from, paths, to: { ...st }, holder, dur: Object.keys(paths).length ? 1300 : 900 };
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
    const root = svg('svg', { viewBox: '-14 0 528 400', class: 'court', role: 'img', 'aria-label': play.n + ' 움직임' }, box);
    drawCourt(root);
    const trails = svg('g', {}, root), scr = svg('g', {}, root), dots = svg('g', {}, root), talk = svg('g', {}, root);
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
    const ball = ballSvg(dots);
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
      ball.setAttribute('transform', `translate(${bp[0]},${bp[1]})`);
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
      // 말풍선: 작전명 외치기
      talk.textContent = '';
      if (s.say) {
        const [id, text] = s.say, p = s.from[id];
        const w = text.length * 24 + 30, h = 42;
        // 선수 왼쪽 위에 (오른쪽 코트 쪽 선수들을 가리지 않게)
        const x = Math.max(4, p[0] - w - 14), y = Math.max(4, p[1] - h - 26);
        const tx = Math.min(x + w - 18, p[0] - 6);
        svg('path', { d: `M${tx - 9} ${y + h - 1} L${p[0] - 10} ${p[1] - 14} L${tx + 9} ${y + h - 1} Z`, fill: '#fff', stroke: '#16284d', 'stroke-width': 3, 'stroke-linejoin': 'round' }, talk);
        svg('rect', { x, y, width: w, height: h, rx: 14, fill: '#fff', stroke: '#16284d', 'stroke-width': 3 }, talk);
        svg('rect', { x: tx - 8, y: y + h - 4, width: 16, height: 5, fill: '#fff' }, talk);
        const t = svg('text', { x: x + w / 2, y: y + 29, 'text-anchor': 'middle', fill: '#16284d', 'font-size': 22, 'font-weight': 800, 'font-family': 'sans-serif' }, talk);
        t.textContent = text;
      }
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
    requestAnimationFrame(() => { const on = chips.querySelector('.on'); if (on) chips.scrollLeft += on.getBoundingClientRect().left - chips.getBoundingClientRect().left - 14; });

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

    // 3) 주의사항
    notesOf(side).forEach(n => root.append(noteCard(n)));
  }
  function noteCard(n) {
    const c = el('div', 'card tnote');
    c.append(el('h2', '', n.title));
    const ul = el('ul');
    if (!n.lines.length) ul.append(el('li', 'tempty', '아직 없어요'));
    n.lines.forEach(t => ul.append(el('li', '', t)));
    c.append(ul);
    if (noteOpts.canEdit) {
      const bar = el('div', 'tnbar');
      const save = async (lines, btn) => {
        btn.disabled = true;
        try { await noteOpts.save(n.id, lines); n.lines = lines.map(x => x.trim()).filter(Boolean); render(); }
        catch (e) { btn.disabled = false; }
      };
      const ed = el('button', '', '편집'), add = el('button', '', '+ 추가'); ed.type = add.type = 'button';
      ed.onclick = () => {
        const f = el('div', 'tnform'), ta = el('textarea'); ta.value = n.lines.join('\n'); ta.rows = Math.max(4, n.lines.length + 1);
        const hint = el('div', 'tnhint', '한 줄에 하나씩 · 줄을 지우면 빠져요');
        const ok = el('button', 'primary', '저장'), no = el('button', 'ghost', '취소'); ok.type = no.type = 'button';
        no.onclick = () => render(); ok.onclick = () => save(ta.value.split('\n'), ok);
        const bt = el('div', 'tnbtns'); bt.append(no, ok); f.append(ta, hint, bt);
        ul.replaceWith(f); bar.remove(); ta.focus();
      };
      add.onclick = () => {
        const f = el('div', 'tnform'), inp = el('input'); inp.maxLength = 200; inp.placeholder = '추가할 내용';
        const ok = el('button', 'primary', '추가'), no = el('button', 'ghost', '취소'); ok.type = no.type = 'button';
        no.onclick = () => render(); ok.onclick = () => { if (inp.value.trim()) save([...n.lines, inp.value], ok); };
        inp.onkeydown = e => { if (e.key === 'Enter') ok.click(); };
        const bt = el('div', 'tnbtns'); bt.append(no, ok); f.append(inp, bt);
        bar.replaceWith(f); inp.focus();
      };
      bar.append(ed, add); c.append(bar);
    }
    return c;
  }
  /* ---------------- 전체보기: 스크롤 없이 가로 화면 한 장에 ---------------- */
  // 전체보기용 한 줄 (구단주 시트처럼 짧게)
  const SHORT = {
    '렙 컷': '2번 스윙컷', '렙 백': '2번 스윙 후 리턴 (패스백)', '렙 슬립': '2번 스윙 도중 5번 슬립', '페이크 렙': '2번과 절반 스윙',
    'PP': '4번 코너컷 + 2번 코너로', '리버스PP': '2번컷 + 4번 윙으로', '오프픽': '2번쪽 픽', '오프픽 슬립': '2번 픽 서는 척 → 5번 슬립',
    '탑키': '4번 코너 가는 척 → 탑', '탑키 슬립': '5번 오프스크린 → 슬립', '탑키 팝': '5번 오프스크린 → 팝',
    '플레어업': '코너 ▶ 윙으로 올리기', '덱스터': '오른쪽 · 4번 윙 · 2번 V컷 코너 캐샷', '오버로드': '1번 코너 드리블 · 3번 컷 → 탑',
    '윙 컷': '코너 가는 척 → 45에서 컷', '윙 스탑': '45에 멈춰 캐샷', '나오스': '인바운드 → 탑 가는 2번 패스 → 1번 코너 + 센터 픽 · 4번 코너→골밑→반대 45',
    '일자': '5번 → 빈 쪽 롱패스', '크로스': '2번과 3번이 교차로', '크로스백': '교차하다 각자 코너 복귀',
    '속공 패스백': '5번 → 2번 → 3번 → 2번 캐샷', '패스백 컷': '5번 → 3번 → 2번 컷인',
    '리버스': '빈 코너 3번 · 핸들러 4번', '트라이앵글': '빈 코너 4번 · 핸들러 3번', '킹스': '3번 핸들러 · 4번→2번 자리 · 2번 코너',
    '리버스 스택': '4번 핸들러 · 3번→2번 자리 · 2번 코너', '펀치': '2번·4번이 막고 있을 때', '하이퍼': '샷클락 부족 / 상대 5번 골밑'
  };
  // 공격 전체보기 맨 끝: 복기하기 ggWorker ★ + 핸들러 주의사항을 합쳐 줄인 것 (바뀌면 여기도 손으로).
  // 공격 전체보기에선 핸들러 주의사항 칸 대신 이걸 보여줘요
  const STAR = [
    ['판단', ['순간 판단보다 상황 유추 (그림)', '슛만 쏜다는 인식 X → 미들·덩크각도', '슛 전 센터 공리 확인 · 3점 라인이면 한 번 더', '조급하게 움직일 바엔 몇 번 뜯겨보기']],
    ['업코트', ['압박 오면 곡선으로 · 올라오면 거의 셋업', '막혀도 L2 패스 X → 대기 후 다시', '스틱 쭉 밀어 모란트 · 덩크각도 보기', '받으러 갈 땐 삼각형으로 (인셉 줄이기)', '상대 센터 늦음 → 세모 빈 곳 체크', '링크로 받으면 3점보다 골밑 먼저', '5번 인바운드 → 한 번에 제치거나 셋업']],
    ['셋업', ['픽 기다리는 여유 · 길게도 타기', '4번 다 올라가면 탑(넓은 쪽)으로', '탑에선 되도록 셋업 X (인셉)', '다시 받으러 갈 땐 L2 안 눌러도 OK', '안 되면 완전 셋업 · 안쪽 파기 30%']],
    ['패스', ['패스할 곳 먼저 보고 전술 시작', '세모(롤맨)·5번 롤 먼저 보기', '코너 매치업 → 네모 패스 (키 큰 1번 주의)', '3번 캐샷은 미리 · 2번 컷 애용', '스윙 많이 · 2번 스윙으로 락디 픽', '같은 각 코너컷 → 깊게 뛰며 가까이', 'L1 켜고 패스 금지']],
    ['드리블', ['스텝백 버릇 → 이스케이프·사이즈업', '와리가리 철권 금지', '아드 지킬 땐 L2로 끊기·L스틱 멈춤']],
    ['수비', ['박스 갈 땐 L2 풀고 뛰기', '간잽이 수비 = 막기보다 돌아가기!']],
  ];
  const SHEET_W = 2000, SHEET_H = 930;   // 가로 폰 비율(약 2.15:1)로 그리고 화면에 맞게 줄이기
  function overview(which) {
    const list = which === 'attack' ? ATTACK : DEFENSE;
    let v = document.getElementById('tallv');
    if (v) v.remove();
    v = el('div'); v.id = 'tallv'; document.body.append(v);
    document.body.style.overflow = 'hidden';
    const close = () => { window.removeEventListener('resize', fit); v.remove(); document.body.style.overflow = ''; };
    const x = el('button', 'ax', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.onclick = close;
    const rot = el('div', 'rot'); rot.append(el('span', '', '📱 폰을 가로로 돌리면 크게 보여요'));
    const sheet = el('div', 'sheet'); sheet.style.width = SHEET_W + 'px'; sheet.style.height = SHEET_H + 'px';
    const head = el('div', 'sh');
    head.append(el('b', '', which === 'attack' ? '⚔️ 공격 전술' : '🛡️ 수비 전술'), el('span', '', '전술을 누르면 움짤로 볼 수 있어요'));
    const cols = el('div', 'cols');
    cols.style.height = (SHEET_H - 36 - 64 - 8) + 'px';
    const groups = [...new Set(list.map(p => p.g))];
    groups.forEach(g => {
      const box = el('div', 'ag');
      const gh = el('div'); gh.append(el('span', 'agn', g)); if (g === 'Wrap') gh.append(el('span', 'agt', '많이 써라!'));
      box.append(gh);
      list.filter(p => p.g === g).forEach((p, i) => {
        const r = el('button', 'ar'); r.type = 'button';
        const d = el('div', 'apd');
        if (p.btn) d.append(el('span', 'apk', p.btn + ' '));
        d.append(el('span', 'apt', SHORT[p.n] || p.tip || p.steps.map(s => s.c).slice(0, 2).join(' → ')));
        if (p.n === g) r.append(d);   // 묶음 = 전술 하나면 이름은 위 제목으로 충분
        else r.append(el('div', 'apn', p.n), d);
        r.onclick = () => { side = which; group = g; idx = i; close(); render(); const c = document.querySelector('.tcard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        box.append(r);
      });
      cols.append(box);
    });
    (which === 'attack' ? [] : notesOf(which)).filter(r => r.lines.length).forEach((r, k) => {
      const n = el('div', 'an' + (k ? ' k' : ''));
      n.append(el('div', 'anh', r.title));
      const ul = el('ul'); r.lines.forEach(t => ul.append(el('li', '', t))); n.append(ul);
      cols.append(n);
    });
    let star = null;
    if (which === 'attack') {
      star = el('div', 'an st');
      star.append(el('div', 'anh', '★ 지지 체크 · 핸들러'));
      STAR.forEach(([g, lines]) => {
        const ul = el('ul');
        lines.forEach((t, i) => { const li = el('li'); if (!i) li.append(el('span', 'stg', g)); li.append(document.createTextNode(t)); ul.append(li); });
        star.append(ul);
      });
    }
    const wrap = el('div', 'swrap'); wrap.style.height = cols.style.height; wrap.append(cols);
    if (star) { const sp = el('div', 'spanel'); sp.append(star); wrap.append(sp); }
    sheet.append(head, wrap);
    v.append(sheet, x, rot);
    // 1) 칸 안에 다 들어가는 가장 큰 글자 크기 찾기
    const fitCols = ccs => {
      let best = [0, ccs[0]];
      for (const cc of ccs) {
        cols.style.columnCount = cc;
        let f = 60; sheet.style.fontSize = f + 'px';
        while (f > 14 && cols.scrollWidth > cols.clientWidth + 2) { f -= 1; sheet.style.fontSize = f + 'px'; }
        if (f > best[0]) best = [f, cc];
      }
      cols.style.columnCount = best[1]; sheet.style.fontSize = best[0] + 'px';
      return best[0];
    };
    if (!star) fitCols([2, 3, 4]);
    else {
      // 공격: 전술은 3칸에 글자 30px 이상 그대로, 그게 되는 가장 좁은 폭 → 남는 오른쪽 전부 지지 체크
      const full = SHEET_W - 52, MIN = 30;
      let lo = 900, hi = full - 360, w = hi;
      while (lo <= hi) { const m = (lo + hi) >> 1; cols.style.width = m + 'px'; if (fitCols([3]) >= MIN) { w = m; hi = m - 4; } else lo = m + 4; }
      cols.style.width = w + 'px'; const tf = fitCols([3]);
      // 지지 체크는 자기 글자 크기로 (작아지면 2칸)
      const sp = star.parentNode; sp.style.width = (full - w - 28) + 'px';
      for (const cc of [1, 2]) {
        sp.style.columnCount = cc;
        let f = Math.min(tf, 32); star.style.fontSize = f + 'px';
        while (f > 14 && (sp.scrollHeight > sp.clientHeight + 2 || sp.scrollWidth > sp.clientWidth + 2)) { f -= .5; star.style.fontSize = f + 'px'; }
        if (f >= 21) break;
      }
    }
    // 2) 화면 크기에 맞게 통째로 줄이기 (스크롤 없음)
    function fit() {
      const W = window.innerWidth, H = window.innerHeight;
      const k = Math.min(W / SHEET_W, H / SHEET_H);
      sheet.style.transform = `translate(${(W - SHEET_W * k) / 2}px, ${(H - SHEET_H * k) / 2}px) scale(${k})`;
    }
    fit();
    window.addEventListener('resize', fit);
  }

  window.Tactics = {
    show() {
      const seg = document.getElementById('tacticSeg');
      if (seg && !seg.dataset.ready) {
        seg.dataset.ready = '1';
        seg.querySelectorAll('button').forEach(b => { b.onclick = e => {
          if (e.target.closest('.tall')) return overview(b.dataset.side);
          side = b.dataset.side; group = null; render();
        }; });
      }
      render();
    },
    hide: stop,
    setNotes(rows, opts) {
      NOTE_ROWS = (rows || []).map(r => ({ ...r, lines: r.lines || [] }));
      noteOpts = { ...noteOpts, ...(opts || {}) };
      if (document.getElementById('tacticBody') && document.querySelector('#tacticBody .tcard')) render();
    },
    _data: { ATTACK, DEFENSE },
    // 전술보드에서 같은 코트 그림을 쓰려고
    courtSvg() { const root = svg('svg', { xmlns: NS, viewBox: '-14 0 528 400', width: 1056, height: 800 }); drawCourt(root); return root; }
  };
})();

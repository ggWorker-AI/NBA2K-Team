/* 전술보드: 코트 위 선수(파랑 1~5, 빨강 1~5)와 공을 손가락으로 옮기고, 녹화해서 다시 보기
   저장은 영상이 아니라 움직임(좌표)만 → 아래 목록에서 팀원 누구나 다시 보기 (boards 테이블, 21_boards.sql)
   좌표는 팀전술 그림과 같아요 (가로 -14~514, 세로 0~400, 위쪽이 골대) */
(function () {
  const W = 528, H = 400, OX = 14;              // 캔버스 = 코트 viewBox
  // 처음 자리 (구단주가 정한 배치)
  const START = {
    b1: [125, 342], b2: [459, 271], b3: [34, 61], b4: [467, 61], b5: [192, 290],
    r1: [103, 61], r2: [405, 233], r3: [149, 303], r4: [220, 247], r5: [404, 63],
  };
  const MAX_SEC = 60;
  let box, cv, ctx, court, pos, holder, showOpp, drag, rec, frames, playing, raf, lastTrails;
  let api = null, saved = [], curId = null, fresh = false;
  let edit = null;   // 편집 중 {id, changed: 다시 녹화했는지}   // fresh = 방금 녹화해서 아직 저장 안 함
  const KEYS = ['b1', 'b2', 'b3', 'b4', 'b5', 'r1', 'r2', 'r3', 'r4', 'r5', 'ball'];
  // 저장 형식: { v:1, opp, f:[[ms, x,y, x,y, ...(KEYS 순서)]] } · 50ms마다 하나, 정수 좌표
  function encode(fr) {
    const f = []; let last = -1e9;
    fr.forEach((x, i) => {
      if (x.t - last < 50 && i !== fr.length - 1) return;
      last = x.t; const row = [Math.round(x.t)];
      KEYS.forEach(k => row.push(Math.round(x.pos[k][0]), Math.round(x.pos[k][1])));
      f.push(row);
    });
    return { v: 1, opp: fr[0].opp, f };
  }
  function decode(d) {
    return (d.f || []).map(row => { const pos = {}; KEYS.forEach((k, i) => pos[k] = [row[1 + i * 2], row[2 + i * 2]]); return { t: row[0], pos, opp: d.opp !== false }; });
  }

  function reset() {
    pos = {};
    for (const k in START) pos[k] = [...START[k]];
    holder = 'b1'; pos.ball = ballAt('b1');
    lastTrails = null;
  }
  const ballAt = id => [pos[id][0] + 12, pos[id][1] - 12];
  const ids = () => Object.keys(pos).filter(k => k !== 'ball' && (showOpp || k[0] === 'b'));

  /* ---------- 그리기 ---------- */
  function drawBall(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fillStyle = '#f28c28'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#5a2a00'; ctx.stroke();
    ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10);
    ctx.moveTo(-6.9, -7.2); ctx.bezierCurveTo(-2.9, -2.9, -2.9, 2.9, -6.9, 7.2);
    ctx.moveTo(6.9, -7.2); ctx.bezierCurveTo(2.9, -2.9, 2.9, 2.9, 6.9, 7.2);
    ctx.stroke(); ctx.restore();
  }
  function draw(st, trails) {
    const s = cv.width / W;
    ctx.setTransform(s, 0, 0, s, OX * s, 0);
    ctx.clearRect(-OX, 0, W, H);
    if (court) ctx.drawImage(court, -OX, 0, W, H);
    else { ctx.fillStyle = '#d49a5a'; ctx.fillRect(-OX, 0, W, H); }
    if (trails) {   // 재생할 때 지나온 길 (점선)
      ctx.setLineDash([9, 7]); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const k in trails) {
        if (k[0] === 'r' && !st.opp) continue;
        const t = trails[k]; if (t.length < 2) continue;
        ctx.strokeStyle = k === 'ball' ? '#f26b21cc' : k[0] === 'b' ? '#1f4fd1aa' : '#c0392baa';
        ctx.beginPath(); ctx.moveTo(t[0][0], t[0][1]); for (const p of t) ctx.lineTo(p[0], p[1]); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    for (const k of Object.keys(st.pos)) {
      if (k === 'ball' || (k[0] === 'r' && !st.opp)) continue;
      const [x, y] = st.pos[k];
      ctx.beginPath(); ctx.arc(x, y, 16, 0, 7);
      ctx.fillStyle = k[0] === 'b' ? '#1f4fd1' : '#c0392b'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = (drag && drag.id === k) ? '#ffe066' : '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 17px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(k[1], x, y + 1);
    }
    drawBall(st.pos.ball[0], st.pos.ball[1]);
  }
  const snap = () => ({ pos: JSON.parse(JSON.stringify(pos)), opp: showOpp });
  const paint = () => draw(snap(), lastTrails);

  /* ---------- 손가락으로 옮기기 ---------- */
  function pt(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W - OX, (e.clientY - r.top) / r.height * H];
  }
  let lastTap = null, closing = false, stopPlay = null;
  // 공 바로 옆 선수가 공 가진 사람
  function nearHolder() {
    let best = null, bd = 24;
    for (const k of ids()) { const d = Math.hypot(pos.ball[0] - pos[k][0], pos.ball[1] - pos[k][1]); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  function down(e) {
    if (playing) return;
    const p = pt(e);
    let best = null, bd = 1e9;
    const bdist = Math.hypot(p[0] - pos.ball[0], p[1] - pos.ball[1]);
    if (bdist < 16) best = 'ball';
    else for (const k of ids()) { const d = Math.hypot(p[0] - pos[k][0], p[1] - pos[k][1]); if (d < 26 && d < bd) { bd = d; best = k; } }
    if (!best) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    if (best === 'ball') holder = null;
    drag = { id: best, dx: pos[best][0] - p[0], dy: pos[best][1] - p[1] };
    lastTrails = null; paint();
  }
  function move(e) {
    if (!drag) return;
    const p = pt(e), k = drag.id;
    pos[k] = [Math.max(-6, Math.min(506, p[0] + drag.dx)), Math.max(8, Math.min(396, p[1] + drag.dy))];
    if (k !== 'ball' && holder === k) pos.ball = ballAt(k);
    paint();
  }
  function up() {
    if (!drag) return;
    if (drag.id === 'ball') {   // 선수 가까이 놓으면 그 선수가 공을 가져요 (같이 움직임)
      let best = null, bd = 30;
      for (const k of ids()) { const d = Math.hypot(pos.ball[0] - pos[k][0], pos.ball[1] - pos[k][1]); if (d < bd) { bd = d; best = k; } }
      if (best) { holder = best; pos.ball = ballAt(best); }
    }
    drag = null; paint();
  }

  /* ---------- 녹화·재생 ---------- */
  function setBtn() {
    const q = s => box.querySelector(s);
    q('.bRec').textContent = rec ? '⏹ 녹화 끝' : '⏺ 녹화';
    q('.bRec').classList.toggle('on', !!rec);
    box.classList.toggle('recing', !!rec);
    q('.bPlay').textContent = playing ? '⏹ 정지' : '▶ 재생';
    q('.bPlay').classList.toggle('stop', !!playing);
    q('.bPlay').disabled = !playing && (!frames || frames.length < 2 || !!rec);
    q('.bSave').disabled = !fresh || !frames || frames.length < 2 || !!rec || !!playing;
    q('.bOpp').disabled = !!rec || !!playing;
    q('.bOpp').textContent = showOpp ? '상대 숨기기' : '상대 보이기';
    q('.bHint').textContent = rec ? '녹화 중… 선수·공을 움직이세요 (최대 ' + MAX_SEC + '초)'
      : playing ? '재생 중…'
      : edit ? (edit.changed ? '새로 녹화했어요 · 💾 저장하면 움직임이 바뀌어요' : '편집 중 · 제목만 바꾸거나, 선수 놓고 다시 녹화하면 움직임이 바뀌어요')
      : fresh ? '저장 안 했어요 · 📌 저장을 누르면 아래 목록에 올라가요'
      : frames && frames.length > 1 ? '▶ 재생으로 다시 보기 · 아래 목록에서 다른 전술 보기'
      : '선수와 공을 손가락으로 옮겨요 · 공을 선수 옆에 놓으면 같이 움직여요';
  }
  function startRec() {
    frames = [{ t: 0, ...snap() }];
    rec = { t0: performance.now() };
    const tick = now => {
      if (!rec) return;
      const t = now - rec.t0;
      frames.push({ t, ...snap() });
      const left = Math.ceil(MAX_SEC - t / 1000);
      box.querySelector('.bTimer').textContent = '⏺ ' + Math.floor(t / 1000) + '초';
      if (left <= 0) return stopRec();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    setBtn();
  }
  function stopRec() {
    rec = null; cancelAnimationFrame(raf);
    box.querySelector('.bTimer').textContent = '';
    // 앞뒤로 가만히 있던 부분은 잘라요
    const same = (a, b) => JSON.stringify(a.pos) === JSON.stringify(b.pos);
    let i = 0; while (i < frames.length - 1 && same(frames[i], frames[i + 1])) i++;
    let j = frames.length - 1; while (j > i && same(frames[j], frames[j - 1])) j--;
    const t0 = frames[Math.max(0, i - 1)].t;
    frames = frames.slice(Math.max(0, i - 1), j + 1).map(f => ({ ...f, t: f.t - t0 }));
    fresh = frames.length > 1; curId = null;
    try { localStorage.setItem('board2k', JSON.stringify(encode(frames))); } catch (e) {}
    setBtn(); if (saved.length) renderList();
    if (edit) { if (frames.length > 1) edit.changed = true; fresh = false; curId = edit.id; setBtn(); return; }
    if (fresh && api && !closing) setTimeout(save, 80);   // 녹화 끝나면 바로 이름 묻고 저장
  }
  // 녹화한 걸 다시 그리기 (onDone: 끝나면)
  function play(onDone) {
    if (!frames || frames.length < 2) return;
    playing = true; setBtn();
    const end = frames[frames.length - 1].t, HOLD = 900;
    const trails = {};
    for (const id in frames[0].pos) trails[id] = [frames[0].pos[id]];
    let k = 0, t0 = performance.now(), cur = frames[0], tr = trails;
    // 멈추면 그 자리에서 멈춰요 (지나온 길은 남김)
    const finish = (st, trl) => {
      cancelAnimationFrame(raf); playing = false; stopPlay = null;
      pos = JSON.parse(JSON.stringify(st.pos)); showOpp = st.opp; lastTrails = trl;
      holder = nearHolder(); setBtn(); paint();
    };
    stopPlay = () => finish(cur, tr);
    const tick = now => {
      const t = now - t0;
      while (k < frames.length - 1 && frames[k + 1].t <= t) {
        k++;
        const f = frames[k];
        for (const id in f.pos) { const a = trails[id], p = f.pos[id], l = a[a.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 2) a.push(p); }
      }
      // 사이 프레임은 부드럽게 이어서
      const a = frames[k], b = frames[Math.min(k + 1, frames.length - 1)];
      const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
      cur = { pos: {}, opp: a.opp };
      for (const id in a.pos) cur.pos[id] = [a.pos[id][0] + (b.pos[id][0] - a.pos[id][0]) * u, a.pos[id][1] + (b.pos[id][1] - a.pos[id][1]) * u];
      tr = {}; for (const id in trails) tr[id] = [...trails[id], cur.pos[id]];
      draw(cur, tr);
      if (t < end + HOLD) raf = requestAnimationFrame(tick);
      else { finish(frames[frames.length - 1], trails); if (onDone) onDone(); }
    };
    raf = requestAnimationFrame(tick);
  }
  // 목록에 저장 (제목만 묻고 움직임 좌표만 올려요)
  async function save() {
    if (!api || !frames || frames.length < 2) return;
    const d = new Date(), def = `전술 ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const title = prompt('저장할 이름 (예: 나오스 수비 대응)', def);
    if (title == null) return;
    if (!title.trim()) return api.toast('이름을 적어주세요');
    const btn = box.querySelector('.bSave'); btn.disabled = true;
    try {
      curId = await api.call('board_save', { p_title: title.trim().slice(0, 40), p_data: encode(frames) });
      fresh = false; api.toast('저장했어요 📌'); loadList();
    } catch (e) { api.toast('저장 실패: ' + (e.message || e)); }
    setBtn();
  }
  async function loadList() {
    const el = box.querySelector('.blist');
    if (!api) { el.innerHTML = ''; return; }
    try { saved = await api.call('board_list') || []; } catch (e) { el.textContent = '목록을 못 불러왔어요'; return; }
    renderList();
  }
  function renderList() {
    const el = box.querySelector('.blist'); el.textContent = '';
    const h = document.createElement('div'); h.className = 'blh'; h.textContent = `📁 저장된 전술 (${saved.length})`; el.append(h);
    if (!saved.length) { const e = document.createElement('div'); e.className = 'bempty'; e.textContent = '아직 저장된 전술이 없어요. 녹화하고 📌 저장을 눌러보세요.'; el.append(e); return; }
    saved.forEach(x => {
      const it = document.createElement('div'); it.className = 'bitem' + (x.id === curId ? ' on' : '');
      const info = document.createElement('div'); info.className = 'binfo';
      const t = document.createElement('b'); t.textContent = x.title;
      const m = document.createElement('small');
      m.textContent = x.author + ' · ' + new Date(x.created_at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric' }) + (x.sec ? ' · ' + x.sec + '초' : '');
      info.append(t, m);
      const pl = document.createElement('button'); pl.type = 'button'; pl.className = 'bgo'; pl.textContent = '▶ 보기';
      pl.onclick = () => view(x);
      info.onclick = () => view(x);
      it.append(info, pl);
      if (x.author === api.me() || api.isOwner()) {
        const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'bdel bed'; ed.textContent = '편집';
        ed.onclick = () => startEdit(x);
        it.append(ed);
        const del = document.createElement('button'); del.type = 'button'; del.className = 'bdel'; del.textContent = '삭제';
        del.onclick = async () => {
          if (!confirm(`'${x.title}' 을(를) 지울까요?`)) return;
          try { await api.call('board_delete', { p_id: x.id }); if (curId === x.id) curId = null; loadList(); } catch (e) { api.toast('삭제 실패'); }
        };
        it.append(del);
      }
      el.append(it);
    });
  }
  // 편집: 불러와서 처음 자리에 놓고, 제목 고치기 / 다시 녹화
  async function startEdit(x) {
    if (rec) return;
    if (playing && stopPlay) stopPlay();
    if (fresh && !confirm('방금 녹화한 건 저장 안 했어요. 그래도 편집할까요?')) return;
    try {
      const d = await api.call('board_get', { p_id: x.id });
      const fr = decode(d || {}); if (fr.length < 2) return api.toast('움직임이 없어요');
      frames = fr; curId = x.id; fresh = false; showOpp = fr[0].opp;
      pos = JSON.parse(JSON.stringify(fr[0].pos)); holder = nearHolder(); lastTrails = null;
      edit = { id: x.id, changed: false };
      const bar = box.querySelector('.bedit'); bar.classList.remove('hide');
      bar.querySelector('input').value = x.title;
      renderList(); setBtn(); paint();
    } catch (e) { api.toast('불러오기 실패'); }
  }
  function endEdit() { edit = null; box.querySelector('.bedit').classList.add('hide'); setBtn(); renderList(); }
  async function saveEdit() {
    const title = box.querySelector('.bedit input').value.trim();
    if (!title) return api.toast('제목을 적어주세요');
    if (rec) stopRec();
    const b = box.querySelector('.beSave'); b.disabled = true;
    try {
      await api.call('board_update', { p_id: edit.id, p_title: title.slice(0, 40), p_data: edit.changed && frames && frames.length > 1 ? encode(frames) : null });
      api.toast(edit.changed ? '제목·움직임 저장했어요' : '제목 바꿨어요');
      endEdit(); loadList();
    } catch (e) { api.toast('저장 실패: ' + (e.message || e)); }
    b.disabled = false;
  }
  async function view(x) {
    if (rec || playing) return;
    if (edit && edit.id !== x.id && !confirm('편집 중이에요. 저장 안 하고 다른 걸 볼까요?')) return;
    if (edit && edit.id !== x.id) endEdit();
    if (fresh && !confirm('방금 녹화한 건 저장 안 했어요. 그래도 다른 걸 볼까요?')) return;
    try {
      const d = await api.call('board_get', { p_id: x.id });
      const fr = decode(d || {}); if (fr.length < 2) return api.toast('움직임이 없어요');
      frames = fr; curId = x.id; fresh = false; showOpp = fr[0].opp;
      box.querySelector('.bwrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
      renderList(); play();
    } catch (e) { api.toast('불러오기 실패'); }
  }

  /* ---------- 화면 ---------- */
  function build() {
    box = document.createElement('div'); box.id = 'tboard'; box.className = 'hide';
    box.innerHTML = `<div class="bwrap">
      <div class="bhead"><b><span class="bico">🎯</span> 전술보드</b><small class="btip">⏺ 녹화 → 옮기기 → 끝내면 저장</small><span class="bTimer"></span><button type="button" class="bClose" aria-label="닫기">✕</button></div>
      <div class="bedit hide"><span>✏️ 편집</span><input maxlength="40" placeholder="전술 이름"><button type="button" class="beSave">💾 저장</button><button type="button" class="beCancel">취소</button></div>
      <div class="bmain"><canvas width="1056" height="800" aria-label="전술보드 코트"></canvas>
      <div class="bside"><div class="bHint"></div>
      <div class="bbtns">
        <button type="button" class="bRec">⏺ 녹화</button>
        <button type="button" class="bPlay">▶ 재생</button>
        <button type="button" class="bSave">📌 저장</button>
      </div>
      <div class="bbtns sub">
        <button type="button" class="bReset">🔄 리셋</button>
        <button type="button" class="bOpp">상대 숨기기</button>
      </div></div></div>
      <div class="blist"></div></div>
      <div class="bsplit" title="끌어서 크기 조절" aria-label="크기 조절"><i></i></div>
      <div class="bvid"><div class="bvh">📺 내 라이브 <small>보면서 전술 그리기</small></div>
      <div class="bvp"><div class="bvidle">영상을 고르세요</div></div><b class="bvt"></b>
      <div class="bvl"></div></div>`;
    document.body.append(box);
    // 보드 ↔ 영상 사이 세로선 끌어서 크기 조절 (PC, 기기에 기억)
    const sp = box.querySelector('.bsplit');
    sp.addEventListener('pointerdown', e => {
      e.preventDefault(); sp.setPointerCapture(e.pointerId); box.classList.add('dragging');
      const mv = ev => setSplit(ev.clientX - box.querySelector('.bwrap').getBoundingClientRect().left);
      const upf = () => { box.classList.remove('dragging'); sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', upf); sp.removeEventListener('pointercancel', upf); try { localStorage.setItem('boardSplit', String(splitW)); } catch (er) {} };
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', upf); sp.addEventListener('pointercancel', upf);
    });
    sp.ondblclick = () => { splitW = 0; try { localStorage.removeItem('boardSplit'); } catch (er) {} applySplit(); fit(); };
    cv = box.querySelector('canvas'); ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    box.querySelector('.bClose').onclick = close;
    box.querySelector('.beSave').onclick = saveEdit;
    box.querySelector('.beCancel').onclick = () => { if (edit.changed && !confirm('다시 녹화한 건 버릴까요?')) return; endEdit(); };
    box.querySelector('.bRec').onclick = () => { if (playing && stopPlay) stopPlay(); rec ? stopRec() : startRec(); };
    box.querySelector('.bPlay').onclick = () => (playing ? stopPlay && stopPlay() : play());
    box.querySelector('.bSave').onclick = save;
    // 리셋: 녹화·재생 중이어도 다 멈추고 처음 자리로 (저장 안 함)
    box.querySelector('.bReset').onclick = () => {
      if (rec) { closing = true; stopRec(); closing = false; }
      if (playing && stopPlay) stopPlay();
      cancelAnimationFrame(raf); playing = false; drag = null;
      reset(); frames = null; fresh = false; curId = null; paint(); setBtn(); if (saved.length) renderList();
    };
    box.querySelector('.bOpp').onclick = () => { showOpp = !showOpp; paint(); setBtn(); };
    // 코트 그림 (팀전술과 같은 그림)
    if (window.Tactics && Tactics.courtSvg) {
      const img = new Image();
      img.onload = () => { court = img; paint(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(Tactics.courtSvg()));
    }
    try { const d = JSON.parse(localStorage.getItem('board2k') || 'null'); if (d && d.f) { const f = decode(d); if (f.length > 1) frames = f; } } catch (e) {}
  }
  /* ---------- PC 넓은 화면: 오른쪽에 내 라이브 목록 + 플레이어 ---------- */
  let lives = null, vidOn = null, splitW = +(localStorage.getItem('boardSplit') || 0);
  function applySplit() {
    const bw = box.querySelector('.bwrap');
    if (splitW && box.classList.contains('wide')) {
      const w = Math.max(360, Math.min(splitW, innerWidth - 32 - 18 * 2 - 320));
      bw.style.flex = `0 0 ${w}px`; bw.style.maxWidth = 'none';
    } else { bw.style.flex = ''; bw.style.maxWidth = ''; }
  }
  function setSplit(w) { splitW = Math.round(w); applySplit(); fit(); }
  const isWide = () => innerWidth >= 1200 && innerHeight >= 600;
  function playVid(v, auto = true) {
    vidOn = v.yt;
    const p = box.querySelector('.bvp');
    p.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.yt}?playsinline=1&rel=0&autoplay=${auto ? 1 : 0}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="라이브 영상"></iframe>`;
    box.querySelector('.bvt').textContent = v.title || '';
    renderVids();
  }
  function renderVids() {
    const l = box.querySelector('.bvl'); l.textContent = '';
    if (!lives) { l.innerHTML = '<div class="bempty">불러오는 중…</div>'; return; }
    if (!lives.length) { l.innerHTML = '<div class="bempty">아직 라이브가 없어요</div>'; return; }
    lives.forEach(v => {
      const it = document.createElement('button'); it.type = 'button'; it.className = 'bvi' + (v.yt === vidOn ? ' on' : '');
      const im = document.createElement('img'); im.loading = 'lazy'; im.alt = ''; im.onerror = () => { im.style.visibility = 'hidden'; }; im.src = `https://i.ytimg.com/vi/${v.yt}/mqdefault.jpg`;
      const tx = document.createElement('div'); const b = document.createElement('b'); b.textContent = v.title || '라이브';
      const sm = document.createElement('small'); sm.textContent = v.date || '';
      if (v.air) { const a = document.createElement('span'); a.className = 'bvair'; a.textContent = '● 방송 중'; sm.prepend(a); }
      tx.append(b, sm); it.append(im, tx);
      it.onclick = () => playVid(v);
      l.append(it);
    });
  }
  async function loadVids() {
    if (!api.lives || lives) return;
    renderVids();
    try { lives = await api.lives(); } catch (e) { lives = []; }
    renderVids();
    if (!vidOn && lives[0]) playVid(lives[0], false);   // 처음엔 멈춘 상태로
  }
  // 화면에 맞게 코트 크기 (가로 화면이면 버튼은 오른쪽)
  function fit() {
    if (!box || box.classList.contains('hide')) return;
    const wide = isWide() && !!api.lives;
    box.classList.toggle('wide', wide);
    if (wide) loadVids();
    applySplit();
    const land = !wide && innerWidth > innerHeight && innerHeight < 620;
    box.classList.toggle('land', land);
    const wrap = box.querySelector('.bwrap').clientWidth;
    const availW = land ? wrap - 190 : wrap;
    const availH = innerHeight - (land ? 80 : box.classList.contains('wide') ? 300 : 420);   // 세로 화면: 아래 목록 자리 남기기
    const w = Math.max(200, Math.min(availW, availH * W / H));
    cv.style.width = w + 'px'; cv.style.height = (w * H / W) + 'px';
  }
  addEventListener('resize', () => setTimeout(fit, 60));
  // opts: { call(fn, body), me(), isOwner(), toast(msg) } — 앱에서 넘겨줘요
  let pendingVid = null;
  function open(opts) {
    if (opts) api = opts;
    if (!box) { showOpp = true; reset(); build(); }
    box.classList.remove('hide'); document.body.classList.add('noscroll');
    box.scrollTop = 0;
    setBtn(); fit(); paint(); loadList();
    if (pendingVid && box.classList.contains('wide')) { const v = pendingVid; pendingVid = null; playVid(v, false); }
  }
  function close() {
    if (rec) { closing = true; stopRec(); closing = false; }
    if (playing && stopPlay) stopPlay();
    cancelAnimationFrame(raf); playing = false;
    box.classList.add('hide'); document.body.classList.remove('noscroll');
    // 영상은 닫으면 멈춰요 (다시 열면 같은 영상)
    const p = box.querySelector('.bvp'); if (p && vidOn) { p.innerHTML = '<div class="bvidle">영상을 고르세요</div>'; const v = (lives || []).find(x => x.yt === vidOn); vidOn = null; if (v) pendingVid = v; }
  }
  window.Board = { open };
})();

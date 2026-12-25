/* 전술보드: 코트 위 선수(파랑 1~5, 빨강 1~5)와 공을 손가락으로 옮기고, 녹화해서 다시 보거나 영상으로 저장
   좌표는 팀전술 그림과 같아요 (가로 -14~514, 세로 0~400, 위쪽이 골대) */
(function () {
  const W = 528, H = 400, OX = 14;              // 캔버스 = 코트 viewBox
  const START = {
    b1: [250, 322], b2: [412, 238], b3: [34, 60], b4: [466, 60], b5: [178, 182],
  };
  const RIM = [250, 64];
  const guard = p => { const dx = RIM[0] - p[0], dy = RIM[1] - p[1], l = Math.hypot(dx, dy) || 1, d = Math.min(30, l * .5); return [p[0] + dx / l * d, p[1] + dy / l * d]; };
  const MAX_SEC = 60;
  let box, cv, ctx, court, pos, holder, showOpp, drag, rec, frames, playing, raf, lastTrails;

  function reset() {
    pos = {};
    for (const k in START) { pos[k] = [...START[k]]; pos['r' + k[1]] = guard(START[k]); }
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
    q('.bPlay').disabled = q('.bSave').disabled = !frames || frames.length < 2 || !!rec || !!playing;
    q('.bReset').disabled = q('.bOpp').disabled = !!rec || !!playing;
    q('.bOpp').textContent = showOpp ? '상대 숨기기' : '상대 보이기';
    q('.bHint').textContent = rec ? '녹화 중… 선수·공을 움직이세요 (최대 ' + MAX_SEC + '초)'
      : playing ? '재생 중…' : frames && frames.length > 1 ? '▶ 재생으로 다시 보기 · 💾 영상으로 저장해서 카톡에 공유'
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
    try { localStorage.setItem('board2k', JSON.stringify(frames.filter((f, k) => k % 2 === 0 || k === frames.length - 1))); } catch (e) {}
    setBtn();
  }
  // 녹화한 걸 다시 그리기 (onDone: 끝나면)
  function play(onDone) {
    if (!frames || frames.length < 2) return;
    playing = true; setBtn();
    const end = frames[frames.length - 1].t, HOLD = 900;
    const trails = {};
    let k = 0, t0 = performance.now();
    const tick = now => {
      const t = now - t0;
      while (k < frames.length - 1 && frames[k + 1].t <= t) {
        k++;
        const f = frames[k];
        for (const id in f.pos) { (trails[id] = trails[id] || [frames[0].pos[id]]); const a = trails[id], p = f.pos[id], l = a[a.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 2) a.push(p); }
      }
      draw(frames[k], trails);
      if (t < end + HOLD) raf = requestAnimationFrame(tick);
      else {
        playing = false;
        const last = frames[frames.length - 1];
        pos = JSON.parse(JSON.stringify(last.pos)); showOpp = last.opp; lastTrails = trails;
        setBtn(); paint();
        if (onDone) onDone();
      }
    };
    raf = requestAnimationFrame(tick);
  }
  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
  }
  async function save() {
    if (!cv.captureStream || !window.MediaRecorder) return alert('이 브라우저에서는 영상 저장이 안 돼요. ▶ 재생을 화면 녹화로 찍어 주세요.');
    const mime = pickMime(), stream = cv.captureStream(30);
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : {});
    const chunks = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      const type = (mr.mimeType || mime || 'video/webm').split(';')[0];
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type });
      const file = new File([blob], 'tactic-board.' + ext, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: '전술보드' }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    };
    mr.start();
    play(() => setTimeout(() => mr.stop(), 200));
  }

  /* ---------- 화면 ---------- */
  function build() {
    box = document.createElement('div'); box.id = 'tboard'; box.className = 'hide';
    box.innerHTML = `<div class="bwrap">
      <div class="bhead"><b>🎯 전술보드</b><span class="bTimer"></span><button type="button" class="bClose" aria-label="닫기">✕</button></div>
      <div class="bmain"><canvas width="1056" height="800" aria-label="전술보드 코트"></canvas>
      <div class="bside"><div class="bHint"></div>
      <div class="bbtns">
        <button type="button" class="bRec">⏺ 녹화</button>
        <button type="button" class="bPlay">▶ 재생</button>
        <button type="button" class="bSave">💾 영상 저장</button>
      </div>
      <div class="bbtns sub">
        <button type="button" class="bReset">🔄 처음 자리</button>
        <button type="button" class="bOpp">상대 숨기기</button>
      </div></div></div></div>`;
    document.body.append(box);
    cv = box.querySelector('canvas'); ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    box.querySelector('.bClose').onclick = close;
    box.querySelector('.bRec').onclick = () => (rec ? stopRec() : startRec());
    box.querySelector('.bPlay').onclick = () => play();
    box.querySelector('.bSave').onclick = save;
    box.querySelector('.bReset').onclick = () => { reset(); frames = null; paint(); setBtn(); };
    box.querySelector('.bOpp').onclick = () => { showOpp = !showOpp; paint(); setBtn(); };
    // 코트 그림 (팀전술과 같은 그림)
    if (window.Tactics && Tactics.courtSvg) {
      const img = new Image();
      img.onload = () => { court = img; paint(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(Tactics.courtSvg()));
    }
    try { const f = JSON.parse(localStorage.getItem('board2k') || 'null'); if (Array.isArray(f) && f.length > 1) frames = f; } catch (e) {}
  }
  // 화면에 맞게 코트 크기 (가로 화면이면 버튼은 오른쪽)
  function fit() {
    if (!box || box.classList.contains('hide')) return;
    const land = innerWidth > innerHeight && innerHeight < 620;
    box.classList.toggle('land', land);
    const wrap = box.querySelector('.bwrap').clientWidth;
    const availW = land ? wrap - 190 : wrap;
    const availH = innerHeight - (land ? 80 : 250);
    const w = Math.max(200, Math.min(availW, availH * W / H));
    cv.style.width = w + 'px'; cv.style.height = (w * H / W) + 'px';
  }
  addEventListener('resize', () => setTimeout(fit, 60));
  function open() {
    if (!box) { showOpp = true; reset(); build(); }
    box.classList.remove('hide'); document.body.classList.add('noscroll');
    setBtn(); fit(); paint();
  }
  function close() {
    if (rec) stopRec();
    cancelAnimationFrame(raf); playing = false;
    box.classList.add('hide'); document.body.classList.remove('noscroll');
  }
  window.Board = { open };
})();

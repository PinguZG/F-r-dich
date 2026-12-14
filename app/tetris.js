// Tetris (nur im Gerät, Rekord bleibt lokal). Steuerung: Tippen = drehen, nach links/rechts ziehen = bewegen,
// nach unten ziehen = schneller, nach unten schnippen = fallen lassen. Dazu Knöpfe und Tastatur (Pfeile, Leertaste, P).
// Pausiert beim Verlassen; Stand bleibt im Gerät.
(() => {
  const $ = id => document.getElementById(id);
  const W = 10, H = 20;
  const SHAPES = { // Zellen je Drehung als [x,y] in 4x4-Box (Standard-Rotationen)
    I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]],
  };
  const COL = { I: ['#7fe3ee', '#2bb5c9'], O: ['#ffe27a', '#f0b429'], T: ['#d9a6ff', '#a15de0'], S: ['#9fe59a', '#4cb85a'], Z: ['#ff9aa8', '#e5455f'], J: ['#8fb2ff', '#4a74e0'], L: ['#ffc48a', '#f0803c'] };
  const KEY = 'wir-tetris-best';
  let board, cur, bag = [], next, score, lines, level, over, running, started, best = 0, acc = 0, last = 0, flash = null, softHeld = false;
  try { best = +localStorage.getItem(KEY) || 0; } catch (_) {}

  const cv = $('ttBoard'), ctx = cv.getContext('2d'), nx = $('ttNext'), nctx = nx.getContext('2d');
  let cell = 20;
  const isActive = () => $('s-tetris').classList.contains('active');
  const speed = () => Math.max(70, 800 * Math.pow(0.82, level - 1)); // ms pro Zeile

  function takeType() {
    if (!bag.length) { bag = Object.keys(SHAPES); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } }
    return bag.pop();
  }
  const rot = (cells, type) => { // 90° im Uhrzeigersinn
    if (type === 'O') return cells;
    const n = type === 'I' ? 4 : 3;
    return cells.map(([x, y]) => [n - 1 - y, x]);
  };
  function spawn() {
    const type = next || takeType(); next = takeType();
    cur = { type, cells: SHAPES[type].map(c => c.slice()), x: type === 'O' ? 3 : 3, y: type === 'I' ? -1 : 0 };
    if (collide(cur.cells, cur.x, cur.y)) end();
    drawNext();
  }
  function collide(cells, x, y) {
    return cells.some(([cx, cy]) => { const px = x + cx, py = y + cy; return px < 0 || px >= W || py >= H || (py >= 0 && board[py][px]); });
  }
  function move(dx) { if (!ok()) return; if (!collide(cur.cells, cur.x + dx, cur.y)) { cur.x += dx; draw(); } }
  function rotate() {
    if (!ok() || cur.type === 'O') return;
    const c = rot(cur.cells, cur.type);
    for (const k of [0, -1, 1, -2, 2]) if (!collide(c, cur.x + k, cur.y)) { cur.cells = c; cur.x += k; draw(); return; }
  }
  const ok = () => running && !over && cur && !flash;
  function drop1() {
    if (!ok()) return false;
    if (!collide(cur.cells, cur.x, cur.y + 1)) { cur.y++; return true; }
    lock(); return false;
  }
  function hardDrop() {
    if (!ok()) return;
    let n = 0; while (!collide(cur.cells, cur.x, cur.y + 1)) { cur.y++; n++; }
    score += n * 2; lock();
  }
  function lock() {
    for (const [cx, cy] of cur.cells) { const py = cur.y + cy; if (py >= 0) board[py][cur.x + cx] = cur.type; else return end(); }
    navigator.vibrate?.(6);
    const full = []; for (let y = 0; y < H; y++) if (board[y].every(Boolean)) full.push(y);
    if (full.length) {
      flash = { rows: full, t: 0 };
    } else spawn();
    cur = flash ? null : cur;
    info();
  }
  function clearRows() {
    const rows = flash.rows; flash = null;
    board = board.filter((_, y) => !rows.includes(y));
    while (board.length < H) board.unshift(Array(W).fill(0));
    const n = rows.length;
    score += [0, 100, 300, 500, 800][n] * level; lines += n;
    const lv = 1 + Math.floor(lines / 10);
    if (lv > level) { level = lv; $('ttMsg').textContent = `Level ${level} 🚀 – schneller!`; const r = cv.getBoundingClientRect(); window.UI?.burst?.(r.left + r.width / 2, r.top + r.height / 2, 14); }
    else if (n === 4) $('ttMsg').textContent = 'Tetris! ✨';
    spawn(); info();
  }
  function end() {
    over = true; running = false; cur = cur && null;
    if (score > best) { best = score; try { localStorage.setItem(KEY, String(best)); } catch (_) {} }
    info(); draw(); window.UI?.shake?.(cv);
    overlay(`Game over – ${score} Punkte`, 'Nochmal 🧱');
  }

  function newGame() {
    board = Array.from({ length: H }, () => Array(W).fill(0));
    bag = []; next = null; score = 0; lines = 0; level = 1; over = false; flash = null; acc = 0;
    $('ttMsg').textContent = '';
    $('ttStart').hidden = true; $('ttGame').hidden = false;
    spawn(); info(); requestAnimationFrame(resize);
    running = false; overlay('Bereit? Tippe zum Drehen, ziehe zum Bewegen 🧱', 'Los ▶');
  }
  function play() { if (over) return newGame(); running = true; last = performance.now(); $('ttOverlay').hidden = true; requestAnimationFrame(frame); }
  function pause() { if (!running) return; running = false; overlay('Pause ⏸', 'Weiter ▶'); }
  function overlay(t, b) { $('ttOverlayText').textContent = t; $('ttResume').textContent = b; $('ttOverlay').hidden = false; }
  function frame(t) {
    if (!running) return;
    const dt = Math.min(200, t - last); last = t;
    if (flash) { flash.t += dt; if (flash.t > 280) clearRows(); }
    else { acc += dt; const sp = softHeld ? 45 : speed(); while (acc >= sp && running && !flash) { acc -= sp; if (softHeld) score += 1; drop1(); } }
    draw();
    if (running) requestAnimationFrame(frame);
  }

  // ---------------- Zeichnen ----------------
  function resize() {
    const w = Math.round(cv.getBoundingClientRect().width) || 240, h = w * 2;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); cell = w / W;
    const nw = Math.round(nx.getBoundingClientRect().width) || 80;
    nx.width = nw * dpr; nx.height = nw * dpr; nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(); drawNext();
  }
  function block(c, x, y, s, type, alpha) {
    const [hi, lo] = COL[type], p = s * 0.06, sz = s - p * 2;
    c.globalAlpha = alpha ?? 1;
    const gr = c.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, hi); gr.addColorStop(1, lo);
    c.fillStyle = gr; c.beginPath(); c.roundRect ? c.roundRect(x + p, y + p, sz, sz, s * 0.26) : c.rect(x + p, y + p, sz, sz); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect ? c.roundRect(x + s * 0.2, y + s * 0.16, sz * 0.5, s * 0.14, s * 0.07) : c.rect(x + s * 0.2, y + s * 0.16, sz * 0.5, s * 0.14); c.fill();
    c.globalAlpha = 1;
  }
  function draw() {
    if (!board) return;
    const w = cell * W, h = cell * H;
    ctx.clearRect(0, 0, w, h);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { ctx.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.20)'; ctx.fillRect(x * cell, y * cell, cell, cell); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (board[y][x]) {
      if (flash && flash.rows.includes(y)) { ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(flash.t / 28)})`; ctx.fillRect(x * cell, y * cell, cell, cell); }
      else block(ctx, x * cell, y * cell, cell, board[y][x]);
    }
    if (cur && !over) {
      let gy = cur.y; while (!collide(cur.cells, cur.x, gy + 1)) gy++;
      if (gy !== cur.y) for (const [cx, cy] of cur.cells) block(ctx, (cur.x + cx) * cell, (gy + cy) * cell, cell, cur.type, 0.22);
      for (const [cx, cy] of cur.cells) if (cur.y + cy >= 0) block(ctx, (cur.x + cx) * cell, (cur.y + cy) * cell, cell, cur.type);
    }
  }
  function drawNext() {
    const s = nx.width / (Math.min(3, window.devicePixelRatio || 1)); nctx.clearRect(0, 0, s, s);
    if (!next) return;
    const cs = SHAPES[next], xs = cs.map(c => c[0]), ys = cs.map(c => c[1]);
    const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1, u = s / 5;
    const ox = (s - bw * u) / 2 - Math.min(...xs) * u, oy = (s - bh * u) / 2 - Math.min(...ys) * u;
    for (const [cx, cy] of cs) block(nctx, ox + cx * u, oy + cy * u, u, next);
  }
  function info() {
    $('ttScore').textContent = '⭐ ' + (score || 0);
    $('ttLevel').textContent = 'Level ' + (level || 1);
    $('ttLines').textContent = '▤ ' + (lines || 0);
    $('ttBest').textContent = '🏆 ' + Math.max(best, score || 0);
    $('gcTetrisStatus').textContent = best ? `Rekord ${best}` : '';
  }

  // ---------------- Steuerung ----------------
  let down = false, sx = 0, sy = 0, t0 = 0, moved = false, lastY = 0, lastT = 0, vy = 0;
  const area = $('ttPlay');
  area.addEventListener('pointerdown', e => {
    if (e.target.closest('button,.tt-overlay')) return;
    down = true; moved = false; sx = e.clientX; sy = lastY = e.clientY; t0 = lastT = performance.now(); vy = 0;
  });
  area.addEventListener('pointermove', e => {
    if (!down || !ok()) return;
    const now = performance.now(), dx = e.clientX - sx, dy = e.clientY - lastY;
    if (now > lastT) vy = vy * 0.5 + (dy / (now - lastT)) * 0.5;
    lastY = e.clientY; lastT = now;
    if (Math.abs(dx) >= cell * 0.85) { const n = Math.trunc(dx / (cell * 0.85)); for (let i = 0; i < Math.abs(n); i++) move(Math.sign(n)); sx += n * cell * 0.85; moved = true; }
    const totalDy = e.clientY - (sy);
    if (totalDy >= cell * 1.1) { drop1(); score += 1; sy += cell * 1.1; moved = true; draw(); }
    if (totalDy < -cell * 2) sy = e.clientY;
  });
  const up = e => {
    if (!down) return; down = false;
    if (!ok()) return;
    if (e.type === 'pointerup') {
      if (vy > 1.1 && !moved || vy > 1.6) { hardDrop(); return; }
      if (!moved && performance.now() - t0 < 300) rotate();
    }
  };
  area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
  area.addEventListener('touchmove', e => { if (!over) e.preventDefault(); }, { passive: false });

  function hold(btn, fn, rep) {
    let id = null, tm = null;
    const stop = () => { clearTimeout(tm); clearInterval(id); id = tm = null; softHeld = false; };
    btn.addEventListener('pointerdown', e => { e.preventDefault(); fn(); if (rep) tm = setTimeout(() => { id = setInterval(fn, rep); }, 220); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
  }
  hold($('ttL'), () => move(-1), 70); hold($('ttR'), () => move(1), 70);
  hold($('ttD'), () => { if (ok()) { drop1(); score += 1; info(); } }, 55);
  $('ttRot').addEventListener('pointerdown', e => { e.preventDefault(); rotate(); });
  $('ttHard').addEventListener('pointerdown', e => { e.preventDefault(); hardDrop(); });

  document.addEventListener('keydown', e => {
    if (!isActive() || e.target.closest('input,textarea') || document.querySelector('.sheet-wrap:not([hidden])')) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a') { e.preventDefault(); move(-1); }
    else if (k === 'ArrowRight' || k === 'd') { e.preventDefault(); move(1); }
    else if (k === 'ArrowDown' || k === 's') { e.preventDefault(); if (ok()) { drop1(); score += 1; info(); } }
    else if (k === 'ArrowUp' || k === 'w' || k === 'x') { e.preventDefault(); rotate(); }
    else if (k === ' ') { e.preventDefault(); if (!board || over) newGame(); else if (running) hardDrop(); else play(); }
    else if (k === 'p' || k === 'Enter') { e.preventDefault(); if (!board || over) newGame(); else if (running) pause(); else play(); }
  });
  $('ttResume').addEventListener('click', () => { if (!board || over) newGame(); else play(); });
  $('ttStartBtn').addEventListener('click', newGame);
  $('ttNewBtn').addEventListener('click', () => { window.UI?.sheet('menu-tetris', false); newGame(); });
  $('ttPauseBtn').addEventListener('click', () => (running ? pause() : play()));

  window.addEventListener('resize', () => { if (board && isActive()) resize(); });
  document.addEventListener('wir:show', e => {
    if (e.detail !== 's-tetris' && running) pause();
    if (e.detail === 's-tetris' && board) { info(); requestAnimationFrame(resize); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(); });
  document.addEventListener('wir:started', info);
  info();
})();

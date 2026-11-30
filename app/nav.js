// Untere Navigation: Ball + wellenförmige Mulde per Feder-Berechnung (requestAnimationFrame).
// Nur der SVG-Pfad (d) und transform am Ball ändern sich – keine Layout-Animation. Bei „Bewegung reduzieren“
// und im Leistungsmodus (Schalter in den Einstellungen) gibt es keinen Sprung, nur einen schnellen einfachen Wechsel.
(() => {
  const bar = document.getElementById('tabbar'), path = document.getElementById('tabPath'), ball = document.getElementById('tabBall');
  if (!bar || !path || !ball) return;
  const btns = [...bar.querySelectorAll('.tab-btn')];
  btns.forEach(b => {
    const w = document.createElement('span'); w.className = 'tb-ic';
    const svg = b.querySelector('.tab-ico svg'); if (svg) w.append(svg.cloneNode(true));
    ball.append(w);
  });
  const ics = [...ball.querySelectorAll('.tb-ic')];

  const D = 54, DEPTH = 30, CORNER = 26, PAD = 8, STEP = 3;     // Ballgröße, Muldentiefe, Eckenradius, Rand, Abtastschritt
  const prefPerf = () => { try { return localStorage.getItem('wir-perf') === '1'; } catch (_) { return false; } };   // nur der ausdrückliche Schalter
  const simple = () => prefPerf() || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let W = 0, H = 0, idx = -2;
  // Zustand der Federn
  const S = { x: 0, vx: 0, y: 0, vy: 0, sq: 0, vsq: 0, dx: 0, dvx: 0, amp: 1, vamp: 0, a: 1 };
  let tx = 0, tAmp = 1, tA = 1, flying = false, raf = 0, last = 0;
  const cxOf = i => PAD + (W - 2 * PAD) * (i + .5) / btns.length;

  function measure() { W = bar.clientWidth; H = bar.clientHeight; }

  function draw() {
    const cx = clamp(S.dx, 0, W), amp = Math.max(0, S.amp);
    const w = 50 * (1 + Math.min(.22, Math.abs(S.dvx) / 4200));          // Mulde streckt sich bei Tempo
    const lean = clamp(S.dvx / 2600, -.3, .3);                           // und neigt sich in Fahrtrichtung
    const dep = DEPTH * amp * (1 - Math.min(.3, Math.abs(S.dvx) / 3500)); // flacher beim Rasen
    let d = 'M0 ' + H + ' L0 ' + CORNER;
    for (let x = 0; x <= W + .01; x += STEP) {
      let y = 0;
      if (x < CORNER) y = CORNER - Math.sqrt(Math.max(0, CORNER * CORNER - (CORNER - x) * (CORNER - x)));
      else if (x > W - CORNER) { const q = x - (W - CORNER); y = CORNER - Math.sqrt(Math.max(0, CORNER * CORNER - q * q)); }
      let u = (x - cx) / w;
      if (u > -1 && u < 1) {
        u += lean * (1 - u * u);
        if (u > -1 && u < 1) y = Math.max(y, dep * (.5 + .5 * Math.cos(Math.PI * u)));
      }
      d += ' L' + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    path.setAttribute('d', d + ' L' + W + ' ' + H + ' Z');
    const sy = 1 + S.sq, sx = 1 - S.sq * .7;
    ball.style.transform = 'translate3d(' + (S.x - D / 2).toFixed(1) + 'px,' + (-D / 2 - 2 + S.y).toFixed(1) + 'px,0) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    ball.style.opacity = clamp(S.a, 0, 1).toFixed(2);
  }

  // Feder: a'' = -k (x - t) - c v
  const spring = (p, v, t, k, z, dt) => { const c = 2 * Math.sqrt(k) * z; const a = -k * (p - t) - c * v; v += a * dt; return [p + v * dt, v]; };

  function stepSim(dt) {
    const dist = Math.abs(tx - S.x), wasFlying = flying;
    flying = dist > 4;
    const lift = flying ? clamp(10 + dist * .17, 0, 46) : 0;
    [S.x, S.vx] = spring(S.x, S.vx, tx, 430, .66, dt);
    const prevY = S.y;
    [S.y, S.vy] = spring(S.y, S.vy, -lift, 560, .5, dt);
    // Landen: Ball kommt von oben auf 0 zurück -> Stauchen und kurzes Nachfedern
    if (wasFlying && !flying && S.vy > 120) { S.sq = -clamp(S.vy / 1500, .08, .26); S.vsq = 0; }
    if (prevY < 0 && S.y >= 0 && S.vy > 200 && !flying) { S.sq = Math.min(S.sq, -clamp(S.vy / 1600, .06, .22)); }
    // Strecken in Flugrichtung, sonst ruhige Feder um 0
    const stretch = flying ? clamp(Math.abs(S.vy) / 2600, 0, .17) : 0;
    [S.sq, S.vsq] = spring(S.sq, S.vsq, stretch, 340, flying ? .8 : .32, dt);
    [S.dx, S.dvx] = spring(S.dx, S.dvx, tx, 190, .78, dt);                // Mulde folgt mit Verzögerung
    [S.amp, S.vamp] = spring(S.amp, S.vamp, tAmp, 220, .8, dt);
    S.a += (tA - S.a) * Math.min(1, dt * 14);
  }
  const settled = () => Math.abs(tx - S.x) < .15 && Math.abs(S.vx) < 4 && Math.abs(S.y) < .1 && Math.abs(S.vy) < 4 && Math.abs(S.sq) < .002 && Math.abs(S.vsq) < .05
    && Math.abs(tx - S.dx) < .15 && Math.abs(S.dvx) < 4 && Math.abs(tAmp - S.amp) < .004 && Math.abs(tA - S.a) < .01;

  function frame(t) {
    let dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    while (dt > 0) { const h = Math.min(dt, 1 / 120); stepSim(h); dt -= h; }
    if (settled()) { Object.assign(S, { x: tx, vx: 0, y: 0, vy: 0, sq: 0, vsq: 0, dx: tx, dvx: 0, amp: tAmp, vamp: 0, a: tA }); draw(); raf = 0; flying = false; return; }
    draw(); raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function activeIndex() { return btns.findIndex(b => b.classList.contains('on')); }
  function update(instant) {
    measure();
    if (!W) return;
    const i = activeIndex();
    const changed = i !== idx; idx = i;
    ics.forEach((e, k) => e.classList.toggle('on', k === i));
    if (i >= 0) { tx = cxOf(i); tAmp = 1; tA = 1; } else { tAmp = 0; tA = 0; }
    if (instant || simple()) {
      if (i >= 0) Object.assign(S, { x: tx, vx: 0, y: 0, vy: 0, sq: 0, vsq: 0, dx: tx, dvx: 0 });
      S.amp = tAmp; S.vamp = 0; S.a = tA; draw(); return;
    }
    if (changed || !raf) kick();
  }
  bar.classList.toggle('simple', simple());
  document.addEventListener('wir:show', () => { bar.classList.toggle('simple', simple()); update(false); });
  addEventListener('resize', () => { update(true); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (bar.clientWidth !== W) update(true); }).observe(bar);
  // Start: Position ohne Animation setzen, sobald Maße bekannt sind
  const init = () => { measure(); const i = activeIndex(); if (i >= 0) { tx = cxOf(i); S.x = S.dx = tx; } update(true); };
  init(); requestAnimationFrame(init); setTimeout(init, 400);
})();

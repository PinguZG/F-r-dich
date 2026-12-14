// Nachzeichnen: Kamera-Livebild + Vorlage mit einstellbarer Transparenz (nur lokal, nichts wird hochgeladen).
(() => {
  const $ = id => document.getElementById(id);
  const st = $('tcStage'); if (!st) return;
  const vid = $('tcVideo'), op = $('tcOp'), opv = $('tcOpV');
  let stream = null, facing = 'environment', wake = null, src = null, view = null; // src: Original-Canvas, view: angezeigtes Bild
  let mode = 'normal', mirror = false, locked = false;
  const T = { x: 0, y: 0, s: 1, r: 0 };
  const P = new Map();
  let img = null, zoom = 1, zcaps = null;

  const apply = () => {
    if (!img) return;
    img.style.transform = `translate(${T.x}px,${T.y}px) rotate(${T.r}rad) scale(${T.s * (mirror ? -1 : 1)},${T.s}) translate(-50%,-50%)`;
    img.style.opacity = op.value / 100;
    opv.textContent = op.value + ' %';
  };

  async function startCam() {
    stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 } }, audio: false });
      vid.srcObject = stream; await vid.play().catch(() => {});
      $('tcHint').hidden = !!img; $('tcHint').textContent = 'Bild wählen, dann mit einem Finger schieben, mit zwei zoomen & drehen.';
      const caps = stream.getVideoTracks()[0].getCapabilities?.() || {};
      $('tcTorch').hidden = !caps.torch;
      zcaps = caps.zoom && typeof caps.zoom.min === 'number' ? caps.zoom : null; buildZoom();
      try { wake = await navigator.wakeLock?.request('screen'); } catch (_) {}
    } catch (e) {
      $('tcHint').hidden = false;
      $('tcHint').textContent = 'Kamera nicht verfügbar. Bitte Zugriff erlauben (Einstellungen → Kamera).';
    }
  }
  // Zoom: echter Kamera-Zoom (inkl. 0,5 bei Weitwinkel), sonst digital ab 1x
  const ZS = [0.5, 1, 2, 3, 5];
  const fmt = z => String(z).replace('.', ',') + '×';
  function buildZoom() {
    const row = $('tcZoom'); row.innerHTML = '';
    const lo = zcaps ? zcaps.min : 1, hi = zcaps ? zcaps.max : 5;
    const list = ZS.filter(z => z >= lo - 0.01 && z <= hi + 0.01);
    if (!list.includes(zoom)) zoom = list.includes(1) ? 1 : list[0];
    list.forEach(z => { const b = document.createElement('button'); b.type = 'button'; b.textContent = fmt(z); b.dataset.z = z; b.addEventListener('click', () => setZoom(z)); row.appendChild(b); });
    setZoom(zoom);
  }
  async function setZoom(z) {
    zoom = z;
    document.querySelectorAll('#tcZoom button').forEach(b => b.classList.toggle('on', +b.dataset.z === z));
    const t = stream?.getVideoTracks()[0];
    if (zcaps && t) { try { await t.applyConstraints({ advanced: [{ zoom: z }] }); vid.style.transform = ''; return; } catch (_) {} }
    vid.style.transform = z > 1 ? `scale(${z})` : '';
  }
  function stop() {
    stream?.getTracks().forEach(t => t.stop()); stream = null; vid.srcObject = null;
    try { wake?.release(); } catch (_) {} wake = null; $('tcTorch').classList.remove('on');
  }

  // Bild laden, verkleinern, Modus anwenden
  function render() {
    if (!src) return;
    const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0);
    if (mode !== 'normal') {
      const d = g.getImageData(0, 0, w, h), a = d.data, gr = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) gr[i] = .299 * a[i * 4] + .587 * a[i * 4 + 1] + .114 * a[i * 4 + 2];
      if (mode === 'grau') {
        for (let i = 0; i < w * h; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = gr[i]; }
      } else { // Umriss (Sobel), rote Linien auf transparent
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x; let m = 0;
          if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
            const gx = -gr[i - w - 1] - 2 * gr[i - 1] - gr[i + w - 1] + gr[i - w + 1] + 2 * gr[i + 1] + gr[i + w + 1];
            const gy = -gr[i - w - 1] - 2 * gr[i - w] - gr[i - w + 1] + gr[i + w - 1] + 2 * gr[i + w] + gr[i + w + 1];
            m = Math.min(255, Math.hypot(gx, gy) * 1.4);
          }
          const o = i * 4; a[o] = 255; a[o + 1] = 40; a[o + 2] = 110; a[o + 3] = m > 40 ? Math.min(255, m * 1.6) : 0;
        }
      }
      g.putImageData(d, 0, 0);
    }
    if (!img) { img = document.createElement('img'); img.className = 'tc-img'; img.alt = ''; st.insertBefore(img, $('tcLock')); }
    img.src = c.toDataURL('image/png');
    img.style.width = w + 'px'; img.style.height = h + 'px'; // Originalgröße, Skalierung über T.s
    apply();
  }
  function fitInitial() {
    const r = st.getBoundingClientRect();
    T.x = r.width / 2; T.y = r.height / 2; T.r = 0; T.s = Math.min(r.width / src.width, r.height / src.height) * .9;
    img.style.left = '0'; img.style.top = '0';
  }
  $('tcFile').addEventListener('change', e => {
    const f = e.target.files?.[0]; if (!f) return;
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      src = c; img?.remove(); img = null; render(); fitInitial(); apply(); $('tcHint').hidden = true;
    };
    im.onerror = () => { $('tcHint').hidden = false; $('tcHint').textContent = 'Bild konnte nicht geladen werden.'; };
    im.src = u; e.target.value = '';
  });
  op.addEventListener('input', apply);

  // Gesten
  const rel = e => { const r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const pair = () => { const [a, b] = [...P.values()]; return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  st.addEventListener('pointerdown', e => { if (locked || !img) return; st.setPointerCapture(e.pointerId); P.set(e.pointerId, rel(e)); });
  st.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return;
    const old = P.size === 2 ? pair() : null, o = P.get(e.pointerId), n = rel(e);
    P.set(e.pointerId, n);
    if (P.size === 1) { T.x += n.x - o.x; T.y += n.y - o.y; }
    else if (P.size === 2) {
      const q = pair(), k = q.d / old.d, dr = q.a - old.a, cos = Math.cos(dr), sin = Math.sin(dr);
      const vx = old.mx - T.x, vy = old.my - T.y;
      T.x = q.mx - k * (vx * cos - vy * sin); T.y = q.my - k * (vx * sin + vy * cos);
      T.s *= k; T.r += dr * (mirror ? -1 : 1);
    }
    apply();
  });
  const up = e => P.delete(e.pointerId);
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('wheel', e => {
    if (locked || !img) return; e.preventDefault();
    const p = rel(e), k = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    T.x = p.x - k * (p.x - T.x); T.y = p.y - k * (p.y - T.y); T.s *= k; apply();
  }, { passive: false });

  // Knöpfe
  const setMode = m => { mode = m; document.querySelectorAll('#s-trace [data-tcm]').forEach(b => b.classList.toggle('on', b.dataset.tcm === m)); render(); };
  document.querySelectorAll('#s-trace [data-tcm]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.tcm)));
  $('tcLockBtn').addEventListener('click', e => {
    locked = !locked; e.currentTarget.classList.toggle('on', locked); e.currentTarget.textContent = locked ? '🔒 Gesperrt' : '🔓 Sperren';
    $('tcLock').hidden = !locked; P.clear();
  });
  $('tcMirror').addEventListener('click', e => { mirror = !mirror; e.currentTarget.classList.toggle('on', mirror); apply(); });
  $('tcReset').addEventListener('click', () => { if (src) { fitInitial(); apply(); } });
  $('tcFlip').addEventListener('click', () => { facing = facing === 'environment' ? 'user' : 'environment'; startCam(); });
  $('tcTorch').addEventListener('click', async e => {
    const t = stream?.getVideoTracks()[0], on = !e.currentTarget.classList.contains('on');
    try { await t.applyConstraints({ advanced: [{ torch: on }] }); e.currentTarget.classList.toggle('on', on); } catch (_) {}
  });

  // Menü: hoch-/runterwischen oder tippen
  const sh = $('tcSheet'), hd = $('tcHandle'); let y0 = null, moved = false;
  hd.addEventListener('pointerdown', e => { y0 = e.clientY; moved = false; hd.setPointerCapture(e.pointerId); });
  hd.addEventListener('pointermove', e => {
    if (y0 == null) return; const dy = e.clientY - y0;
    if (dy < -25) { sh.classList.add('open'); moved = true; y0 = e.clientY; }
    else if (dy > 25) { sh.classList.remove('open'); moved = true; y0 = e.clientY; }
  });
  hd.addEventListener('pointerup', () => { if (y0 != null && !moved) sh.classList.toggle('open'); y0 = null; });
  hd.addEventListener('pointercancel', () => { y0 = null; });

  document.addEventListener('wir:show', e => { if (e.detail === 's-trace') { sh.classList.remove('open'); startCam(); } else if (stream) stop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if ($('s-trace')?.classList.contains('active')) startCam(); });
})();

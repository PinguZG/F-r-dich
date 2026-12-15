// Ibu senden: Knopf in „Wir zwei“ (POST in Collection ibus, Server prüft Absender/Limit und schickt Push).
// Offene Ibu für mich (kissed_at leer, höchstens 24 h alt) -> kleine Katze läuft durch die App, hält eine Tablette; Finger drauf = Kuss, dann läuft sie weiter.
// Das Overlay ist pointer-events:none, nur die Tablette (Trefferfläche 72x72) nimmt Berührungen an – die App bleibt bedienbar.
(() => {
  const pb = window.WIR_PB;
  const $ = id => document.getElementById(id);
  const myId = () => (pb.authStore.record || pb.authStore.model)?.id;
  const RM = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pbTime = ms => new Date(ms).toISOString().replace('T', ' ');
  const nowIso = () => pbTime(Date.now());
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let started = false, running = false, checking = false, suppressed = '';

  // ---------------------------------------------------------------- Senden
  let sendBusy = false;
  async function send() {
    const btn = $('ibuSend'); if (!btn || sendBusy) return;
    sendBusy = true; btn.disabled = true;
    const lbl = btn.querySelector('.ibu-lbl'), old = lbl.textContent;
    try {
      await pb.collection('ibus').create({ from: myId() });
      lbl.textContent = 'Ibu ist unterwegs ✓'; btn.classList.add('sent');
    } catch (err) {
      const m = err?.response?.message || '';
      lbl.textContent = err?.status === 429 || /Nicht so schnell/.test(m) ? 'Eine Ibu pro 10 Min.' : 'Hat nicht geklappt';
    }
    await wait(2800);
    lbl.textContent = old; btn.classList.remove('sent'); btn.disabled = false; sendBusy = false;
  }
  document.addEventListener('click', e => { if (e.target.closest('#ibuSend')) send(); });

  // ---------------------------------------------------------------- Szene
  function mk(tag, cls, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  // 12 × 10 Bilder, je 256 px. Am Ende des Anbietens hält Bild 44 die Ibu bei (131,170).
  async function play(rec) {
    running = true;
    const rm = RM();
    const own = pb.authStore.record || pb.authStore.model;
    const partner = window.WIR_LOOK?.partner?.();
    const isIda = user => /(^|\s)ida(\s|$)/i.test(user?.name || '');
    const white = partner?.id === rec.from ? isIda(partner) : !isIda(own);
    const sheet = new Image();
    sheet.src = white ? '/assets/ibu/ida.webp' : '/assets/ibu/daniel.webp';
    const root = mk('div', 'ibu-root');
    const fig = mk('div', 'ibu-fig', root);
    const canvas = mk('canvas', 'ibu-sprite', fig);
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const bubble = mk('div', 'ibu-bubble', fig);
    bubble.textContent = 'Halte deinen Finger auf die Tablette';
    bubble.setAttribute('role', 'status');
    const hit = mk('button', 'ibu-hit', fig);
    hit.type = 'button';
    hit.setAttribute('aria-label', 'Ibu nehmen und Luftkuss bekommen');
    hit.disabled = true;
    const nav = document.querySelector('.tabbar');
    function place() {
      const r = nav?.getBoundingClientRect();
      const bottom = r && r.width > r.height && r.height > 0 ? innerHeight - r.top : 0;
      root.style.setProperty('--nav', Math.max(0, bottom) + 'px');
    }
    function draw(frame, offset = 0) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(sheet, frame % 12 * 256, Math.floor(frame / 12) * 256, 256, 256, 0, 0, 256, 256);
      fig.style.transform = 'translateX(' + offset + 'px)';
    }
    // Zeitbasiert, damit auch Displays mit 60 oder 120 Hz dieselben Schritte zeigen.
    function frames(count, show) {
      return new Promise(resolve => {
        const start = performance.now();
        let last = -1;
        function tick(now) {
          const n = Math.floor((now - start) * 30 / 1000);
          if (n >= count) { resolve(); return; }
          if (n !== last) { show(n); last = n; }
          requestAnimationFrame(tick);
        }
        tick(start);
      });
    }
    async function walk(out, empty = false) {
      if (rm) {
        draw(empty ? 96 : 44);
        await fig.animate({ opacity: out ? [1, 0] : [0, 1] }, { duration: 250 }).finished;
        return;
      }
      const scale = fig.offsetWidth / 256;
      const distance = innerWidth / 2 + 108 * scale;
      const count = Math.ceil(distance / (scale * (empty ? 4.12 : 3.925)));
      await frames(count, n => {
        const phase = out ? n : (n - count + 24 * Math.ceil(count / 24)) % 24;
        draw((empty ? 96 : 0) + phase % 24, distance * (n / count - (out ? 0 : 1)));
      });
    }
    try {
      await sheet.decode();
      if (document.hidden || myId() !== rec.to) return;
      document.body.appendChild(root);
      place();
      window.addEventListener('resize', place);
      document.addEventListener('wir:show', place);
      nav?.addEventListener('transitionend', place);
      if (!rec.shown_at) pb.collection('ibus').update(rec.id, { shown_at: nowIso() }).catch(console.error);
      await walk(false);
      if (!rm) await frames(20, n => draw(24 + n));
      draw(44);
      const accepted = await new Promise(resolve => {
        const timer = setTimeout(() => finish(false), 45000);
        function finish(taken) {
          if (hit.disabled) return;
          clearTimeout(timer);
          hit.disabled = true;
          fig.classList.remove('waiting');
          resolve(taken);
        }
        hit.disabled = false;
        fig.classList.add('waiting');
        hit.onpointerdown = event => { event.preventDefault(); finish(true); };
        hit.onclick = () => finish(true);
      });
      if (accepted) {
        pb.collection('ibus').update(rec.id, { kissed_at: nowIso() }).catch(err => console.error('ibu kiss', err));
        await frames(51, n => draw(45 + n));
      } else {
        suppressed = rec.id;
        if (!rm) await frames(20, n => draw(43 - n));
      }
      await walk(true, accepted);
    } finally {
      window.removeEventListener('resize', place);
      document.removeEventListener('wir:show', place);
      nav?.removeEventListener('transitionend', place);
      root.remove();
      running = false;
    }
  }


  // ---------------------------------------------------------------- Suchen
  async function check() {
    if (running || checking || !started || document.hidden || !pb.authStore.isValid) return;
    checking = true;
    try {
      const me = myId();
      const r = await pb.collection('ibus').getList(1, 1, { sort: '-created', filter: `to = "${me}" && kissed_at = "" && created > "${pbTime(Date.now() - 24 * 3600 * 1000)}"` });
      const rec = r.items[0];
      if (rec && rec.id !== suppressed && !running) play(rec).catch(err => console.error('ibu', err));
    } catch (err) { console.error('ibu check', err); }
    finally { checking = false; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!running) suppressed = ''; }      // beim nächsten Öffnen darf eine weggelaufene Ibu wiederkommen
    else check();
  });
  document.addEventListener('wir:started', () => {
    started = true;
    setTimeout(check, 900);
    pb.collection('ibus').subscribe('*', e => { if (e.action === 'create' && e.record.to === myId()) check(); }).catch(console.error);
  });
  window.WIR_IBU = { check };
})();

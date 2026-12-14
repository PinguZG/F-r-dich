// Ibu senden: Knopf in „Wir zwei“ (POST in Collection ibus, Server prüft Absender/Limit und schickt Push).
// Offene Ibu für mich (kissed_at leer, höchstens 24 h alt) -> kleine Katze läuft durch die App, hält eine Tablette; Finger drauf = Kuss, dann läuft sie weiter.
// Das Overlay ist pointer-events:none, nur die Tablette (Trefferfläche 72x72) nimmt Berührungen an – die App bleibt bedienbar.
(() => {
  const pb = window.WIR_PB;
  const $ = id => document.getElementById(id);
  const myId = () => (pb.authStore.record || pb.authStore.model)?.id;
  const S = 1.8, FW = 180, FH = 200, FEET_X = 75, FEET_Y = 170;
  const RM = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pbTime = ms => new Date(ms).toISOString().replace('T', ' ');
  const nowIso = () => pbTime(Date.now());
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const NS = 'http://www.w3.org/2000/svg';
  const sleepOr = (p, ms) => Promise.race([p, wait(ms)]);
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
  function img(src, parent, alt) { const i = mk('img', '', parent); i.src = src; i.alt = alt || ''; i.draggable = false; i.decoding = 'async'; return i; }
  function faceSvg() {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${FW} ${FH}`); s.setAttribute('class', 'ibu-face'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<ellipse cx="66.5" cy="74.3" rx="6" ry="7.5" fill="#493C3B"/><ellipse cx="107.7" cy="70.7" rx="6" ry="7.5" fill="#493C3B"/>' +
      '<ellipse cx="90" cy="83.3" rx="8.5" ry="11.5" fill="#4C3E3E"/>' +
      '<path d="M62 77 Q66.5 70 71 77" fill="none" stroke="#140A0A" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M103.2 73.4 Q107.7 66.4 112.2 73.4" fill="none" stroke="#140A0A" stroke-width="2.6" stroke-linecap="round"/>' +
      '<ellipse cx="90" cy="84" rx="4.5" ry="3.5" fill="#F08A8F" stroke="#140A0A" stroke-width="1.8"/>';
    return s;
  }

  async function play(rec) {
    running = true;
    const rm = RM();
    const root = mk('div', 'ibu-root'); root.setAttribute('aria-live', 'polite');
    const fig = mk('div', 'ibu-fig walking', root);
    const walk = mk('div', 'ibu-walk', fig), bump = mk('div', 'ibu-bump', walk), sq = mk('div', 'ibu-sq', bump);
    const tailHop = mk('div', 'ibu-part ibu-hop ibu-tail', sq); img('/assets/ibu/schwanz.webp', tailHop);
    const bodyHop = mk('div', 'ibu-part ibu-hop', sq); img('/assets/ibu/koerper.webp', bodyHop);
    const pill = mk('div', 'ibu-pill', bodyHop);
    const headPos = mk('div', 'ibu-headpos', sq), head = mk('div', 'ibu-head', headPos);
    img('/assets/ibu/kopf.webp', head); head.appendChild(faceSvg());
    const hit = mk('button', 'ibu-hit', bodyHop); hit.type = 'button'; hit.setAttribute('aria-label', 'Tablette berühren');
    const ringw = mk('div', 'ibu-ringw', bodyHop); mk('div', 'ibu-ring', ringw);
    const bubble = mk('div', 'ibu-bubble', fig); bubble.textContent = 'Halte deinen Finger auf die Tablette';
    for (const x of [pill, ringw, bubble]) x.style.opacity = '0';
    const probe = mk('div', '', root); probe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden';
    document.body.appendChild(root);

    // Position: Fuß-Ankerpunkt mittig über der Navigation
    const place = () => {
      const vw = window.innerWidth, vh = window.innerHeight, u = S;
      const nav = document.querySelector('.tabbar'), r = nav?.getBoundingClientRect();
      const safe = probe.offsetHeight;
      // Handy: Leiste unten (breit) -> Füße 12 px darüber; sonst (seitliche Leiste/Tablet) 12 px + Sicherheitsrand vom unteren Rand
      const navOk = r && r.width > 200 && r.height > 0 && r.top < vh - 20;
      const feetBottom = navOk ? vh - r.top + 12 : 24 + safe;
      fig.style.left = (vw / 2 - FEET_X * u) + 'px';
      fig.style.top = (vh - feetBottom - FEET_Y * u) + 'px';
    };
    place();
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    const figLeft = () => parseFloat(fig.style.left);

    let kissed = false, touched = false, done;
    const finished = new Promise(r => { done = r; });
    const anim = (el, kf, opt) => { const a = el.animate(kf, { fill: 'forwards', ...opt }); return a.finished.catch(() => {}); };

    // Beim Start gesehen merken (Server behält den ersten Wert)
    if (!rec.shown_at) pb.collection('ibus').update(rec.id, { shown_at: nowIso() }).catch(() => {});

    // 1. Reinlaufen
    if (rm) { fig.classList.remove('walking'); fig.style.opacity = '0'; await anim(fig, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }
    else await anim(fig, [{ transform: `translateX(${-(figLeft() + FW * S + 30)}px)` }, { transform: 'translateX(0)' }], { duration: 2100, easing: 'cubic-bezier(.2,.7,.3,1)' });
    fig.classList.remove('walking'); fig.classList.add('idle');
    // 2. Ankommen
    if (!rm) await anim(bump, [{ transform: 'scale(1)' }, { transform: 'scale(1.07,.93)', offset: .4 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    // 3. Warten auf den Finger
    for (const x of [pill, ringw, bubble]) anim(x, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    const hearts = [];
    const kiss = async () => {
      if (kissed) return; kissed = true;
      hit.style.pointerEvents = 'none';
      pb.collection('ibus').update(rec.id, { kissed_at: nowIso() }).catch(err => console.error('ibu kiss', err));
      for (const x of [pill, ringw, bubble]) anim(x, [{ opacity: 1 }, { opacity: 0 }], { duration: 100 });
      fig.classList.add('kiss');
      const headTo = 33 * S;
      if (rm) headPos.style.transform = `translateY(${headTo}px)`;
      else {
        anim(headPos, [{ transform: 'translateY(0)' }, { transform: `translateY(${headTo}px)` }], { duration: 500, easing: 'ease-out' });
        anim(bump, [{ transform: 'scale(1)' }, { transform: 'scale(1.08,.92)' }], { duration: 500, easing: 'ease-out' });
      }
      await wait(rm ? 100 : 400);
      // Ring + drei Herzen an der Fingerstelle (Tablette)
      const kr = mk('div', 'ibu-kring', bodyHop);
      if (!rm) anim(kr, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: .9, offset: .3 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 700, easing: 'ease-out' }).then(() => kr.remove());
      else kr.remove();
      [-18, 0, 18].forEach((dx, i) => {
        const h = mk('div', 'ibu-heart', sq); h.textContent = '♥'; hearts.push(h);
        const rise = -80 * S, x = dx * S;
        if (rm) anim(h, [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 1300, delay: i * 150 }).then(() => h.remove());
        else anim(h, [{ transform: `translate(${x}px,0) scale(.6)`, opacity: 0 }, { transform: `translate(${x * 1.4}px,${rise * .45}px) scale(1)`, opacity: 1, offset: .35 }, { transform: `translate(${x * 2}px,${rise}px) scale(1.1)`, opacity: 0 }],
          { duration: 1300, delay: i * 150, easing: 'ease-out' }).then(() => h.remove());
      });
      await wait(rm ? 1300 : 1300);
      // Kopf wieder hoch, Gesicht normal
      fig.classList.remove('kiss');
      if (rm) headPos.style.transform = '';
      else { anim(headPos, [{ transform: `translateY(${headTo}px)` }, { transform: 'translateY(0)' }], { duration: 400, easing: 'ease-in-out' }); anim(bump, [{ transform: 'scale(1.08,.92)' }, { transform: 'scale(1)' }], { duration: 400 }); await wait(400); }
      done();
    };
    // Kuss gleich bei pointerdown (auch wenn danach losgelassen wird)
    hit.addEventListener('pointerdown', e => { e.preventDefault(); touched = true; kiss(); });
    hit.addEventListener('contextmenu', e => e.preventDefault());
    // nach 45 s ohne Berührung allein weiterlaufen (Ibu bleibt offen)
    const timer = setTimeout(() => { if (!touched) done(); }, 45000);
    await finished; clearTimeout(timer);
    hit.style.pointerEvents = 'none';
    if (!kissed) { suppressed = rec.id; for (const x of [pill, ringw, bubble]) anim(x, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 }); }
    // 5. Rausrennen
    fig.classList.remove('idle'); fig.classList.add('walking');
    if (rm) { fig.classList.remove('walking'); await anim(fig, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); }
    else await anim(fig, [{ transform: 'translateX(0)' }, { transform: `translateX(${window.innerWidth - figLeft() + 30}px)` }], { duration: 1800, easing: 'ease-in' });
    window.removeEventListener('resize', onResize);
    root.remove(); running = false;
  }

  // ---------------------------------------------------------------- Suchen
  async function check() {
    if (running || checking || !started || document.hidden || !pb.authStore.isValid) return;
    checking = true;
    try {
      const me = myId();
      const r = await pb.collection('ibus').getList(1, 1, { sort: '-created', filter: `to = "${me}" && kissed_at = "" && created > "${pbTime(Date.now() - 24 * 3600 * 1000)}"` });
      const rec = r.items[0];
      if (rec && rec.id !== suppressed && !running) play(rec).catch(err => { console.error('ibu', err); running = false; document.querySelector('.ibu-root')?.remove(); });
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

// Winter-Update: kleine Deko-Bilder auf den Hauptseiten + Schalter (localStorage 'wir-winter', Standard = an).
(() => {
  const on = () => { try { return localStorage.getItem('wir-winter') === '1'; } catch (_) { return false; } };
  const apply = () => document.body.classList.toggle('winter', on());
  // screen -> [Bild, Drehung]
  const DECO = { 's-home': ['schneemann', '6deg'], 's-memories': ['baum', '-4deg'], 's-games': ['rentier', '5deg'], 's-wir': ['pinguin', '-5deg'] };
  // Lichterkette + fallender Schnee (einmal aufbauen, per CSS ein-/ausgeblendet)
  const NS = 'http://www.w3.org/2000/svg';
  function fx() {
    if (document.getElementById('wdFx')) return;
    const box = document.createElement('div'); box.id = 'wdFx'; box.setAttribute('aria-hidden', 'true');
    // Lichterkette wie im Adventskalender (gleiche Kurven und Sterne), mehrere Stränge quer über den Hintergrund
    const ch = document.createElement('div'); ch.id = 'wdChain'; ch.setAttribute('aria-hidden', 'true'); box.append(ch);
    const PATHS = ['M-10 110 C50 150 90 40 150 55 S250 120 300 60 S370 30 390 45', 'M-10 50 C60 20 110 120 170 100 S270 30 330 70 S380 110 390 90', 'M-10 90 C40 40 100 40 140 90 S230 140 270 80 S350 20 390 70', 'M-10 70 C50 120 110 120 160 70 S260 20 310 80 S370 130 390 100'];
    const F = [.06, .15, .25, .35, .45, .56, .66, .76, .87, .96];
    function chains() {
      ch.replaceChildren();
      const W = window.innerWidth, H = Math.round(window.innerHeight * .15);
      [0.0, .27, .54, .8].forEach((top, r) => {
        const row = document.createElement('div'); row.className = 'wd-row'; row.style.cssText = `top:${(top * 100).toFixed(0)}%;height:${H}px`;
        const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'wd-wire'); svg.setAttribute('viewBox', '0 0 380 150'); svg.setAttribute('preserveAspectRatio', 'none');
        const p = document.createElementNS(NS, 'path'); p.setAttribute('d', PATHS[r]); p.setAttribute('vector-effect', 'non-scaling-stroke'); svg.append(p); row.append(svg);
        const L = p.getTotalLength();
        F.forEach((f, i) => {
          const q = p.getPointAtLength(L * f), s = document.createElementNS(NS, 'svg');
          s.setAttribute('class', 'wd-st'); s.setAttribute('viewBox', '0 0 40 40');
          s.style.left = Math.min(W - 10, Math.max(10, q.x * W / 380)) + 'px'; s.style.top = (q.y * H / 150 + 9) + 'px';
          s.style.animationDuration = (3.5 + Math.random() * 3).toFixed(1) + 's'; s.style.animationDelay = '-' + (Math.random() * 6).toFixed(1) + 's';
          s.innerHTML = '<use href="#av-st"/>'; row.append(s);
        });
        ch.append(row);
      });
    }
    chains();
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(chains, 250); });
    for (let i = 0; i < 24; i++) {
      const f = document.createElement('i'), img = i % 3 === 0, sz = img ? 12 + Math.random() * 10 : 3 + Math.random() * 3.5;
      f.className = 'wd-f ' + (img ? 'img' : 'dot');
      f.style.cssText = `left:${(Math.random() * 98).toFixed(1)}%;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;opacity:${(.5 + Math.random() * .45).toFixed(2)};animation-duration:${(11 + Math.random() * 12).toFixed(1)}s;animation-delay:-${(Math.random() * 22).toFixed(1)}s`;
      box.append(f);
    }
    document.body.prepend(box);
  }

  // Schnee auf Karten und Blöcken in der ganzen App (auch Unterbereiche): Klasse wd-sn, Haube per ::before
  const SNOW = '.card,.glass,.g-card,.pp-btn,.opt,.ping-btn,.st-tile,.st-wide,.ttt-board,.game-status,.coin-ledger,.pk-row,.sd-frame,.en-hero,.kk,.kl-row,.po-day,.pq-row,.ln-html .box,.ln-html .ex,.ln-html .warn,.gs-char,.gs-con,.gd-card,.mem-btn,.pack-btn';
  const SKIP = '.topbar,.tabbar,.sheet-backdrop,.sheet-wrap,.glass-heart,.back-btn,.swatch,.wd-sn,.wd-no,[hidden]';
  let pend = new Set(), tmr = 0;
  // Eigener Schnee: weiche Wülste (Halbkreis-Buckel) mit wenigen Tropfen, Farbverlauf und Schatten auf dem Objekt.
  // Dicke t(s) entlang der Kante: Grundschicht + größter Buckel an der Stelle (unit = Umrechnung px -> Zeicheneinheiten)
  function thicknessFn(L, k, u, tp, m0) {
    tp = tp || 10; m0 = m0 || 14;
    const bumps = [];
    for (let c = Math.random() * 10; c < L; c += (11 + Math.random() * 12)) bumps.push({ c, w: 7 + Math.random() * 6, a: (2.2 + Math.random() * 3.6) * k });
    for (let i = 0, n = Math.max(1, Math.round(L / 110 / u)); i < n; i++) bumps.push({ c: m0 + Math.random() * Math.max(1, L - 2 * m0), w: 3 + Math.random() * 1.8, a: 8 + Math.random() * 6 });
    return s => {
      let m = 0;
      for (const b of bumps) { const q = (s - b.c) / b.w; if (q > -1 && q < 1) m = Math.max(m, b.a * Math.sqrt(1 - q * q)); }
      const e = Math.min(s, L - s) / tp, taper = e < 1 ? Math.max(.25, e) : 1;     // an den Enden auslaufen
      return (4 * k + m) * taper * u;
    };
  }
  function capSvgParts(top, nrm, t, u) {
    const out = [], inn = [];
    top.forEach((p, i) => { out.push([p[0] - nrm[i][0] * 1.4 * u, p[1] - nrm[i][1] * 1.4 * u]); const d = t(i * STEP_S); inn.push([p[0] + nrm[i][0] * d, p[1] + nrm[i][1] * d]); });
    const P = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('');
    const rev = a => a.slice().reverse();
    const body = P(out) + P(rev(inn)).replace(/^M/, 'L') + 'Z';
    const sh = P(out.map((p, i) => [p[0], p[1] + 1.3 * u])) + P(rev(inn).map(p => [p[0], p[1] + 1.8 * u])).replace(/^M/, 'L') + 'Z';
    return { body, sh, edge: P(inn), hi: P(out) };
  }
  const STEP_S = 2;
  const GRAD = id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3f7fe"/><stop offset="1" stop-color="#d9e5f5"/></linearGradient>`;
  function snowSvg(w, r, span, k) {
    span = span || [0, 1]; k = k || 1;
    const O = 4, arc = x => x >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - x) * (r - x)));
    const x0 = Math.max(2, span[0] ? w * span[0] : r * .3), x1 = span[1] < 1 ? w * span[1] : w - Math.max(2, r * .3);
    const top = [], nrm = [];
    for (let x = x0; x <= x1; x += STEP_S) { top.push([x, (x < r ? arc(x) : (w - x < r ? arc(w - x) : 0)) + O]); nrm.push([0, 1]); }
    const t = thicknessFn((top.length - 1) * STEP_S, k, 1), parts = capSvgParts(top, nrm, t, 1);
    const H = Math.ceil(O + 38);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}"><defs>${GRAD('g')}</defs>`
      + `<path d="${parts.sh}" fill="rgba(45,65,110,.17)"/><path d="${parts.body}" fill="url(#g)"/>`
      + `<path d="${parts.edge}" fill="none" stroke="rgba(150,175,215,.55)" stroke-width=".9" stroke-linejoin="round"/>`
      + `<path d="${parts.hi}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    return { url: 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")', h: H };
  }
  // Herz: Schnee folgt der echten Herzkontur (Koordinaten wie im Herz-SVG, viewBox 100x92) und füllt die Mulde in der Mitte
  const HEART_TOP = 'M5.5 36 C4 15 15 4 29 4 C38 4 46 9 50 17 C54 9 62 4 71 4 C85 4 96 15 94.5 36';
  function markHeart(el) {
    const svg = el.querySelector(':scope > svg');
    if (!svg || svg.querySelector('.wd-hs') || !svg.getBoundingClientRect().width) return;
    const u = 100 / svg.getBoundingClientRect().width;      // 1 px in Herz-Einheiten
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', HEART_TOP); svg.append(p);
    const L = p.getTotalLength(), n = Math.floor(L / (STEP_S * u)), top = [], nrm = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n * L, a = p.getPointAtLength(s), b = p.getPointAtLength(Math.min(L, s + .6)), c = p.getPointAtLength(Math.max(0, s - .6));
      const tx = b.x - c.x, ty = b.y - c.y, m = Math.hypot(tx, ty) || 1;
      top.push([a.x, a.y]); nrm.push([-ty / m, tx / m]);     // nach innen (Herz-Inneres)
    }
    p.remove();
    const t0 = thicknessFn(n * STEP_S, .8, u, 34, 50);
    // Mulde in der Mitte (50,17): dort sammelt sich mehr Schnee
    const dip = i => { const q = (top[i][0] - 50) / 9; return Math.abs(q) < 1 ? 4.2 * (1 - q * q) : 0; };
    const parts = capSvgParts(top, nrm, s => t0(s) + dip(Math.round(s / STEP_S)), u);
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'wd-hs'); g.setAttribute('pointer-events', 'none');
    g.innerHTML = `<defs>${GRAD('gh')}</defs><path d="${parts.sh}" fill="rgba(45,65,110,.17)"/><path d="${parts.body}" fill="url(#gh)"/>`
      + `<path d="${parts.edge}" fill="none" stroke="rgba(150,175,215,.55)" stroke-width=".5" stroke-linejoin="round"/><path d="${parts.hi}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>`;
    svg.append(g);
  }
  // Muster wechseln sich ab; ein Teil der Objekte bleibt ohne Schnee
  const PATS = [[null, 30], [[0, 1], 14], [[0, .58], 16], [[.42, 1], 16], [[.22, .7], 12], [[0, .3], 6], [[.7, 1], 6]];
  const pick = () => { let t = Math.random() * 100; for (const [p, wgt] of PATS) { if ((t -= wgt) < 0) return p; } return null; };
  function mark(el) {
    if (!el.matches || !el.matches(SNOW) || el.matches(SKIP) || el.closest('.topbar,.tabbar')) return;
    const w = el.offsetWidth, h = el.offsetHeight, small = el.matches('.pp-btn');
    if (w < (small ? 56 : 130) || h < (small ? 56 : 46)) return;
    if (!el.matches('.g-card') && getComputedStyle(el, '::before').content !== 'none') return;
    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.classList.add('wd-rel');
    const pat = pick();
    if (!pat) { el.classList.add('wd-no'); return; }
    const r = Math.max(8, Math.min(parseFloat(cs.borderTopLeftRadius) || 14, 34, w / 2.2, h / 2.2));
    const s = snowSvg(w, r, pat, .8);
    el.style.setProperty('--snow', s.url); el.style.setProperty('--snowh', s.h + 'px');
    el.classList.add('wd-sn');
  }
  function scan(root) {
    if (!document.body.classList.contains('winter')) return;
    const list = root === document ? document.querySelectorAll(SNOW) : [root, ...root.querySelectorAll(SNOW)];
    list.forEach(mark);
    document.querySelectorAll('.glass-heart.big').forEach(markHeart);
  }
  function later(n) { pend.add(n); if (tmr) return; tmr = setTimeout(() => { tmr = 0; const p = pend; pend = new Set(); p.forEach(n => n.isConnected && scan(n)); }, 250); }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && later(n)))).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('wir:show', () => later(document));
  document.addEventListener('click', () => later(document), true);   // z. B. Spielbrett erscheint erst nach dem Start
  const init = () => {
    fx();
    for (const id in DECO) {
      const s = document.getElementById(id);
      if (!s || s.querySelector(':scope>.wd')) continue;
      const d = document.createElement('i'); d.className = 'wd'; d.setAttribute('aria-hidden', 'true');
      d.style.setProperty('--img', `url(/winter/${DECO[id][0]}.webp)`); d.style.setProperty('--rot', DECO[id][1]);
      s.prepend(d);
    }
    apply(); later(document);
    const sw = document.getElementById('winterSwitch');
    if (sw) { sw.checked = on(); sw.addEventListener('change', () => { try { localStorage.setItem('wir-winter', sw.checked ? '1' : '0'); } catch (_) {} apply(); later(document); }); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

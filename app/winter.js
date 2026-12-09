// Winter-Update: kleine Deko-Bilder auf den Hauptseiten + Schalter (localStorage 'wir-winter', Standard = an).
(() => {
  const on = () => { try { return localStorage.getItem('wir-winter') !== '0'; } catch (_) { return true; } };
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
  // Eigener Schnee: Haube folgt Breite und Rundung des Objekts, unten unregelmäßig mit Wülsten und Tropfen, mit Schatten auf dem Objekt
  function snowSvg(w, r, span, k) {
    span = span || [0, 1]; k = k || 1;
    const rnd = (a, b) => a + Math.random() * (b - a), O = 4;                // O = Abstand der Objektoberkante im Bild
    const arc = x => x >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - x) * (r - x)));
    const x0 = Math.max(2, span[0] ? w * span[0] : r * .3), x1 = span[1] < 1 ? w * span[1] : w - Math.max(2, r * .3), ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)], fr = [rnd(.05, .09), rnd(.12, .2), rnd(.28, .4)];
    const drips = Array.from({ length: Math.max(1, Math.round(w / 90)) }, () => ({ x: rnd(x0 + 14, x1 - 14), l: rnd(6, 12), wd: rnd(4, 6.5) }));
    const thick = x => {
      let t = k * (8.5) + 2.4 * Math.sin(x * fr[0] + ph[0]) + k * 3.2 * Math.abs(Math.sin(x * fr[1] * .8 + ph[1])) + 1 * Math.sin(x * fr[2] + ph[2]);
      const e = Math.min(x - x0, x1 - x) / 14; if (e < 1) t *= Math.max(.35, e);   // zu den Enden hin dünner
      for (const d of drips) { const k = Math.abs(x - d.x) / d.wd; if (k < 1) t += d.l * Math.sqrt(1 - k * k) * (1 - k * .25); }
      return t;
    };
    const top = [], bot = [];
    for (let x = x0; x <= x1; x += 2) { const y = arc(Math.min(x, w - x < r ? w - x : x)); const yy = (x < r ? arc(x) : (w - x < r ? arc(w - x) : 0)) + O; top.push([x, yy - 3.2]); bot.push([x, yy + thick(x)]); }
    const P = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const body = P(top) + P(bot.slice().reverse()).replace(/^M/, 'L') + 'Z';
    const sh = P(top.map(p => [p[0], p[1] + 3])) + P(bot.map(p => [p[0], p[1] + 3.2]).reverse()).replace(/^M/, 'L') + 'Z';
    const H = Math.ceil(Math.max(...bot.map(p => p[1])) + 6);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4f8ff"/><stop offset="1" stop-color="#dbe7f6"/></linearGradient></defs>`
      + `<path d="${sh}" fill="rgba(40,60,100,.2)"/><path d="${body}" fill="url(#g)" stroke="#d4e1f2" stroke-width=".6" stroke-linejoin="round"/>`
      + `<path d="${P(top)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/></svg>`;
    return { url: 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")', h: H };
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
  function markHeart(el) {
    if (el.classList.contains('wd-heart') || !el.offsetWidth) return;
    const w = Math.round(el.offsetWidth * .5), a = snowSvg(w, 10), b = snowSvg(w, 10);
    el.style.setProperty('--snowL', a.url); el.style.setProperty('--snowLh', a.h + 'px'); el.style.setProperty('--snowR', b.url); el.style.setProperty('--snowRh', b.h + 'px');
    el.style.setProperty('--snowW', w + 'px'); el.classList.add('wd-heart');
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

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
    // Zwei ruhige, durchhängende Kabel mit direkt angesetzten Fassungen.
    const ch = document.createElement('div'); ch.id = 'wdChain'; box.append(ch);
    function chains() {
      ch.replaceChildren();
      const W = Math.max(320, innerWidth);
      [0, 1].forEach(r => {
        const svg = document.createElementNS(NS,'svg');
        svg.setAttribute('class','wd-garland');
        svg.setAttribute('viewBox', '0 0 '+W+' 100');
        svg.style.top = r ? '57%' : '0';
        const y = t => 12 + 54 * Math.sin(Math.PI*t);
        const wire = Array.from({length:65},(_,i)=>(i?'L':'M')+(W*i/64).toFixed(2)+' '+y(i/64).toFixed(2)).join(' ');
        let html = '<path class="wd-cable" d="'+wire+'"/>';
        const count = Math.max(7,Math.round(W/38));
        for(let i=0;i<count;i++){
          const t=(i+.5)/count, angle=-Math.atan(54*Math.PI*Math.cos(Math.PI*t)/W)*180/Math.PI;
          html += '<g transform="translate('+(W*t).toFixed(2)+' '+y(t).toFixed(2)+') rotate('+angle.toFixed(2)+')"><ellipse class="wd-halo" cx="0" cy="12" rx="13" ry="15"/><rect class="wd-socket" x="-2.5" y="0" width="5" height="5" rx="1"/><path class="wd-bulb" d="M-2.5 5 Q-6 10 -3 15 Q0 19 3 15 Q6 10 2.5 5Z"/><path class="wd-glint" d="M-2 8 Q-3 10 -2 12"/></g>';
        }
        svg.innerHTML=html;ch.append(svg);
      });
    }
    chains();
    let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(chains,250)});
    for(let i=0;i<20;i++){
      const f=document.createElement('i'), sz=1.5+Math.random()*3;
      f.className='wd-f dot';
      f.style.cssText=`left:${Math.random()*100}%;width:${sz}px;height:${sz}px;opacity:${.25+Math.random()*.55};animation-duration:${16+Math.random()*18}s;animation-delay:-${Math.random()*34}s`;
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
  function thicknessFn(L,k,u) {
    return s => {
      const t=Math.max(0,Math.min(1,s/Math.max(1,L)));
      const taper=Math.min(1,t*9,(1-t)*9);
      return (3.2+1.3*Math.sin(s*.11)+.7*Math.cos(s*.23))*k*u*Math.max(0,taper);
    };
  }
  function capSvgParts(top,nrm,t,u) {
    const out=[],inn=[];
    top.forEach((p,i)=>{
      const d=t(i*STEP_S), n=nrm[i];
      out.push([p[0]-n[0]*d*.85,p[1]-n[1]*d*.85]);
      inn.push([p[0]+n[0]*d*.55,p[1]+n[1]*d*.55]);
    });
    const P=pts=>pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(2)+' '+p[1].toFixed(2)).join('');
    const body=P(out)+P(inn.slice().reverse()).replace(/^M/,'L')+'Z';
    const sh=P(out.map(p=>[p[0],p[1]+u]))+P(inn.slice().reverse().map(p=>[p[0],p[1]+1.5*u])).replace(/^M/,'L')+'Z';
    return {body,sh,edge:P(inn),hi:P(out)};
  }
  const STEP_S = 2;
  const GRAD = id => `<linearGradient id="${id}" x1="0" y1="0" x2="0%" y2="100%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3f7fe"/><stop offset="1" stop-color="#d9e5f5"/></linearGradient>`;
  function snowSvg(w, r, span, k) {
    span = span || [0, 1]; k = k || 1;
    const O = 8, arc = x => x >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - x) * (r - x)));
    const x0 = Math.max(2, span[0] ? w * span[0] : r * .3), x1 = span[1] < 1 ? w * span[1] : w - Math.max(2, r * .3);
    const top = [], nrm = [];
    for (let x = x0; x <= x1; x += STEP_S) { top.push([x, (x < r ? arc(x) : (w - x < r ? arc(w - x) : 0)) + O]); nrm.push([0, 1]); }
    const t = thicknessFn((top.length - 1) * STEP_S, k, 1), parts = capSvgParts(top, nrm, t, 1);
    const H = Math.ceil(O + 24);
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
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'wd-hs'); g.setAttribute('pointer-events', 'none');
    // Zwei getrennte Auflagen auf den nach oben gerichteten Herzrundungen.
    const patches = [[12,38],[62,86]];
    const shapes = patches.map(([lo,hi],j)=>{
      const pts=[], normals=[];
      top.forEach((p,i)=>{if(p[0]>=lo && p[0]<=hi && nrm[i][1]>.55){pts.push(p);normals.push(nrm[i]);}});
      if(pts.length<2)return '';
      const L=(pts.length-1)*STEP_S;
      const parts=capSvgParts(pts,normals,s=>Math.sin(Math.PI*Math.min(1,s/L))*(j?2.8:3.7)*u,u);
      return `<path d="${parts.sh}" fill="rgba(45,65,110,.13)"/><path d="${parts.body}" fill="url(#gh)"/>`;
    }).join('');
    g.innerHTML = `<defs>${GRAD('gh')}</defs>${shapes}`;
    svg.append(g);
  }
  // Muster wechseln sich ab; ein Teil der Objekte bleibt ohne Schnee
  const PATS = [[null, 40], [[0, 1], 25], [[0, .58], 15], [[.42, 1], 15], [[.22, .7], 5]];
  const pick = () => { let t = Math.random() * 100; for (const [p, wgt] of PATS) { if ((t -= wgt) < 0) return p; } return null; };
  function mark(el) {
    if (!el.matches || !el.matches(SNOW) || el.matches(SKIP) || el.closest('.topbar,.tabbar')) return;
    const w = el.offsetWidth, h = el.offsetHeight, small = el.matches('.pp-btn');
    if (w < (small ? 56 : 130) || h < (small ? 56 : 46)) return;
    if (getComputedStyle(el, '::before').content !== 'none') return;
    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.classList.add('wd-rel');
    const pat = el.matches('.ping-btn') ? [0,.28] : pick();
    if (!pat) { el.classList.add('wd-no'); return; }
    const r = Math.max(8, Math.min(parseFloat(cs.borderTopLeftRadius) || 14, 34, w / 2.2, h / 2.2));
    const s = snowSvg(w, r, pat, el.matches('.ping-btn') ? .65 : .8);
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

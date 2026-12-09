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
    const W = Math.max(320, Math.min(window.innerWidth, 700)), N = 6, seg = W / N;
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'wd-chain'); svg.setAttribute('viewBox', `0 0 ${W} 40`); svg.setAttribute('preserveAspectRatio', 'none');
    let d = 'M0 4'; for (let i = 0; i < N; i++) d += ` Q${(i + .5) * seg} ${i % 2 ? 30 : 36} ${(i + 1) * seg} 4`;
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p);
    const cols = ['#ffd24d', '#ff6f91', '#7ec8ff', '#9be37b', '#ffb36b'];
    for (let i = 0; i < N * 3; i++) {
      const t = (i + .5) / (N * 3), seg_i = Math.floor(t * N), u = t * N - seg_i, dip = seg_i % 2 ? 26 : 32;
      const x = t * W, y = 4 + 2 * u * (1 - u) * (dip - 4) + 7, col = cols[i % cols.length];
      const g = document.createElementNS(NS, 'circle'); g.setAttribute('cx', x); g.setAttribute('cy', y); g.setAttribute('r', 11); g.setAttribute('fill', col); g.setAttribute('class', 'wd-g');
      const b = document.createElementNS(NS, 'circle'); b.setAttribute('cx', x); b.setAttribute('cy', y); b.setAttribute('r', 4.2); b.setAttribute('fill', col); b.setAttribute('class', 'wd-b');
      g.style.animationDelay = b.style.animationDelay = (-(i * 0.7) % 3.2).toFixed(2) + 's';
      svg.append(g, b);
    }
    const ch = document.createElement('div'); ch.id = 'wdChain'; ch.setAttribute('aria-hidden', 'true'); ch.append(svg); document.body.prepend(ch);
    for (let i = 0; i < 24; i++) {
      const f = document.createElement('i'), img = i % 3 === 0, sz = img ? 12 + Math.random() * 10 : 3 + Math.random() * 3.5;
      f.className = 'wd-f ' + (img ? 'img' : 'dot');
      f.style.cssText = `left:${(Math.random() * 98).toFixed(1)}%;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;opacity:${(.5 + Math.random() * .45).toFixed(2)};animation-duration:${(11 + Math.random() * 12).toFixed(1)}s;animation-delay:-${(Math.random() * 22).toFixed(1)}s`;
      box.append(f);
    }
    document.body.prepend(box);
  }
  const init = () => {
    fx();
    for (const id in DECO) {
      const s = document.getElementById(id);
      if (!s || s.querySelector(':scope>.wd')) continue;
      const d = document.createElement('i'); d.className = 'wd'; d.setAttribute('aria-hidden', 'true');
      d.style.setProperty('--img', `url(/winter/${DECO[id][0]}.webp)`); d.style.setProperty('--rot', DECO[id][1]);
      s.prepend(d);
    }
    apply();
    const sw = document.getElementById('winterSwitch');
    if (sw) { sw.checked = on(); sw.addEventListener('change', () => { try { localStorage.setItem('wir-winter', sw.checked ? '1' : '0'); } catch (_) {} apply(); }); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

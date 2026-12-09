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

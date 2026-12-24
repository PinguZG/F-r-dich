// Adventskalender für Ida und Daniel (24 Türchen). Aussehen 1:1 aus dem Prototyp (advent/ + advent.css).
// Stand kommt vom Server (/api/advent): Freischaltung nur per Serverzeit; Ida öffnet über /api/advent/open (einmalig, Push an Daniel).
// Daniel sieht alles (Vorschau), setzt nichts auf „geöffnet“; Live-Sync über PocketBase-Realtime (advent_doors, nur für Daniel lesbar).
(() => {
  const pb = window.WIR_PB;
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const A = '/advent/';
  const paths = ["M-10 110 C50 150 90 40 150 55 S250 120 300 60 S370 30 390 45", "M-10 50 C60 20 110 120 170 100 S270 30 330 70 S380 110 390 90", "M-10 90 C40 40 100 40 140 90 S230 140 270 80 S350 20 390 70", "M-10 70 C50 120 110 120 160 70 S260 20 310 80 S370 130 390 100"];
  const rots = [-9, 5, -6, 7, -4, 9, -8, 4];
  /* Dekoration pro Reihe: [datei, left, top, breite, drehung] (left als 'R…' = von rechts) */
  const decor = { 0: [['duo1.png', -2, 152, 96, -3], ['heartcat.png', 'R4', 160, 58, 4]],
    1: [['duo2.png', 'R0', 150, 100, 0]],
    2: [['duo_back.png', 112, 150, 56, 0]],
    3: [['duo1.png', -2, 154, 92, 2], ['heartcat.png', 'R2', 162, 54, -4]],
    4: [['duo2.png', 104, 150, 92, 0]],
    5: [['duo_back.png', 'R6', 148, 56, 0]],
    6: [['duo1.png', -2, 152, 94, -2]],
    7: [['duo2.png', 'R0', 150, 98, 0], ['heartcat.png', 2, 160, 52, -5]] };
  const gifAt = { 5: 'gif_love.webp', 14: 'gif_couple.webp', 22: 'gif_love2.webp' };
  const bowAt = { 1: 1, 9: 1, 15: 1, 20: 1 };

  let viewIda = false; try { viewIda = localStorage.getItem('wir-advent-ida') === '1'; } catch (_) {}
  let st = { daniel: false, up: 0, doors: [] }, built = false, started = false, token = null, busy = false, cardOpen = false;
  const rowsEl = $('avRows'), vw = $('avVw'), app = $('avScr'), sc = $('avSc');
  const myName = () => ((pb.authStore.record || pb.authStore.model) || {}).name || '';

  function hrsLeft() { try { const p = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date()); let h = 0, m = 0; p.forEach(x => { if (x.type === 'hour') h = +x.value % 24; if (x.type === 'minute') m = +x.value; }); const t = 1440 - (h * 60 + m); return Math.floor(t / 60) + ' h ' + (t % 60) + ' min'; } catch (e) { return ''; } }
  const door = n => st.doors.find(d => d.day === n) || { day: n, unlocked: n <= st.up, opened_at: '' };
  function fmtDate(s) { try { const d = new Date(String(s).replace(' ', 'T')); return new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d).replace(',', ', ') + ' Uhr'; } catch (e) { return ''; } }
  function photoUrl(p) { return p ? pb.files.getURL(p, p.name, { thumb: '800x0', token }) : ''; }

  async function load() {
    try { token = await pb.files.getToken(); } catch (_) {}
    st = await pb.send('/api/advent', {});
    sw.hidden = !st.daniel;
    if (!cardOpen) build();
  }

  function build() {
    const today = st.up;
    const keep = sc.scrollTop; rowsEl.innerHTML = ''; built = true;
    let cnt = 0; st.doors.forEach(d => { if (d.opened_at) cnt++; });
    $('avSub').textContent = cnt + ' von 24 geöffnet' + (today === 23 && new Date().getDate() === 24 ? ' · das letzte um 16 Uhr' : today < 24 ? ' · nächstes in ' + hrsLeft() : '');
    for (let r = 0; r < 8; r++) {
      const row = document.createElement('div'); row.className = 'av-row';
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'av-w'); svg.setAttribute('viewBox', '0 0 380 150'); svg.setAttribute('preserveAspectRatio', 'none');
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', paths[r % 4]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#D9B8C4'); p.setAttribute('stroke-width', '1.5'); p.setAttribute('vector-effect', 'non-scaling-stroke'); svg.appendChild(p); row.appendChild(svg); rowsEl.appendChild(row);
      const L = p.getTotalLength(), sc2 = 108 / 150, W = row.clientWidth || 316;
      const pt = f => { const q = p.getPointAtLength(L * f); return [q.x * W / 380, q.y * sc2]; };
      const yAt = x => { let best = 0, bd = 1e9; for (let f = 0; f <= 1.0001; f += .004) { const q = pt(f), d = Math.abs(q[0] - x); if (d < bd) { bd = d; best = q[1]; } } return best; };
      [.04, .12, .22, .31, .4, .58, .67, .76, .9, .97].forEach(f => { const a = pt(f), s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'av-ls'); s.setAttribute('viewBox', '0 0 40 40'); s.style.left = Math.min(W - 10, Math.max(10, a[0])) + 'px'; s.style.top = (a[1] + 9) + 'px'; s.style.animationDuration = (4 + Math.random() * 3).toFixed(2) + 's'; s.style.animationDelay = (-Math.random() * 6).toFixed(2) + 's'; s.innerHTML = '<use href="#av-st"/>'; row.appendChild(s); });
      for (let c = 0; c < 3; c++) {
        ((r, c) => {
          const i = r * 3 + c + 1, x = [68, W / 2, W - 68][c], y = yAt(x), d = door(i);
          const stt = i > today ? 'lock' : (d.opened_at ? 'op' : 'rdy');
          const b = document.createElement('button'); b.className = 'av-pl av-' + stt; b.setAttribute('aria-label', 'Türchen ' + i);
          b.style.left = x + 'px'; b.style.top = (y + 4) + 'px'; b.style.transform = 'rotate(' + rots[(r * 3 + c) % 8] + 'deg)'; b.dataset.rot = rots[(r * 3 + c) % 8];
          b.innerHTML = (gifAt[i] ? '<img class="av-pk" alt="" src="' + A + gifAt[i] + '">' : '') + '<div class="av-ph"></div><div class="av-wd"><span class="av-nm">' + i + '</span>' + (stt === 'op' ? '<svg viewBox="0 0 40 40"><use href="#av-hp"/></svg>' : '') + '</div>' + (stt === 'lock' ? '<span class="av-lk"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#b0b0b0" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>' : '') + '<svg class="av-hr" viewBox="0 0 20 20"><use href="#av-hv"/></svg>';
          b.onclick = () => tap(i, b);
          row.appendChild(b);
          if (bowAt[i]) { const bw = document.createElement('img'); bw.className = 'av-bw'; bw.alt = ''; bw.src = A + 'bow.png'; bw.style.left = (x + 16) + 'px'; bw.style.top = (y - 8) + 'px'; bw.style.transform = 'rotate(' + (rots[(r * 3 + c) % 8] + 8) + 'deg)'; row.appendChild(bw); }
        })(r, c);
      }
      (decor[r] || []).forEach(d => { const im = document.createElement('img'); im.className = 'av-cat'; im.alt = ''; im.src = A + d[0]; im.style.width = d[3] + 'px'; im.style.top = d[2] + 'px';
        if (typeof d[1] === 'string') im.style.right = d[1].slice(1) + 'px'; else im.style.left = d[1] + 'px';
        im.style.transform = 'rotate(' + d[4] + 'deg)'; row.appendChild(im); });
    }
    sc.scrollTop = keep;
  }

  async function tap(i, b) {
    if (busy) return;
    const d = door(i);
    const dan = st.daniel && !viewIda; // Daniel in „Meine Ansicht“ (sonst verhält er sich wie Ida, setzt aber nie etwas)
    if (i > st.up) {
      if (!dan) { b.classList.remove('av-sk'); void b.offsetWidth; b.classList.add('av-sk'); return; }
      return openCard(i, b, d); // Daniel: Vorschau
    }
    if (st.daniel) return openCard(i, b, d); // Daniel sieht nur an, setzt nichts
    busy = true;
    try {
      const res = await pb.send('/api/advent/open', { method: 'POST', body: { day: i } });
      const k = st.doors.findIndex(x => x.day === i);
      if (k >= 0) st.doors[k] = Object.assign({}, st.doors[k], res); else st.doors.push(res);
      openCard(i, b, res);
    } catch (err) { console.error(err); load().catch(() => {}); }
    finally { busy = false; }
  }

  function openCard(i, b, d) {
    cardOpen = true;
    const ar = app.getBoundingClientRect(), br = b.getBoundingClientRect();
    const sx = ar.width / app.offsetWidth;
    const cx = (br.left + br.width / 2 - ar.left) / sx, cy = (br.top + br.height / 2 - ar.top) / sx;
    const img = d.photo ? '<img alt="" src="' + photoUrl(d.photo) + '">' : '';
    const dan = st.daniel && !viewIda;
    const txt = dan ? '<textarea class="av-ed" rows="4" maxlength="5000" placeholder="Text für Ida …" aria-label="Text"></textarea>' : (d.text ? '<div class="av-tx"></div>' : '');
    let note = '';
    if (dan) {
      if (d.preview) note += 'Vorschau, für Ida noch gesperrt';
      if (d.opened_at) note += (note ? '<br>' : '') + 'von Ida geöffnet am ' + fmtDate(d.opened_at);
    }
    vw.innerHTML = '<div class="av-cd" id="avCd"><span class="av-dn">' + i + '</span><button class="av-xx" aria-label="Schließen">&times;</button><div class="av-im">' + img + '</div>' + txt + (note ? '<div class="av-nt">' + note + '</div>' : '') + '<svg class="av-hr2" viewBox="0 0 20 20"><use href="#av-hv"/></svg></div>';
    if (dan) {
      const ed = vw.querySelector('.av-ed'), nt = vw.querySelector('.av-nt') || (() => { const n = document.createElement('div'); n.className = 'av-nt'; vw.querySelector('.av-cd').insertBefore(n, vw.querySelector('.av-hr2')); return n; })();
      const base = nt.innerHTML; let tm = 0, last = d.text || '';
      ed.value = last;
      const say = t => { nt.innerHTML = (base ? base + '<br>' : '') + t; };
      const save = async () => {
        clearTimeout(tm); if (ed.value === last) return;
        const v = ed.value; say('speichert …');
        try {
          await pb.send('/api/advent/text', { method: 'POST', body: { day: i, text: v } });
          last = v; const k = st.doors.findIndex(x => x.day === i); if (k >= 0) st.doors[k].text = v; d.text = v; say('gespeichert ✓');
        } catch (err) { console.error(err); say('Speichern fehlgeschlagen ✗'); }
      };
      ed.addEventListener('input', () => { clearTimeout(tm); say('…'); tm = setTimeout(save, 700); });
      ed.addEventListener('blur', save);
      vw.__save = save;
    } else if (d.text) vw.querySelector('.av-tx').textContent = d.text;
    vw.className = 'av-vw on';
    const cd = $('avCd');
    const ox = cd.offsetLeft + cd.offsetWidth / 2, oy = cd.offsetTop + cd.offsetHeight / 2;
    const dx = cx - ox, dy = cy - oy;
    cd.style.transition = 'none'; cd.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(.36) rotate(' + b.dataset.rot + 'deg)';
    void cd.offsetWidth; cd.style.transition = ''; cd.style.transform = 'none';
    const close = () => { const sv = vw.__save; vw.__save = null; if (sv) sv().finally(() => { if (!cardOpen) load().catch(() => {}); }); vw.className = 'av-vw'; vw.innerHTML = ''; cardOpen = false; build(); };
    vw.onclick = e => { if (e.target === vw) close(); };
    cd.querySelector('.av-xx').onclick = close;
  }

  // Weihnachtsgeschenk: einmal pro Gerät beim Öffnen der App, darin das 24. Türchen
  const seenKey = () => 'wir-xmas26-' + ((pb.authStore.record || pb.authStore.model) || {}).id;
  let gift = null;
  async function checkGift() {
    try { if (gift || localStorage.getItem(seenKey())) return; } catch (_) { return; }
    const s = await pb.send('/api/advent', {});
    if (!s.xmas || gift) return;
    gift = document.createElement('div'); gift.className = 'xm';
    gift.innerHTML = '<div class="xm-in"><h2>Frohe Weihnachten</h2><button class="xm-box" type="button" aria-label="Geschenk öffnen">🎁</button><p>Tipp auf dein Geschenk</p></div>';
    document.body.appendChild(gift);
    const box = gift.querySelector('.xm-box');
    box.onclick = async () => {
      box.disabled = true;
      try {
        const d = s.daniel ? s.doors.find(x => x.day === 24) : await pb.send('/api/advent/open', { method: 'POST', body: { day: 24 } });
        if (d.photo) token = await pb.files.getToken();
        gift.innerHTML = '<div class="xm-cd"><span class="xm-n">24</span>' + (d.photo ? '<img alt="" src="' + photoUrl(d.photo) + '">' : '') + '<div class="xm-tx"></div><button class="xm-ok" type="button">Schließen</button></div>';
        gift.querySelector('.xm-tx').textContent = d.text || '';
        gift.querySelector('.xm-ok').onclick = () => { gift.remove(); gift = null; if (started) load().catch(() => {}); };
        try { localStorage.setItem(seenKey(), '1'); } catch (_) {}
      } catch (err) { console.error(err); box.disabled = false; }
    };
  }
  const tryGift = () => { if (started && !document.hidden) checkGift().catch(console.error); };
  document.addEventListener('wir:started', () => { setTimeout(tryGift, 0); setInterval(tryGift, 60000); });
  document.addEventListener('visibilitychange', tryGift);

  // Hintergrund (einmalig): Schnee, Schleifen, Flocken
  (function () {
    const sn = $('avSnow'), cols = ['#C9B6E4', '#F2A5BA', '#B9D3EE', '#E8C27A'];
    for (let i = 0; i < 26; i++) { const e = document.createElementNS(NS, 'svg'), sz = 8 + Math.random() * 12; e.setAttribute('class', 'av-fk'); e.setAttribute('viewBox', '0 0 40 40');
      e.style.cssText = 'left:' + (Math.random() * 96).toFixed(1) + '%;width:' + sz + 'px;height:' + sz + 'px;opacity:' + (.45 + Math.random() * .4).toFixed(2) + ';animation-duration:' + (11 + Math.random() * 12).toFixed(1) + 's;animation-delay:-' + (Math.random() * 22).toFixed(1) + 's;stroke:' + cols[i % 4];
      e.innerHTML = '<use href="#av-sf"/>'; sn.appendChild(e); }
    const ct = $('avCt');
    const bows = [[250, 12, 26, 14], [96, 48, 22, -18], [300, 40, 24, -8], [8, 330, 28, -12], [150, 320, 22, 10], [292, 420, 26, 16], [40, 560, 24, 8], [270, 640, 22, -14], [160, 700, 26, 6], [20, 860, 24, -10], [290, 900, 28, 12], [130, 1040, 22, -6], [30, 1180, 26, 14], [262, 1210, 24, -16], [150, 1330, 28, 8], [290, 1420, 22, -10], [12, 1500, 26, 12], [120, 1600, 24, -8], [272, 1680, 28, 10], [40, 1790, 24, -14], [200, 1830, 22, 6]];
    bows.forEach(b => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', 'av-bgb'); e.setAttribute('viewBox', '0 0 40 40'); e.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + (b[2] + 8) + 'px;height:' + (b[2] + 8) + 'px;transform:rotate(' + b[3] + 'deg);opacity:.8'; e.innerHTML = '<use href="#av-pb"/>'; ct.appendChild(e); });
    const fl = [[210, 70, 34], [18, 150, 26], [280, 262, 30], [60, 430, 36], [200, 520, 28], [14, 700, 32], [250, 780, 30], [90, 960, 34], [240, 1100, 28], [60, 1290, 32], [210, 1520, 34], [20, 1650, 28], [250, 1760, 32]];
    fl.forEach((b, i) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', 'av-sf0'); e.setAttribute('viewBox', '0 0 40 40'); e.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[2] + 'px;stroke:' + cols[i % 3] + ';opacity:.5;transform:rotate(' + (i * 23) + 'deg)'; e.innerHTML = '<use href="#av-sf"/>'; ct.appendChild(e); });
  })();

  // Daniel: zwischen „Meine Ansicht“ (alles sehen, Texte bearbeiten) und „Ida-Ansicht“ (so wie Ida, nur ansehen) umschalten
  const sw = document.createElement('button');
  sw.className = 'av-sw'; sw.type = 'button'; sw.hidden = true; app.appendChild(sw);
  function swLabel() { sw.textContent = viewIda ? '👀 Ida-Ansicht' : '✏️ Meine Ansicht'; sw.setAttribute('aria-label', 'Ansicht wechseln'); }
  sw.onclick = () => { viewIda = !viewIda; try { localStorage.setItem('wir-advent-ida', viewIda ? '1' : '0'); } catch (_) {} swLabel(); build(); };
  swLabel();

  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (built && !cardOpen && $('s-advent').classList.contains('active')) build(); }, 200); });
  document.addEventListener('wir:show', e => { if (started && e.detail === 's-advent') load().catch(console.error); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && started && $('s-advent').classList.contains('active')) load().catch(console.error); });
  document.addEventListener('wir:started', () => {
    started = true;
    load().catch(console.error);
    let t = 0;
    const re = () => { clearTimeout(t); t = setTimeout(() => load().catch(console.error), 250); };
    pb.collection('advent_doors').subscribe('*', re).catch(() => {}); // nur Daniel darf lesen – bei Ida kommen keine Ereignisse
    setInterval(() => { if (!document.hidden && $('s-advent').classList.contains('active')) load().catch(() => {}); }, 60000);
  });
})();

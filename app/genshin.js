// Genshin-Tracker (Spiele → Genshin): zwei Reiter (Ida / Daniel), je Person Figuren, Täglich/Wöchentlich und – nur bei Ida – das Skirk-Team (abhakbar).
// Daten in PocketBase (genshin_data, ein Eintrag pro Person). Jede Person ändert nur ihre eigenen Daten (Regel serverseitig), die andere sieht mit.
// Feste Daten (Figurenliste, Skirk-Vorlage) stehen in genshin-data.js.
(() => {
  const pb = window.WIR_PB, G = window.GENSHIN;
  if (!pb || !G) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const me = () => (pb.authStore.record || pb.authStore.model)?.id;
  const PEOPLE = [{ key: 'ida', label: 'Ida' }, { key: 'daniel', label: 'Daniel' }];
  const byId = Object.fromEntries(G.chars.map(c => [c.id, c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v)) || a));

  let started = false, loaded = false, who = 'ida', view = 'chars', teamPage = 'team', elFilter = '', query = '';
  let rows = {};          // user-id -> Datensatz
  let owner = {};         // 'ida'|'daniel' -> user-id
  let pickEl = '', pickQ = '', pickId = '', editId = '';
  let saveTimer = 0, saving = false;

  // ---------- Zuordnung Reiter -> Nutzer (über den Namen, Rückfall: Reihenfolge) ----------
  let userList = [];
  function mapUsers() {
    const L = window.WIR_LOOK, list = userList.length ? userList : [L?.me?.(), L?.partner?.()].filter(Boolean);
    owner = {};
    PEOPLE.forEach(p => { const u = list.find(x => (x.name || '').toLowerCase().includes(p.key)); if (u) owner[p.key] = u.id; });
    const rest = list.filter(u => !Object.values(owner).includes(u.id));
    PEOPLE.forEach(p => { if (!owner[p.key] && rest.length) owner[p.key] = rest.shift().id; });
  }
  const rec = key => rows[owner[key]];
  const mine = () => !!owner[who] && owner[who] === me();
  const data = key => { const r = rec(key); return { chars: (r && r.chars) || {}, checks: (r && r.checks) || {}, routine: (r && r.routine) || {} }; };
  const live = () => { const r = rec(who) || (rows[owner[who]] = { user: owner[who], chars: {}, checks: {}, routine: {} }); r.chars = r.chars || {}; r.checks = r.checks || {}; r.routine = r.routine || {}; return r; };

  async function load() {
    try { userList = await pb.collection('users').getFullList({ fields: 'id,name', requestKey: null }); } catch (_) {}
    mapUsers();
    if (!loaded) { const k = PEOPLE.find(p => owner[p.key] === me()); if (k) who = k.key; }   // erster Start: eigener Reiter
    const list = await pb.collection('genshin_data').getFullList({ requestKey: null });
    rows = {}; list.forEach(r => { rows[r.user] = r; });
    loaded = true; render();
  }

  // ---------- Speichern (gebündelt, nur die eigene Zeile) ----------
  function save() {
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); setStatus('…');
  }
  async function flush() {
    if (saving) { saveTimer = setTimeout(flush, 400); return; }
    const r = rows[me()]; if (!r) return;
    saving = true;
    try {
      const body = { chars: r.chars || {}, checks: r.checks || {}, routine: r.routine || {} };
      if (r.id) { const n = await pb.collection('genshin_data').update(r.id, body, { requestKey: null }); rows[me()] = n; }
      else { const n = await pb.collection('genshin_data').create({ user: me(), ...body }, { requestKey: null }); rows[me()] = n; }
      setStatus('✓');
    } catch (e) { setStatus('Speichern fehlgeschlagen'); console.error(e); }
    saving = false;
  }
  function setStatus(t) { const s = $('gsStatus'); if (s) { s.textContent = t; s.classList.toggle('bad', t.startsWith('Speichern')); } }

  // ---------- Hilfen ----------
  const info = c => c.custom ? { id: c.id, name: c.custom.name, el: c.custom.el, r: c.custom.r, w: c.custom.w || '' } : byId[c.id];
  const entries = d => Object.keys(d.chars).map(id => ({ id, ...d.chars[id] })).filter(e => info(e));
  function badge(i) { const b = el('span', 'gs-el el-' + i.el); b.title = G.ELEMENTS[i.el] || ''; b.textContent = (G.ELEMENTS[i.el] || '?').slice(0, 2); return b; }
  function chip(label, on, fn, cls) { const b = el('button', 'gs-chip' + (on ? ' on' : '') + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }

  // Täglich 04:00 / wöchentlich Montag 04:00 (Berlin)
  function periods() {
    const s = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }); // 2026-12-04 21:03:11
    const t = new Date(s.replace(' ', 'T') + 'Z'); t.setUTCHours(t.getUTCHours() - 4);
    const day = t.toISOString().slice(0, 10);
    const mon = new Date(t); mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
    return { d: day, w: mon.toISOString().slice(0, 10) };
  }

  // ---------- Hauptansicht ----------
  function render() {
    const root = $('gsBody'); if (!root) return;
    root.textContent = '';
    document.querySelectorAll('#gsWho .gs-seg').forEach(b => b.classList.toggle('on', b.dataset.who === who));
    const ro = !mine();
    const views = [['chars', 'Figuren'], ['routine', 'Täglich']];
    if (who === 'ida') views.push(['skirk', 'Skirk-Team']);
    if (!views.some(v => v[0] === view)) view = 'chars';
    const nav = $('gsViews'); nav.textContent = '';
    views.forEach(([k, l]) => nav.append(chip(l, view === k, () => { view = k; render(); })));
    const who2 = PEOPLE.find(p => p.key === who).label;
    $('gsHint').textContent = !owner[who] ? 'Für ' + who2 + ' gibt es noch kein Konto.' : ro ? 'Du schaust dir ' + who2 + 's Stand an (nur lesen).' : '';
    $('gsHint').hidden = !$('gsHint').textContent;
    if (!loaded) { root.append(el('div', 'gs-empty glass', 'Lade …')); return; }
    if (view === 'chars') renderChars(root, ro); else if (view === 'routine') renderRoutine(root, ro); else renderTeam(root, ro);
  }

  function renderChars(root, ro) {
    const d = data(who), list = entries(d);
    const five = list.filter(e => info(e).r === 5).length;
    const avg = list.length ? Math.round(list.reduce((a, e) => a + (e.lv || 1), 0) / list.length) : 0;
    const max = list.filter(e => (e.lv || 1) >= 90).length;
    const stats = el('div', 'gs-stats glass');
    [[list.length + ' / ' + G.chars.length, 'Figuren'], [five, '5★'], [avg || '–', 'Ø Stufe'], [max, 'Stufe 90']].forEach(([v, l]) => { const s = el('div', 'gs-stat'); s.append(el('b', '', v), el('span', '', l)); stats.append(s); });
    root.append(stats);

    const bar = el('div', 'gs-bar');
    const q = el('input', 'gs-search'); q.type = 'search'; q.placeholder = 'Suchen …'; q.value = query; q.setAttribute('aria-label', 'Figuren suchen');
    q.addEventListener('input', () => { query = q.value; fillGrid(); });
    bar.append(q);
    if (!ro) { const add = el('button', 'gs-add', '＋ Hinzufügen'); add.type = 'button'; add.addEventListener('click', openPick); bar.append(add); }
    root.append(bar);
    const chips = el('div', 'gs-chips');
    chips.append(chip('Alle', !elFilter, () => { elFilter = ''; render(); }));
    Object.keys(G.ELEMENTS).forEach(k => chips.append(chip(G.ELEMENTS[k], elFilter === k, () => { elFilter = elFilter === k ? '' : k; render(); }, 'el-' + k)));
    root.append(chips);
    const grid = el('div', 'gs-grid'); root.append(grid);
    function fillGrid() {
      grid.textContent = '';
      const t = query.trim().toLowerCase();
      const out = list.filter(e => (!elFilter || info(e).el === elFilter) && (!t || info(e).name.toLowerCase().includes(t)))
        .sort((a, b) => (b.star || 0) - (a.star || 0) || info(b).r - info(a).r || (b.lv || 1) - (a.lv || 1) || info(a).name.localeCompare(info(b).name));
      if (!out.length) { grid.append(el('div', 'gs-empty glass', list.length ? 'Nichts gefunden.' : (ro ? 'Noch keine Figuren eingetragen.' : 'Tippe auf „Hinzufügen“ und trag deine Figuren ein.'))); return; }
      out.forEach(e => grid.append(charCard(e, ro)));
    }
    fillGrid();
  }

  function charCard(e, ro) {
    const i = info(e), t = e.t || [1, 1, 1];
    const b = el('button', 'gs-char glass r' + i.r + ' el-' + i.el); b.type = 'button';
    const top = el('div', 'gs-c-top'); top.append(badge(i));
    top.append(el('b', 'gs-c-name', i.name));
    if (e.star) top.append(el('span', 'gs-star', '★'));
    b.append(top);
    const mid = el('div', 'gs-c-mid');
    mid.append(el('span', 'gs-lv', 'Lv. ' + (e.lv || 1)), el('span', 'gs-con' + ((e.c || 0) ? ' hi' : ''), 'C' + (e.c || 0)));
    b.append(mid);
    b.append(el('div', 'gs-tal', 'Talente ' + t.join(' · ')));
    const w = (e.w || '').trim();
    if (w) b.append(el('div', 'gs-wpn', '⚔ ' + w + (e.wl ? ' · Lv. ' + e.wl : '') + (e.wr ? ' · R' + e.wr : '')));
    b.addEventListener('click', () => openEdit(e.id, ro));
    return b;
  }

  // ---------- Hinzufügen: Liste -> Figur wählen -> Stufe einstellen ----------
  function openPick() {
    pickId = ''; pickQ = ''; pickEl = ''; fillPick(); UI.sheet('gsPick', true);
  }
  function fillPick() {
    const have = data(who).chars, box = $('gsPickBody'); box.textContent = '';
    if (pickId) { pickForm(box, byId[pickId] || G.chars.find(c => c.id === pickId)); return; }
    const q = el('input', 'gs-search'); q.type = 'search'; q.placeholder = 'Figur suchen …'; q.value = pickQ;
    const chips = el('div', 'gs-chips');
    const list = el('div', 'gs-pick-list');
    const paint = () => {
      chips.textContent = '';
      chips.append(chip('Alle', !pickEl, () => { pickEl = ''; paint(); }));
      Object.keys(G.ELEMENTS).forEach(k => chips.append(chip(G.ELEMENTS[k], pickEl === k, () => { pickEl = pickEl === k ? '' : k; paint(); }, 'el-' + k)));
      list.textContent = '';
      const t = pickQ.trim().toLowerCase();
      const out = G.chars.filter(c => !have[c.id] && (!pickEl || c.el === pickEl) && (!t || c.name.toLowerCase().includes(t)));
      out.forEach(c => {
        const b = el('button', 'gs-pick-row r' + c.r); b.type = 'button';
        b.append(badge(c), el('b', '', c.name), el('small', '', c.r + '★ · ' + (G.WEAPONS[c.w] || '')));
        b.addEventListener('click', () => { pickId = c.id; fillPick(); });
        list.append(b);
      });
      if (!out.length) list.append(el('div', 'gs-empty', 'Keine weitere Figur gefunden.'));
    };
    q.addEventListener('input', () => { pickQ = q.value; paint(); });
    const own = el('button', 'gs-link', '+ Eigene Figur (falls eine fehlt)'); own.type = 'button';
    own.addEventListener('click', () => { pickId = '__custom'; fillPick(); });
    box.append(q, chips, list, own); paint();
  }
  function pickForm(box, c) {
    const f = { name: c ? c.name : '', el: c ? c.el : 'pyro', r: c ? c.r : 5, lv: 80, c: 0 };
    const custom = !c;
    if (custom) {
      const n = el('input', 'gs-inp'); n.placeholder = 'Name der Figur'; n.maxLength = 40; n.addEventListener('input', () => { f.name = n.value; });
      const s = el('select', 'gs-inp'); Object.keys(G.ELEMENTS).forEach(k => { const o = el('option', '', G.ELEMENTS[k]); o.value = k; s.append(o); }); s.addEventListener('change', () => { f.el = s.value; });
      const rs = el('select', 'gs-inp'); [5, 4].forEach(k => { const o = el('option', '', k + '★'); o.value = k; rs.append(o); }); rs.addEventListener('change', () => { f.r = +rs.value; });
      box.append(n, s, rs);
    } else {
      const h = el('div', 'gs-pick-head el-' + c.el); h.append(badge(c), el('b', '', c.name), el('small', '', c.r + '★ · ' + G.WEAPONS[c.w])); box.append(h);
    }
    box.append(numField('Figurenstufe', 1, 90, f.lv, v => { f.lv = v; }), numField('Sternbilder (C0–C6)', 0, 6, 0, v => { f.c = v; }));
    const ok = el('button', 'gs-primary', 'Hinzufügen'); ok.type = 'button';
    ok.addEventListener('click', () => {
      const r = live(), id = custom ? 'x-' + Date.now().toString(36) : c.id;
      if (custom && !f.name.trim()) { UI.shake?.(ok); return; }
      r.chars[id] = { lv: clamp(f.lv, 1, 90), c: clamp(f.c, 0, 6), t: [1, 1, 1], w: '', wl: 1, wr: 1, art: '', note: '', star: 0, ...(custom ? { custom: { name: f.name.trim().slice(0, 40), el: f.el, r: f.r } } : {}) };
      save(); UI.sheet('gsPick', false); render();
    });
    const back = el('button', 'gs-link', '← Andere Figur wählen'); back.type = 'button'; back.addEventListener('click', () => { pickId = ''; fillPick(); });
    box.append(ok, back);
  }
  // Zahlenfeld mit −/+ (große Tippflächen fürs Handy)
  function numField(label, min, max, val, on) {
    const w = el('label', 'gs-num'); w.append(el('span', '', label));
    const row = el('div', 'gs-num-row');
    const m = el('button', 'gs-step', '−'), p = el('button', 'gs-step', '＋'); m.type = p.type = 'button';
    const i = el('input', 'gs-inp'); i.type = 'number'; i.inputMode = 'numeric'; i.min = min; i.max = max; i.value = val;
    const set = v => { i.value = clamp(v, min, max); on(+i.value); };
    m.addEventListener('click', () => set(+i.value - 1)); p.addEventListener('click', () => set(+i.value + 1));
    i.addEventListener('change', () => set(i.value)); i.addEventListener('input', () => { if (i.value !== '') on(clamp(i.value, min, max)); });
    row.append(m, i, p); w.append(row); return w;
  }

  // ---------- Figur bearbeiten ----------
  function openEdit(id, ro) {
    const e = data(who).chars[id]; if (!e) return;
    editId = id;
    const i = info({ id, ...e }), box = $('gsEditBody'); box.textContent = '';
    $('gsEditTitle').textContent = i.name;
    const h = el('div', 'gs-pick-head el-' + i.el); h.append(badge(i), el('b', '', i.r + '★ ' + (G.ELEMENTS[i.el] || '')), el('small', '', G.WEAPONS[i.w] || '')); box.append(h);
    const put = (k, v) => { if (ro) return; const r = live(); r.chars[id][k] = v; save(); };
    const fields = [];
    fields.push(numField('Figurenstufe', 1, 90, e.lv || 1, v => put('lv', v)));
    fields.push(numField('Sternbilder (C0–C6)', 0, 6, e.c || 0, v => put('c', v)));
    ['Standardangriff', 'Elementarfähigkeit', 'Spezialfähigkeit'].forEach((n, k) => fields.push(numField(n + ' (1–10)', 1, 10, (e.t || [1, 1, 1])[k], v => { if (ro) return; const r = live(); const t = (r.chars[id].t || [1, 1, 1]).slice(); t[k] = v; r.chars[id].t = t; save(); })));
    fields.forEach(f => box.append(f));
    const wn = el('input', 'gs-inp'); wn.placeholder = 'Waffe (Name)'; wn.maxLength = 60; wn.value = e.w || ''; wn.addEventListener('input', () => put('w', wn.value));
    box.append(el('div', 'gs-sec', 'Waffe'), wn, numField('Waffenstufe', 1, 90, e.wl || 1, v => put('wl', v)), numField('Verfeinerung (R1–R5)', 1, 5, e.wr || 1, v => put('wr', v)));
    const an = el('input', 'gs-inp'); an.placeholder = 'Artefakt-Set (z. B. 4× Finale der tiefen Korridore)'; an.maxLength = 80; an.value = e.art || ''; an.addEventListener('input', () => put('art', an.value));
    const nt = el('textarea', 'gs-inp gs-ta'); nt.placeholder = 'Notizen (Ziele, Teams, was noch fehlt …)'; nt.maxLength = 400; nt.value = e.note || ''; nt.addEventListener('input', () => put('note', nt.value));
    box.append(el('div', 'gs-sec', 'Artefakte & Notizen'), an, nt);
    const star = el('button', 'gs-toggle' + (e.star ? ' on' : ''), e.star ? '★ Priorität: aktuell am Leveln' : '☆ Als Priorität markieren'); star.type = 'button';
    star.addEventListener('click', () => { if (ro) return; const r = live(); r.chars[id].star = r.chars[id].star ? 0 : 1; save(); openEdit(id, ro); });
    box.append(star);
    if (!ro) {
      const del = el('button', 'gs-del', 'Figur entfernen'); del.type = 'button';
      del.addEventListener('click', () => { if (!confirm(i.name + ' aus deiner Liste entfernen?')) return; const r = live(); delete r.chars[id]; save(); UI.sheet('gsEdit', false); render(); });
      box.append(del);
    }
    box.querySelectorAll('input,textarea,button.gs-step').forEach(x => { if (ro) { x.disabled = true; } });
    UI.sheet('gsEdit', true);
  }

  // ---------- Täglich / Wöchentlich ----------
  function renderRoutine(root, ro) {
    const d = data(who), p = periods(), rt = d.routine;
    const dd = rt.d === p.d ? (rt.dd || {}) : {}, ww = rt.w === p.w ? (rt.ww || {}) : {};
    const block = (title, sub, items, done, key) => {
      const card = el('div', 'gs-card glass'); const n = items.filter(x => done[x[0]]).length;
      const h = el('div', 'gs-card-h'); h.append(el('b', '', title), el('span', 'gs-pct', n + ' / ' + items.length)); card.append(h, el('p', 'gs-sub', sub));
      items.forEach(([id, text]) => card.append(checkRow(text, '', !!done[id], ro, v => {
        const r = live(); const cur = r.routine || {};
        if (cur.d !== p.d) { cur.d = p.d; cur.dd = {}; } if (cur.w !== p.w) { cur.w = p.w; cur.ww = {}; }
        (key === 'd' ? cur.dd : cur.ww)[id] = v ? 1 : 0; r.routine = cur; save(); renderKeep();
      })));
      return card;
    };
    root.append(block('Täglich', 'Setzt sich jeden Tag um 4 Uhr zurück.', G.routine.daily, dd, 'd'), block('Wöchentlich', 'Setzt sich Montag um 4 Uhr zurück.', G.routine.weekly, ww, 'w'));
  }

  // ---------- Skirk-Team (Vorlage aus der PDF) ----------
  function checkRow(title, desc, on, ro, fn, cls) {
    const row = el('button', 'gs-check' + (on ? ' on' : '') + (cls ? ' ' + cls : '')); row.type = 'button'; row.disabled = ro;
    const box = el('span', 'gs-box'); box.setAttribute('aria-hidden', 'true');
    const tx = el('span', 'gs-ct'); tx.append(el('b', '', title)); if (desc) tx.append(el('small', '', desc));
    row.setAttribute('role', 'checkbox'); row.setAttribute('aria-checked', on ? 'true' : 'false');
    row.append(box, tx); row.addEventListener('click', () => fn(!on)); return row;
  }
  const teamIds = t => [...t.farm.map(x => x.id), ...t.people.flatMap(p => [...p.build.map(x => x.id), p.setTitle && p.id + ':set', ...p.arts.map(a => a.id), p.goal.id].filter(Boolean))];
  function renderTeam(root, ro) {
    const T = G.teams[0], ck = data(who).checks;
    const is = id => !!ck['skirk:' + id];
    const toggle = id => v => { const r = live(); if (v) r.checks['skirk:' + id] = 1; else delete r.checks['skirk:' + id]; save(); renderKeep(); };
    const all = teamIds(T), done = all.filter(is).length;
    const head = el('div', 'gs-hero');
    head.append(el('small', '', 'BUILD-CHECKLISTE'), el('h3', '', T.title), el('p', '', T.sub));
    const pr = el('div', 'gs-prog'); const bar = el('i'); bar.style.width = Math.round(100 * done / all.length) + '%'; pr.append(bar); head.append(pr, el('small', 'gs-prog-t', done + ' von ' + all.length + ' erledigt'));
    root.append(head);
    const pages = [['team', 'Team', null], ...T.people.map(p => [p.id, p.name, p])];
    const nav = el('div', 'gs-chips');
    pages.forEach(([k, l, p]) => {
      const ids = p ? [...p.build.map(x => x.id), p.id + ':set', ...p.arts.map(a => a.id), p.goal.id] : T.farm.map(x => x.id);
      const n = ids.filter(is).length, b = chip(l + ' ' + n + '/' + ids.length, teamPage === k, () => { teamPage = k; render(); }, p ? 'el-' + p.el : '');
      nav.append(b);
    });
    root.append(nav);
    if (teamPage === 'team') {
      root.append(el('h4', 'gs-h', 'In dieser Reihenfolge farmen'));
      T.farm.forEach(x => root.append(checkRow(x.title, x.desc, is(x.id), ro, toggle(x.id))));
      root.append(el('h4', 'gs-h', 'Eine Kampfrunde'));
      const ol = el('ol', 'gs-rot'); T.rotation.forEach(([n, t]) => { const li = el('li'); li.append(el('b', '', n), el('span', '', t)); ol.append(li); }); root.append(ol);
      root.append(el('p', 'gs-legend', T.legend));
    } else {
      const p = T.people.find(x => x.id === teamPage);
      const wrap = el('div', 'gs-person el-' + p.el);
      wrap.append(el('small', 'gs-role', G.ELEMENTS[p.el].toUpperCase() + ' / ' + p.role.toUpperCase()), el('p', 'gs-intro', p.intro));
      wrap.append(el('h4', 'gs-h', 'Figur, Waffe und Talente'));
      p.build.forEach(x => wrap.append(checkRow(x.title, x.desc, is(x.id), ro, toggle(x.id))));
      wrap.append(el('h4', 'gs-h', 'Artefakte'));
      wrap.append(checkRow(p.setTitle, p.setDesc, is(p.id + ':set'), ro, toggle(p.id + ':set')));
      const tb = el('div', 'gs-table'); const th = el('div', 'gs-tr gs-th'); th.append(el('span', '', ''), el('span', '', 'Artefakt'), el('span', '', 'Hauptwert'), el('span', '', 'Bevorzugte Substats')); tb.append(th);
      p.arts.forEach(a => { const tr = el('div', 'gs-tr'); const b = checkRow('', '', is(a.id), ro, toggle(a.id), 'gs-tick'); b.setAttribute('aria-label', a.name); tr.append(b, el('b', '', a.name), el('span', '', a.main), el('span', '', a.sub)); tb.append(tr); });
      wrap.append(tb, el('h4', 'gs-h', 'Zielwerte im Team'), checkRow(p.goal.title, p.goal.desc, is(p.goal.id), ro, toggle(p.goal.id)));
      const fc = el('dl', 'gs-facts'); p.facts.forEach(([k, v]) => { fc.append(el('dt', '', k), el('dd', '', v)); }); wrap.append(fc);
      root.append(wrap);
    }
    if (!ro) { const rs = el('button', 'gs-link', 'Alle Haken im Skirk-Team zurücksetzen'); rs.type = 'button'; rs.addEventListener('click', () => { if (!confirm('Alle Haken im Skirk-Team entfernen?')) return; const r = live(); Object.keys(r.checks).forEach(k => { if (k.startsWith('skirk:')) delete r.checks[k]; }); save(); render(); }); root.append(rs); }
  }
  // Neu zeichnen, ohne dass die Seite nach oben springt
  function renderKeep() { const s = $('s-genshin'); const y = window.scrollY, st = s ? s.scrollTop : 0; render(); window.scrollTo(0, y); if (s) s.scrollTop = st; }

  // ---------- Start ----------
  function start() {
    if (started) return; started = true;
    $('gsWho').querySelectorAll('.gs-seg').forEach(b => b.addEventListener('click', () => { who = b.dataset.who; render(); }));
    document.addEventListener('click', e => { if (e.target.closest('#gsEdit [data-close]')) render(); });
    pb.collection('genshin_data').subscribe('*', ev => {
      if (!loaded || !ev.record) return;
      if (ev.record.user === me()) return;           // eigene Änderungen sind schon da
      rows[ev.record.user] = ev.record; if ($('s-genshin')?.classList.contains('active')) render();
    }).catch(() => {});
  }
  document.addEventListener('wir:users', () => { if (!started) return; mapUsers(); if (loaded) render(); });   // Partner wird manchmal erst nach dem Öffnen geladen
  document.addEventListener('wir:show', e => {
    if (e.detail !== 's-genshin') return;
    start();
    load().catch(err => { console.error(err); loaded = true; render(); setStatus('Laden fehlgeschlagen'); });
  });
})();

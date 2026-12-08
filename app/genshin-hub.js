// Genshin Hub (Spiele → Genshin): Account per UID (Enka), Figuren-Übersicht, Wunsch-Teams mit Checkliste.
// Nutzt dieselbe Figurenliste und denselben Besitz wie der Genshin-Tracker (genshin-data.js, Tabelle genshin_data), ändert dort aber nichts.
// Alle Fremdtexte (Spielername usw.) nur per textContent. Schreiben nur über die Server-Routen /api/wir/gi/...
(() => {
  const pb = window.WIR_PB, G = window.GENSHIN;
  if (!pb || !G) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const me = () => (pb.authStore.record || pb.authStore.model)?.id;
  const PEOPLE = [{ key: 'ida', label: 'Ida' }, { key: 'daniel', label: 'Daniel' }];
  const byId = Object.fromEntries(G.chars.map(c => [c.id, c]));
  const STD = ['Figur besitzen', 'Level 90', 'Talente 10/10/10', 'Waffe', 'Artefakte'];
  const STAT = { hp: 'LP', atk: 'ANG', def: 'VER', cr: 'KRT', cd: 'KS', er: 'Aufl.', em: 'EM' };
  const PCT = { cr: 1, cd: 1, er: 1 };

  let started = false, loaded = false, who = 'ida', tab = 'ov', openTeam = '', editing = null, pickFor = null, pickQ = '', openChar = '', tierRole = '', tierMine = false, metaMine = false, metaN = 24;
  let owner = {}, userList = [];
  let profiles = {}, tracker = {}, teams = [], tasks = [];
  let icons = {}, avatarToSlug = {};

  // ---------- Personen (wie im Tracker: über den Namen) ----------
  function mapUsers() {
    const L = window.WIR_LOOK, list = userList.length ? userList : [L?.me?.(), L?.partner?.()].filter(Boolean);
    owner = {};
    PEOPLE.forEach(p => { const u = list.find(x => (x.name || '').toLowerCase().includes(p.key)); if (u) owner[p.key] = u.id; });
    const rest = list.filter(u => !Object.values(owner).includes(u.id));
    PEOPLE.forEach(p => { if (!owner[p.key] && rest.length) owner[p.key] = rest.shift().id; });
  }
  const uid = () => owner[who];
  const mine = () => !!uid() && uid() === me();

  // ---------- Bilder (über den Server zwischengespeichert, Platzhalter bei Fehlern) ----------
  const imgCache = new Map(); let imgActive = 0; const imgQueue = [];
  function loadImg(name) {
    if (imgCache.has(name)) return imgCache.get(name);
    const p = new Promise(res => { imgQueue.push({ name, res: u => { if (!u) imgCache.delete(name); res(u); } }); pump(); });
    imgCache.set(name, p); return p;
  }
  function pump() {
    while (imgActive < 4 && imgQueue.length) {
      const j = imgQueue.shift(); imgActive++;
      fetch(pb.baseURL.replace(/\/$/, '') + '/api/wir/gi/img/' + encodeURIComponent(j.name), { headers: { Authorization: pb.authStore.token } })
        .then(r => r.ok ? r.blob() : null).then(b => j.res(b ? URL.createObjectURL(b) : ''), () => j.res(''))
        .finally(() => { imgActive--; pump(); });
    }
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return; io.unobserve(en.target);
    const n = en.target.dataset.img; if (!n) return;
    loadImg(n).then(u => { if (u) { en.target.style.backgroundImage = `url("${u}")`; en.target.classList.add('has'); } });
  }), { rootMargin: '200px' }) : null;
  function pic(name, fallback, cls) {
    const s = el('span', 'gh-pic ' + (cls || ''), fallback || '');
    if (name) { s.dataset.img = name; if (io) io.observe(s); else loadImg(name).then(u => { if (u) { s.style.backgroundImage = `url("${u}")`; s.classList.add('has'); } }); }
    return s;
  }
  function charPic(slug, cls) {
    const c = byId[slug], ic = icons[slug];
    const s = pic(ic ? ic.i : '', c ? c.name.slice(0, 1) : '?', cls); s.classList.add('gh-el-' + (c ? c.el : 'x')); s.setAttribute('role', 'img'); s.setAttribute('aria-label', c ? c.name : slug);
    return s;
  }

  // ---------- Daten ----------
  async function load() {
    try { userList = await pb.collection('users').getFullList({ fields: 'id,name', requestKey: null }); } catch (_) {}
    mapUsers();
    if (!loaded) { const k = PEOPLE.find(p => owner[p.key] === me()); if (k) who = k.key; }
    if (!Object.keys(icons).length) {
      try { icons = await (await fetch('/genshin/icons.json')).json(); avatarToSlug = {}; Object.entries(icons).forEach(([s, v]) => { if (!avatarToSlug[v.a]) avatarToSlug[v.a] = s; if (v.b) avatarToSlug[v.b] = s; }); } catch (_) {}
    }
    if (!meta) { try { useMeta(await (await fetch('/genshin/meta.json')).json()); } catch (_) {} }
    const q = { requestKey: null };
    const [pr, tr, tm, tk] = await Promise.all([
      pb.collection('gi_profile').getFullList(q), pb.collection('genshin_data').getFullList(q).catch(() => []),
      pb.collection('gi_team').getFullList({ ...q, sort: 'created' }), pb.collection('gi_task').getFullList({ ...q, sort: 'sort' })]);
    profiles = {}; pr.forEach(r => { profiles[r.user] = r; });
    tracker = {}; tr.forEach(r => { tracker[r.user] = r.chars || {}; });
    teams = tm; tasks = tk; loaded = true; render();
  }

  // Besitz: Tracker-Bestand + Showcase (Enka). Stufe/Talente, soweit bekannt.
  function showcase(u) { const p = profiles[u]; return Array.isArray(p && p.showcase) ? p.showcase : []; }
  function ownedMap(u) {
    const m = {};
    Object.entries(tracker[u] || {}).forEach(([s, v]) => { if (byId[s]) m[s] = { lv: v.lv || 0, c: v.c || 0, t: v.t || [] }; });
    showcase(u).forEach(a => { const s = avatarToSlug[a.a]; if (s) m[s] = { lv: a.lv, c: a.c, t: a.t || [], sc: a }; });
    return m;
  }

  // ---------- Server ----------
  async function api(path, body) {
    try { return await pb.send('/api/wir/gi/' + path, { method: 'POST', body, requestKey: null }); }
    catch (e) { const m = e?.response?.message || e?.message || 'Hat nicht geklappt.'; toast(m); throw e; }
  }
  function toast(m) { const s = $('ghStatus'); if (!s) return; s.textContent = m; s.classList.add('bad'); clearTimeout(toast.t); toast.t = setTimeout(() => { s.textContent = ''; s.classList.remove('bad'); }, 5000); }

  // ---------- Darstellung ----------
  function render() {
    const root = $('ghBody'); if (!root) return;
    const y = window.scrollY, st = $('s-genshinhub').scrollTop;
    document.querySelectorAll('#ghWho .gs-seg').forEach(b => b.classList.toggle('on', b.dataset.who === who));
    document.querySelectorAll('#ghTabs .gs-chip').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    root.textContent = '';
    if (!loaded) { root.append(el('p', 'gs-hint', 'Lade …')); return; }
    if (tab === 'ov') overview(root); else if (tab === 'tier') tierlist(root); else if (tab === 'meta') metaTeams(root); else if (openTeam) teamDetail(root); else teamList(root);
    window.scrollTo(0, y); $('s-genshinhub').scrollTop = st;
  }

  function overview(root) {
    const u = uid(), p = profiles[u];
    const card = el('div', 'gh-card glass');
    if (p) {
      const top = el('div', 'gh-acc');
      const nm = el('div', 'gh-acc-name'); nm.append(el('b', '', p.nickname || 'Unbekannt'), el('small', '', 'UID ' + p.uid));
      top.append(nm);
      const st = el('div', 'gh-acc-stats'); [['AR', p.ar], ['WL', p.wl], ['Figuren', showcase(u).length]].forEach(([k, v]) => { const b = el('div', 'gs-stat'); b.append(el('b', '', String(v)), el('span', '', k)); st.append(b); });
      card.append(top, st);
      const sig = p.info && p.info.sig; if (sig) card.append(el('p', 'gh-sig', '„' + sig + '“'));
      const ago = p.synced ? Math.max(0, Math.round((Date.now() - p.synced) / 60000)) : null;
      card.append(el('p', 'gs-hint', ago == null ? '' : 'Stand: vor ' + (ago < 90 ? ago + ' Min.' : Math.round(ago / 60) + ' Std.')));
      if (mine()) { const b = el('button', 'gs-add', 'Neu laden'); b.type = 'button'; b.addEventListener('click', () => sync(p.uid, b)); card.append(b); }
    } else if (mine()) {
      card.append(el('h3', 'gh-h', 'Dein Genshin-Account'), el('p', 'gs-hint', 'UID eingeben (im Spiel unten rechts im Menü). Damit Figuren sichtbar werden: im Spiel unter „Profil → Charakterdetails“ die Figuren im Schaukasten anzeigen lassen.'));
      const inp = el('input', 'gs-inp'); inp.inputMode = 'numeric'; inp.maxLength = 10; inp.placeholder = 'UID, 9–10 Ziffern'; inp.setAttribute('aria-label', 'UID');
      const b = el('button', 'gs-primary', 'Verbinden'); b.type = 'button';
      const go = () => sync(inp.value, b); b.addEventListener('click', go); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      card.append(inp, b);
    } else card.append(el('h3', 'gh-h', 'Noch nicht verbunden'), el('p', 'gs-hint', (PEOPLE.find(x => x.key === who)?.label || '') + ' hat noch keine UID eingetragen.'));
    root.append(card);

    const sc = showcase(u);
    if (sc.length) {
      root.append(el('h3', 'gh-h', 'Im Schaukasten'));
      const grid = el('div', 'gh-sc');
      sc.forEach(a => {
        const slug = avatarToSlug[a.a], c = byId[slug], open = openChar === 'sc' + a.a;
        const b = el('button', 'gh-sc-card glass gh-el-' + (c ? c.el : 'x') + (open ? ' open' : '')); b.type = 'button';
        b.append(charPic(slug, 'gh-big'));
        const t = el('div', 'gh-sc-t'); t.append(el('b', '', c ? c.name : 'Figur #' + a.a), el('small', '', 'Lv ' + a.lv + ' · C' + a.c + (a.t && a.t.length ? ' · ' + a.t.join('/') : ''))); b.append(t);
        b.addEventListener('click', () => { openChar = open ? '' : 'sc' + a.a; render(); });
        grid.append(b);
        if (open) grid.append(scDetail(a));
      });
      root.append(grid);
    } else if (p) root.append(el('p', 'gs-hint', 'Enka zeigt keine Figuren. Im Spiel „Charakterdetails anzeigen“ einschalten und Figuren in den Schaukasten legen, dann „Neu laden“.'));

    const om = ownedMap(u), ids = Object.keys(om).sort((a, b) => (om[b].lv - om[a].lv) || ((byId[b].r || 0) - (byId[a].r || 0)));
    root.append(el('h3', 'gh-h', 'Figuren (' + ids.length + ')'));
    if (!ids.length) root.append(el('p', 'gs-hint', 'Noch keine Figuren. Den Bestand pflegst du im Genshin-Tracker, der Schaukasten kommt automatisch dazu.'));
    const g = el('div', 'gh-own');
    ids.forEach(s => { const c = byId[s], b = el('div', 'gh-own-i gh-el-' + c.el); b.title = c.name; b.append(charPic(s), el('small', '', 'Lv ' + om[s].lv)); g.append(b); });
    root.append(g);
  }

  function scDetail(a) {
    const d = el('div', 'gh-det glass');
    const st = el('div', 'gh-statrow');
    Object.keys(STAT).forEach(k => { if (a.s && a.s[k] != null) { const v = PCT[k] ? (a.s[k] * 100).toFixed(1) + '%' : String(Math.round(a.s[k])); const b = el('span', 'gh-stat'); b.append(el('small', '', STAT[k]), el('b', '', v)); st.append(b); } });
    d.append(st);
    if (a.w) { const w = el('div', 'gh-row'); w.append(pic(a.w.i, '⚔', 'gh-sm'), el('span', '', 'Waffe · Lv ' + a.w.lv + ' · R' + a.w.ref + ' · ' + a.w.rk + '★')); d.append(w); }
    if (a.r && a.r.length) { const r = el('div', 'gh-arts'); a.r.forEach(x => { const b = el('div', 'gh-art'); b.append(pic(x.i, '✦', 'gh-sm'), el('small', '', '+' + x.lv + ' · ' + x.rk + '★')); r.append(b); }); d.append(r); }
    return d;
  }

  async function sync(value, btn) {
    btn.disabled = true; btn.textContent = 'Lade …';
    try {
      const r = await api('sync', { uid: String(value || '').trim() });
      if (r.cached) toast('Gerade erst geladen – bitte in ' + r.wait + ' Sek. nochmal.');
      await load();
    } catch (_) {} finally { btn.disabled = false; render(); }
  }

  // ---------- Teams ----------
  const teamsOf = u => teams.filter(t => t.user === u);
  const tasksOfTeam = id => tasks.filter(t => t.team === id).sort((a, b) => a.sort - b.sort);
  function autoDone(t, om, task) {      // „besitzen“, „Level 90“, „Talente“ erkennt die App selbst
    if (!task.char) return false; const o = om[task.char];
    if (task.text === 'Figur besitzen') return !!o;
    if (task.text === 'Level 90') return !!o && o.lv >= 90;
    if (task.text === 'Talente 10/10/10') return !!o && o.t.length >= 3 && o.t.slice(0, 3).every(x => x >= 10);
    return false;
  }
  const isDone = (t, om) => t.done || autoDone(null, om, t);
  function progress(team, om) { const l = tasksOfTeam(team.id); const d = l.filter(t => isDone(t, om)).length; return { d, n: l.length, p: l.length ? Math.round(d / l.length * 100) : 0 }; }
  const bar = p => { const b = el('div', 'gh-bar'); const i = el('i'); i.style.width = p + '%'; b.append(i); return b; };

  function teamList(root) {
    const om = ownedMap(uid()), list = teamsOf(uid());
    if (mine()) { const b = el('button', 'gs-primary', '＋ Neues Team'); b.type = 'button'; b.style.marginTop = '0'; b.addEventListener('click', () => { editing = { id: '', name: '', members: [], note: '' }; openTeam = 'new'; render(); }); root.append(b); }
    if (!list.length) root.append(el('p', 'gs-hint', mine() ? 'Noch kein Team. Leg eins an – Figuren, die du noch nicht hast, kannst du trotzdem als Wunsch wählen.' : 'Noch keine Teams.'));
    list.forEach(t => {
      const pr = progress(t, om), c = el('button', 'gh-team glass'); c.type = 'button';
      const top = el('div', 'gh-team-top'); top.append(el('b', '', t.name), el('small', '', pr.n ? pr.d + '/' + pr.n : ''));
      const row = el('div', 'gh-team-chars'); (t.members || []).forEach(s => { const w = charPic(s, 'gh-md'); if (!om[s]) w.classList.add('wish'); row.append(w); });
      c.append(top, row, bar(pr.p));
      c.addEventListener('click', () => { openTeam = t.id; editing = null; render(); });
      root.append(c);
    });
  }

  function teamDetail(root) {
    const back = el('button', 'gs-link', '← Alle Teams'); back.type = 'button'; back.style.margin = '0 0 8px'; back.addEventListener('click', () => { openTeam = ''; editing = null; render(); }); root.append(back);
    if (editing) return teamForm(root);
    const t = teams.find(x => x.id === openTeam); if (!t) { openTeam = ''; return teamList(root); }
    const om = ownedMap(t.user), pr = progress(t, om), ro = t.user !== me();
    const head = el('div', 'gh-card glass'); head.append(el('h3', 'gh-h', t.name));
    const row = el('div', 'gh-team-chars'); (t.members || []).forEach(s => { const w = el('div', 'gh-slot'); const p = charPic(s, 'gh-md'); if (!om[s]) p.classList.add('wish'); w.append(p, el('small', '', byId[s] ? byId[s].name : s), el('small', 'gh-sub', om[s] ? 'Lv ' + om[s].lv : 'Wunsch')); row.append(w); });
    head.append(row, bar(pr.p), el('p', 'gs-hint', pr.d + ' von ' + pr.n + ' erledigt'));
    if (t.note) head.append(el('p', 'gh-note', t.note));
    if (!ro) { const bs = el('div', 'gh-btns'); const e1 = el('button', 'gs-add', 'Bearbeiten'); e1.type = 'button'; e1.addEventListener('click', () => { editing = { id: t.id, name: t.name, members: (t.members || []).slice(), note: t.note || '' }; render(); });
      const e2 = el('button', 'gh-del', 'Löschen'); e2.type = 'button'; e2.addEventListener('click', async () => { if (!confirm('Team „' + t.name + '“ löschen?')) return; try { await api('team/delete', { id: t.id }); teams = teams.filter(x => x.id !== t.id); tasks = tasks.filter(x => x.team !== t.id); openTeam = ''; render(); } catch (_) {} });
      bs.append(e1, e2); head.append(bs); }
    root.append(head);

    const all = tasksOfTeam(t.id);
    const groups = [...(t.members || []), ''];
    groups.forEach(s => {
      const l = all.filter(x => (x.char || '') === s); if (!l.length && s) return; if (!l.length && ro) return;
      const box = el('div', 'gh-card glass gh-el-' + (byId[s] ? byId[s].el : 'x')); const h = el('div', 'gh-g-h');
      if (s) h.append(charPic(s, 'gh-sm')); h.append(el('b', '', s ? (byId[s] ? byId[s].name : s) : 'Eigene Aufgaben')); box.append(h);
      l.forEach(x => box.append(taskRow(x, om, ro)));
      if (!ro) { const f = el('form', 'gh-add'); const i = el('input', 'gs-inp'); i.maxLength = 80; i.placeholder = '＋ Aufgabe'; i.setAttribute('aria-label', 'Neue Aufgabe'); f.append(i);
        f.addEventListener('submit', async e => { e.preventDefault(); const v = i.value.trim(); if (!v) return; try { const r = await api('task', { team: t.id, char: s, text: v }); tasks.push(r.task); render(); } catch (_) {} }); box.append(f); }
      root.append(box);
    });
  }

  function taskRow(x, om, ro) {
    const auto = !x.done && autoDone(null, om, x), on = x.done || auto;
    const r = el('label', 'gh-task' + (on ? ' on' : '')); const cb = el('input'); cb.type = 'checkbox'; cb.checked = on; cb.disabled = ro || auto;
    r.append(cb, el('span', 'gh-box'), el('span', 'gh-tt', x.text)); if (auto) r.append(el('small', 'gh-auto', 'automatisch'));
    if (!ro) { cb.addEventListener('change', async () => { const v = cb.checked; x.done = v; r.classList.toggle('on', v); try { await api('task/set', { id: x.id, done: v }); render(); } catch (_) { x.done = !v; render(); } });
      if (!STD.includes(x.text)) { const d = el('button', 'gh-x', '✕'); d.type = 'button'; d.setAttribute('aria-label', 'Aufgabe löschen'); d.addEventListener('click', async e => { e.preventDefault(); try { await api('task/delete', { id: x.id }); tasks = tasks.filter(k => k.id !== x.id); render(); } catch (_) {} }); r.append(d); } }
    return r;
  }

  function teamForm(root) {
    const f = editing, card = el('div', 'gh-card glass');
    card.append(el('h3', 'gh-h', f.id ? 'Team bearbeiten' : 'Neues Team'));
    const nm = el('input', 'gs-inp'); nm.maxLength = 40; nm.placeholder = 'Name, z. B. Skirk-Frost'; nm.value = f.name; nm.setAttribute('aria-label', 'Teamname'); nm.addEventListener('input', () => { f.name = nm.value; });
    card.append(nm);
    const om = ownedMap(me()), slots = el('div', 'gh-team-chars');
    for (let i = 0; i < 4; i++) { const s = f.members[i]; const b = el('button', 'gh-slot gh-slotbtn'); b.type = 'button';
      if (s) { const p = charPic(s, 'gh-md'); if (!om[s]) p.classList.add('wish'); b.append(p, el('small', '', byId[s]?.name || s)); } else b.append(el('span', 'gh-pic gh-md gh-empty', '＋'), el('small', '', 'Frei'));
      b.addEventListener('click', () => { pickFor = i; pickQ = ''; fillPick(); UI.sheet('ghPick', true); }); slots.append(b); }
    card.append(slots, el('p', 'gs-hint', 'Antippen = Figur wählen. Abgedunkelt = hast du noch nicht (Wunsch).'));
    const no = el('textarea', 'gs-inp gs-ta'); no.maxLength = 300; no.placeholder = 'Notiz (optional)'; no.value = f.note; no.setAttribute('aria-label', 'Notiz'); no.addEventListener('input', () => { f.note = no.value; });
    const ok = el('button', 'gs-primary', f.id ? 'Speichern' : 'Team anlegen'); ok.type = 'button';
    ok.addEventListener('click', async () => {
      if (!f.name.trim()) { toast('Bitte dem Team einen Namen geben.'); return; } if (!f.members.length) { toast('Bitte mindestens eine Figur wählen.'); return; }
      ok.disabled = true;
      try { const r = await api('team', { id: f.id || undefined, name: f.name, members: f.members, note: f.note });
        const i = teams.findIndex(x => x.id === r.team.id); if (i >= 0) teams[i] = { ...teams[i], ...r.team }; else teams.push(r.team);
        tasks = tasks.filter(x => x.team !== r.team.id).concat(r.tasks); openTeam = r.team.id; editing = null; render();
      } catch (_) { ok.disabled = false; } });
    const cx = el('button', 'gs-link', 'Abbrechen'); cx.type = 'button'; cx.addEventListener('click', () => { editing = null; if (openTeam === 'new') openTeam = ''; render(); });
    card.append(no, ok, cx); root.append(card);
  }

  // ---------- Figurenwahl ----------
  function fillPick() {
    const box = $('ghPickBody'); box.textContent = '';
    const s = el('input', 'gs-search'); s.type = 'search'; s.placeholder = 'Figur suchen'; s.value = pickQ; s.setAttribute('aria-label', 'Figur suchen'); s.addEventListener('input', () => { pickQ = s.value; fillList(); });
    box.append(s); const list = el('div', 'gh-pick', ''); list.id = 'ghPickList'; box.append(list); fillList();
  }
  function fillList() {
    const list = $('ghPickList'); if (!list) return; list.textContent = '';
    const om = ownedMap(me()), q = pickQ.trim().toLowerCase(), used = editing ? editing.members : [];
    Object.values(byId).filter(c => !q || c.name.toLowerCase().includes(q)).sort((a, b) => (!!om[b.id] - !!om[a.id]) || ((b.r || 0) - (a.r || 0)) || a.name.localeCompare(b.name)).forEach(c => {
      const b = el('button', 'gh-pick-i gh-el-' + c.el + (used.includes(c.id) ? ' used' : '')); b.type = 'button';
      const p = charPic(c.id, 'gh-md'); if (!om[c.id]) p.classList.add('wish');
      b.append(p, el('b', '', c.name), el('small', '', om[c.id] ? 'Lv ' + om[c.id].lv : 'Wunsch'));
      b.addEventListener('click', () => {
        const m = editing.members.filter(x => x !== c.id); const i = Math.min(pickFor, m.length);
        if (editing.members[pickFor] === c.id) { editing.members.splice(pickFor, 1); } else { m.splice(i, 0, c.id); editing.members = m.slice(0, 4); }
        UI.sheet('ghPick', false); render();
      }); list.append(b);
    });
  }

  // ---------- Etappe C: Tierliste, Meta-Teams, Figuren-Detail (Daten: genshin/meta.json) ----------
  const ROLE = { dps: 'Haupt-DPS', sub: 'Sub-DPS', support: 'Support', heal: 'Heiler' };
  const TIERS = ['SS', 'S', 'A+', 'A', 'B', 'C', 'D'];
  const ELG = { Pyro: 'Pyro', Hydro: 'Hydro', Anemo: 'Anemo', Electro: 'Elektro', Dendro: 'Dendro', Cryo: 'Kryo', Geo: 'Geo' };
  const EL_KEY = { Pyro: 'pyro', Hydro: 'hydro', Anemo: 'anemo', Electro: 'elektro', Dendro: 'dendro', Cryo: 'kryo', Geo: 'geo' };
  const WT = { sword: 'S', claymore: 'G', polearm: 'L', bow: 'B', catalyst: 'K' };
  const SL = { 'HP%': 'LP%', 'ATK%': 'ANG%', 'DEF%': 'VER%', HP: 'LP', ATK: 'ANG', DEF: 'VER', 'Elemental Mastery': 'Elementarkunde', 'Energy Recharge': 'Aufladerate', 'CRIT Rate': 'Krit-Rate', 'CRIT DMG': 'Krit-Schaden', 'Healing Bonus': 'Heilungsbonus', 'Physical DMG Bonus': 'Phys. Schaden' };
  const sl = s => { const m = /^(\w+) DMG Bonus$/.exec(s); if (m && m[1] !== 'Physical') return (ELG[m[1]] || m[1]) + '-Schaden'; return SL[s] || s; };
  const TAL = { skill: 'Elementarfähigkeit', burst: 'Spezialfähigkeit', normal: 'Normalangriff' };
  const PROP = { FIGHT_PROP_HP: 'HP', FIGHT_PROP_ATTACK: 'ATK', FIGHT_PROP_DEFENSE: 'DEF', FIGHT_PROP_HP_PERCENT: 'HP%', FIGHT_PROP_ATTACK_PERCENT: 'ATK%', FIGHT_PROP_DEFENSE_PERCENT: 'DEF%', FIGHT_PROP_ELEMENT_MASTERY: 'Elemental Mastery', FIGHT_PROP_CHARGE_EFFICIENCY: 'Energy Recharge', FIGHT_PROP_CRITICAL: 'CRIT Rate', FIGHT_PROP_CRITICAL_HURT: 'CRIT DMG', FIGHT_PROP_HEAL_ADD: 'Healing Bonus', FIGHT_PROP_FIRE_ADD_HURT: 'Pyro DMG Bonus', FIGHT_PROP_WATER_ADD_HURT: 'Hydro DMG Bonus', FIGHT_PROP_WIND_ADD_HURT: 'Anemo DMG Bonus', FIGHT_PROP_ICE_ADD_HURT: 'Cryo DMG Bonus', FIGHT_PROP_ELEC_ADD_HURT: 'Electro DMG Bonus', FIGHT_PROP_GRASS_ADD_HURT: 'Dendro DMG Bonus', FIGHT_PROP_ROCK_ADD_HURT: 'Geo DMG Bonus', FIGHT_PROP_PHYSICAL_ADD_HURT: 'Physical DMG Bonus' };
  const SLOT = { EQUIP_SHOES: 'sands', EQUIP_RING: 'goblet', EQUIP_DRESS: 'circlet' };
  const SLOT_DE = { sands: 'Sanduhr', goblet: 'Kelch', circlet: 'Krone' };
  let meta = null, wById = {}, sById = {}, tById = {}, setByNum = {};
  const mc = id => meta && (meta.chars[id] || (meta.newchars || {})[id]);
  const wName = id => (wById[id] && wById[id].n) || id;
  const sName = id => (sById[id] && sById[id].n) || id.replace(/-/g, ' ');

  function useMeta(m) {
    meta = m; wById = {}; sById = {}; tById = {}; setByNum = {};
    m.weapons.forEach(w => { wById[w.id] = w; }); m.sets.forEach(s => { sById[s.id] = s; const n = /UI_RelicIcon_(\d+)_/.exec(s.i || ''); if (n) setByNum[n[1]] = s.id; }); m.teams.forEach(t => { tById[t.id] = t; });
    Object.entries(m.newchars || {}).forEach(([id, c]) => { if (!byId[id]) byId[id] = { id, name: c.name, el: EL_KEY[c.element] || 'x', r: c.stars || 0, w: WT[c.weapontype] || '' }; });
  }
  const tierOf = id => { const c = mc(id); return c && c.tier ? c.tier : ''; };

  function metaHead(root) {
    const p = el('p', 'gs-hint', 'Stand: Patch ' + meta.patch + ', ' + meta.date.split('-').reverse().join('.') + '. Tierlisten sind Meinungen – nimm sie als Anhaltspunkt, nicht als Pflicht. Zusammengestellt aus mehreren Quellen, nicht Zeile für Zeile geprüft.');
    root.append(p);
  }
  const chip = (label, on, fn) => { const b = el('button', 'gs-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; };

  function tierlist(root) {
    if (!meta) { root.append(el('p', 'gs-hint', 'Die Tierliste konnte nicht geladen werden.')); return; }
    metaHead(root);
    const om = ownedMap(uid()), bar = el('div', 'gs-chips');
    bar.append(chip('Alle', !tierRole, () => { tierRole = ''; render(); }));
    Object.keys(ROLE).forEach(r => bar.append(chip(ROLE[r], tierRole === r, () => { tierRole = tierRole === r ? '' : r; render(); })));
    bar.append(chip('Nur meine', tierMine, () => { tierMine = !tierMine; render(); }));
    root.append(bar);
    let any = false;
    TIERS.forEach(t => {
      const ids = Object.keys(byId).filter(id => tierOf(id) === t && (!tierRole || mc(id).role === tierRole) && (!tierMine || om[id])).sort((a, b) => (byId[b].r || 0) - (byId[a].r || 0) || byId[a].name.localeCompare(byId[b].name));
      if (!ids.length) return; any = true;
      const row = el('div', 'gh-tier glass'), lab = el('div', 'gh-tier-l gh-t-' + t.replace('+', 'p'), t); row.append(lab);
      const g = el('div', 'gh-tier-g');
      ids.forEach(id => { const b = el('button', 'gh-tc gh-el-' + byId[id].el); b.type = 'button'; const p = charPic(id, 'gh-md'); if (!om[id]) p.classList.add('wish'); b.append(p, el('small', '', byId[id].name)); b.addEventListener('click', () => openDetail(id)); g.append(b); });
      row.append(g); root.append(row);
    });
    if (!any) root.append(el('p', 'gs-hint', 'Hier ist nichts für diese Auswahl.'));
    root.append(el('p', 'gs-hint', 'Abgedunkelt = hast du noch nicht. Figuren ohne Wertung fehlen in der Liste.'));
  }

  // ---------- Meta-Teams ----------
  function metaTeams(root) {
    if (!meta) { root.append(el('p', 'gs-hint', 'Die Meta-Teams konnten nicht geladen werden.')); return; }
    metaHead(root);
    const om = ownedMap(uid()), bar = el('div', 'gs-chips');
    bar.append(chip('Alle', !metaMine, () => { metaMine = false; metaN = 24; render(); }), chip('Mind. 3 von 4 da', metaMine, () => { metaMine = true; metaN = 24; render(); }));
    root.append(bar);
    const rank = { SS: 0, S: 1, A: 2 };
    let list = meta.teams.map(t => ({ t, n: t.members.filter(m => om[m]).length })).filter(x => !metaMine || x.n >= 3);
    list.sort((a, b) => ((rank[a.t.rating] ?? 9) - (rank[b.t.rating] ?? 9)) || (b.n - a.n));
    list.slice(0, metaN).forEach(x => root.append(metaCard(x.t, x.n, om)));
    if (list.length > metaN) { const b = el('button', 'gs-add', 'Mehr anzeigen (' + (list.length - metaN) + ')'); b.type = 'button'; b.style.width = '100%'; b.addEventListener('click', () => { metaN += 24; render(); }); root.append(b); }
    if (!list.length) root.append(el('p', 'gs-hint', 'Kein Team gefunden.'));
  }

  function metaCard(t, n, om) {
    const c = el('div', 'gh-card glass gh-mt'), top = el('div', 'gh-team-top');
    top.append(el('b', '', t.name), el('small', '', (t.rating || '') + ' · ' + n + '/4 da')); c.append(top);
    if (t.archetype) c.append(el('p', 'gh-arch', t.archetype));
    const row = el('div', 'gh-team-chars');
    t.members.forEach(s => { const w = el('button', 'gh-slot gh-slotbtn'); w.type = 'button'; const p = charPic(s, 'gh-md'); if (!om[s]) p.classList.add('wish'); w.append(p, el('small', '', byId[s] ? byId[s].name : s)); w.addEventListener('click', () => openDetail(s)); row.append(w); });
    c.append(row);
    if (t.hint) c.append(el('p', 'gh-note', t.hint));
    const b = el('button', 'gs-primary', 'Team übernehmen'); b.type = 'button'; b.style.marginTop = '8px'; b.addEventListener('click', () => adopt(t, b)); c.append(b);
    return c;
  }

  async function adopt(t, btn) {
    const om = ownedMap(me()), mem = t.members.slice().sort((a, b) => (!!om[a] - !!om[b]));   // fehlende Figuren zuerst
    const extra = [];
    mem.forEach(s => { const c = mc(s), b = c && c.build; if (!b) return;
      if (b.weapon && b.weapon[0]) extra.push({ char: s, text: ('Beste Waffe: ' + wName(b.weapon[0])).slice(0, 80) });
      const so = b.sets && b.sets[0]; if (so) extra.push({ char: s, text: ('Set: ' + so.s.map(sName).join(' + ') + ' (' + so.p + ')').slice(0, 80) }); });
    btn.disabled = true;
    try {
      const r = await api('team', { name: t.name.slice(0, 40), members: mem, note: (t.archetype || '').slice(0, 300), source: t.id.slice(0, 40), tasks: extra });
      teams.push(r.team); tasks = tasks.concat(r.tasks);
      const k = PEOPLE.find(p => owner[p.key] === me()); if (k) who = k.key; tab = 'teams'; openTeam = r.team.id; editing = null; render();
    } catch (_) { btn.disabled = false; }
  }

  // ---------- Figuren-Detail ----------
  const tags = (arr, cls) => { const w = el('div', 'gh-tags'); (arr || []).forEach(x => w.append(el('span', 'gh-tag ' + (cls || ''), sl(x)))); return w; };
  const sect = (box, title) => box.append(el('h4', 'gh-h2', title));
  const wRow = id => { const w = wById[id], r = el('div', 'gh-row'); r.append(pic(w && w.i, '⚔', 'gh-sm'), el('span', '', wName(id) + (w && w.r ? ' · ' + w.r + '★' : ''))); return r; };

  function openDetail(id) {
    const box = $('ghCharBody'), c = byId[id], m = mc(id); box.textContent = '';
    $('ghCharTitle').textContent = c ? c.name : id;
    const om = ownedMap(uid()), o = om[id];
    const head = el('div', 'gh-dhead gh-el-' + (c ? c.el : 'x')); head.append(charPic(id, 'gh-big'));
    const t = el('div', 'gh-sc-t'); const bits = []; if (m) { if (m.tier) bits.push('Tier ' + m.tier + (m.tierAlt && m.tierAlt.length ? ' (auch ' + m.tierAlt.join(', ') + ')' : '')); if (ROLE[m.role]) bits.push(ROLE[m.role]); }
    t.append(el('b', '', c ? c.name : id), el('small', '', bits.join(' · ') || 'keine Wertung')); head.append(t); box.append(head);
    if (o) box.append(el('p', 'gh-mine', 'Du hast ihn/sie: Lv ' + o.lv + ' · C' + o.c + (o.t && o.t.length ? ' · Talente ' + o.t.join('/') : '')));
    else box.append(el('p', 'gh-mine wish', 'Hast du noch nicht (Wunsch).'));
    const b = m && m.build;
    if (!m || !b) { box.append(el('p', 'gs-hint', 'Zu dieser Figur gibt es noch keine Build-Daten.')); UI.sheet('ghChar', true); return; }
    if (m.note) box.append(el('p', 'gh-note', m.note));
    if (o && o.sc) box.append(compare(m, o.sc));

    if ((b.weapon || []).length) {
      sect(box, 'Beste Waffe'); box.append(wRow(b.weapon[0]));
      const alts = b.weapon.slice(1);
      if (alts.length) { sect(box, 'Alternativen'); const g = { 5: [], 4: [], 3: [] }; alts.forEach(x => { const r = (wById[x] && wById[x].r) || 3; (g[r >= 5 ? 5 : r === 4 ? 4 : 3]).push(x); });
        [[5, '5★'], [4, '4★'], [3, '3★ und darunter (leicht zu bekommen)']].forEach(([k, l]) => { if (g[k].length) { box.append(el('small', 'gh-sub', l)); g[k].forEach(x => box.append(wRow(x))); } }); }
    }
    if ((b.sets || []).length) {
      sect(box, 'Artefakt-Sets');
      b.sets.forEach((so, i) => { const r = el('div', 'gh-row'); const ps = so.s.map(x => sById[x]); r.append(pic(ps[0] && ps[0].i, '✦', 'gh-sm'), el('span', '', (i === 0 ? 'Beste: ' : 'Alternative: ') + so.s.map(sName).join(' + ') + ' (' + so.p + ')')); box.append(r); });
    }
    if (b.main) { sect(box, 'Hauptwerte');
      ['sands', 'goblet', 'circlet'].forEach(s => { if ((b.main[s] || []).length) { const r = el('div', 'gh-kv'); r.append(el('b', '', SLOT_DE[s]), tags(b.main[s])); box.append(r); } });
      const f = el('div', 'gh-kv'); f.append(el('b', '', 'Blume / Feder'), el('span', 'gh-sub', 'immer LP / ANG')); box.append(f); }
    if ((b.subs || []).length) { sect(box, 'Substat-Reihenfolge'); box.append(tags(b.subs, 'ord')); }
    if ((b.talents || []).length) { sect(box, 'Talente zuerst leveln'); box.append(el('p', 'gh-note', b.talents.map(x => TAL[x] || x).join(' → '))); }
    const gl = Object.entries(b.goals || {}); if (gl.length) { sect(box, 'Ziele'); gl.forEach(([k, v]) => box.append(el('p', 'gh-note', ({ er: 'Aufladung', em: 'Elementarkunde', cr: 'Krit-Rate', cd: 'Krit-Schaden' }[k] || k) + ': ' + v))); }
    const tl = (b.teams || []).map(x => tById[x]).filter(Boolean);
    if (tl.length) { sect(box, 'Passende Teams (' + tl.length + ')'); tl.slice(0, 6).forEach(x => box.append(metaCard(x, x.members.filter(s => om[s]).length, om))); if (tl.length > 6) box.append(el('p', 'gs-hint', '… und ' + (tl.length - 6) + ' weitere im Reiter „Meta“.')); }
    UI.sheet('ghChar', true);
  }

  // Vergleich: Schaukasten-Build gegen die Empfehlung (nur Hinweise, nichts ist Pflicht)
  function compare(m, a) {
    const b = m.build, d = el('div', 'gh-cmp glass'), gaps = [];
    d.append(el('h4', 'gh-h2', 'Dein Build im Vergleich'));
    const row = (ok, txt) => { const r = el('div', 'gh-cr ' + (ok == null ? '' : ok ? 'ok' : 'no')); r.append(el('span', 'gh-ci', ok == null ? '•' : ok ? '✓' : '✗'), el('span', '', txt)); d.append(r); if (ok === false) gaps.push(txt); };
    if (a.w) {
      const w = (meta.weapons.find(x => x.i === a.w.i)), i = w ? (b.weapon || []).indexOf(w.id) : -1;
      row(w ? i >= 0 : null, 'Waffe: ' + (w ? w.n : 'unbekannt') + ' (Lv ' + a.w.lv + ', R' + a.w.ref + ')' + (w ? (i === 0 ? ' – beste Wahl' : i > 0 ? ' – gute Alternative' : ' – nicht in der Empfehlung') : ''));
    } else row(false, 'Keine Waffe angelegt');
    const cnt = {}; (a.r || []).forEach(x => { const n = /UI_RelicIcon_(\d+)_/.exec(x.i || ''); if (n) cnt[n[1]] = (cnt[n[1]] || 0) + 1; });
    const have = Object.entries(cnt).map(([n, k]) => (setByNum[n] ? sName(setByNum[n]) : 'Set ' + n) + ' ×' + k).join(', ');
    const cntId = {}; Object.entries(cnt).forEach(([n, k]) => { if (setByNum[n]) cntId[setByNum[n]] = k; });
    const okSet = (b.sets || []).some(so => so.p === '2+2' ? so.s.every(x => (cntId[x] || 0) >= 2) : (cntId[so.s[0]] || 0) >= 4);
    row((a.r || []).length ? okSet : false, 'Sets: ' + (have || 'keine Artefakte') + (okSet ? ' – passt' : ' – weicht ab'));
    const got = {}; (a.r || []).forEach(x => { const s = SLOT[x.p]; if (s && x.m) got[s] = PROP[x.m[0]]; });
    ['sands', 'goblet', 'circlet'].forEach(s => { const want = (b.main || {})[s] || []; if (!want.length) return;
      row(got[s] ? want.includes(got[s]) : false, SLOT_DE[s] + ': ' + (got[s] ? sl(got[s]) : 'leer') + (got[s] && !want.includes(got[s]) ? ' (besser: ' + want.slice(0, 2).map(sl).join(' / ') + ')' : '')); });
    if (a.s) { const cr = (a.s.cr || 0) * 100, cd = (a.s.cd || 0) * 100, er = (a.s.er || 0) * 100;
      row(null, 'Krit ' + cr.toFixed(0) + '% / ' + cd.toFixed(0) + '%' + (cr > 0 ? ' (Verhältnis 1:' + (cd / cr).toFixed(1) + ', gut ≈ 1:2)' : '') + ' · Aufl. ' + er.toFixed(0) + '% · EM ' + Math.round(a.s.em || 0)); }
    if (a.t && a.t.length >= 3) row(a.t.slice(0, 3).every(x => x >= 10), 'Talente ' + a.t.slice(0, 3).join('/') + (a.t.slice(0, 3).every(x => x >= 10) ? '' : ' – noch ausbaufähig'));
    d.append(el('p', 'gs-hint', gaps.length ? 'Lücken: ' + gaps.length + ' (✗ oben).' : 'Keine großen Lücken gefunden.'));
    return d;
  }

  // ---------- Start ----------
  function start() {
    if (started) return; started = true;
    $('ghWho').querySelectorAll('.gs-seg').forEach(b => b.addEventListener('click', () => { who = b.dataset.who; openTeam = ''; editing = null; openChar = ''; render(); }));
    $('ghTabs').querySelectorAll('.gs-chip').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; openTeam = ''; editing = null; render(); }));
  }
  document.addEventListener('wir:users', () => { if (!started) return; mapUsers(); if (loaded) render(); });
  document.addEventListener('wir:show', e => {
    if (e.detail !== 's-genshinhub') return;
    start(); load().catch(err => { console.error(err); loaded = true; render(); toast('Laden fehlgeschlagen'); });
  });
})();

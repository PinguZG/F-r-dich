// Genshin Hub, Teil 2: Builds, Tierliste, Best Teams, Datenbank (Figuren/Waffen/Artefakte), Tools.
// Daten: genshin/meta.json (Hub, Tier/Teams/Builds) und genshin/items.json (erst beim Öffnen geladen, 2,6 MB).
// Aufbau übernommen von Build-Seiten, Texte/Grafiken nicht. Alle Fremdtexte nur per textContent. Fehlende Felder werden ausgeblendet.
// Läuft nur, wenn der Hub (genshin-hub.js) die Schnittstelle window.GH_X angelegt hat.
(() => {
  const X = window.GH_X;
  if (!X) return;
  const { el, pic, chip } = X;

  // ---------- Texte und Formate ----------
  const txt = s => String(s == null ? '' : s).replace(/\{NON_BREAK_SPACE\}/g, ' ').replace(/\{\/?LINK[^}]*\}/g, '').replace(/\{M#([^}]*)\}/g, '$1').replace(/\{F#[^}]*\}/g, '').replace(/<\/?[a-z][^>]*>/gi, '').trim();
  const stars = n => '★'.repeat(Math.max(0, Math.min(6, n | 0)));
  const num = (v, d) => (Math.round(v * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toLocaleString('de-DE', { maximumFractionDigits: d || 0 });
  const isFlat = l => /^Elementarkunde$/.test(l || '');
  const subVal = (label, v) => v == null || !label ? '' : label + ' ' + (isFlat(label) ? num(v) : num(v * 100, 1) + ' %');
  const EL_LABEL = { pyro: 'Pyro', hydro: 'Hydro', anemo: 'Anemo', elektro: 'Elektro', dendro: 'Dendro', kryo: 'Kryo', geo: 'Geo' };
  const WK_LABEL = { S: 'Einhänder', G: 'Zweihänder', L: 'Stangenwaffe', B: 'Bogen', K: 'Katalysator' };
  const WT_LABEL = { sword: 'Einhänder', claymore: 'Zweihänder', polearm: 'Stangenwaffe', bow: 'Bogen', catalyst: 'Katalysator' };
  const ROLE_ORDER = ['dps', 'sub', 'support', 'heal'];
  const TIER_ORDER = ['T0', 'T0.5', 'T1', 'T1.5', 'T2', 'T3', 'T4', 'T5', 'SS', 'S', 'A+', 'A', 'B', 'C', 'D'];
  const tierRank = t => { const i = TIER_ORDER.indexOf(t); return i < 0 ? 50 : i; };
  const tierCls = t => 'gh-t-' + (TIER_ORDER.includes(t) ? String(t).replace('+', 'p').replace('.', '_') : 'x');
  const TALK = { normal: 'Normalangriff', skill: 'Elementarfähigkeit', burst: 'Spezialfähigkeit' };
  const SLOT_L = { flower: 'Blume', plume: 'Feder', sands: 'Sanduhr', goblet: 'Kelch', circlet: 'Krone' };
  const SLOT_ORDER = ['flower', 'plume', 'sands', 'goblet', 'circlet'];
  const SLOT_MAIN = { sands: 'Sanduhr', goblet: 'Kelch', circlet: 'Krone' };
  const PIECES_L = { '4': '4er-Set', '2+2': '2+2' };
  const cmp = (a, b) => String(a).localeCompare(String(b), 'de');

  // ---------- Zustand ----------
  let items = null, itemsP = null, itemsErr = false, ents = null, wMap = {}, sMap = {};
  const S = {
    sub: 'chars', view: null, stack: [], ref: 1,
    cf: { q: '', el: '', wt: '', rar: '', region: '', sort: 'new', n: 60 },
    wf: { q: '', rar: '', t: '', sub: '', sort: 'az', n: 60 },
    af: { q: '', rar: '' },
    tf: { role: '', mine: false, src: 'game8' },
    bf: { q: '', arch: '', el: '', rating: '', mine: false, n: 24, mode: 'curated', rx: '', pn: 24 },
    tools: { cid: '', ca: [0, 6], ct: [1, 10], cn: 3, wid: '', wa: [0, 6] },
  };

  function loadItems() {
    if (!itemsP) itemsP = fetch('/genshin/items.json').then(r => { if (!r.ok) throw new Error('items'); return r.json(); }).then(d => {
      items = d; wMap = {}; sMap = {};
      (d.weapons || []).forEach(w => { wMap[w.id] = w; }); (d.sets || []).forEach(s => { sMap[s.id] = s; });
      ents = null;
    }).catch(e => { itemsP = null; itemsErr = true; throw e; });
    return itemsP;
  }
  // Wartet auf die Daten: zeigt „Lade …“ und zeichnet neu, sobald sie da sind.
  function needItems(root) {
    if (items) return false;
    root.append(el('p', 'gs-hint', itemsErr ? 'Die Datenbank konnte nicht geladen werden. Bitte später noch einmal öffnen.' : 'Lade Datenbank …'));
    if (!itemsErr) loadItems().then(() => X.render(), () => X.render());
    else { itemsErr = false; }
    return true;
  }

  // ---------- Figuren-Liste (Spiel-Daten + Wertung) ----------
  function entities() {
    if (ents) return ents;
    const byId = X.byId, meta = X.meta, nc = (meta && meta.newchars) || {};
    ents = Object.keys(byId).map(id => {
      const b = byId[id], it = items && items.chars[id], m = X.mc(id) || {};
      const ver = it && it.version ? parseFloat(it.version) : (nc[id] ? 99 : -1);
      return {
        id, name: (it && it.n) || b.name, el: b.el, rar: (it && it.rar) || b.r || 0, region: (it && it.region) || '',
        wt: (it && it.wt) || WK_LABEL[b.w] || '', ver, tier: m.tier || '', role: m.role || '', it, m,
      };
    });
    return ents;
  }
  const ent = id => entities().find(e => e.id === id);
  const om = () => X.owned();

  // ---------- Bausteine ----------
  function cpic(id, cls) {
    const e = ent(id), ic = e && e.it && e.it.i;
    if (!ic) return X.charPic(id, cls);
    const s = pic(ic, (e.name || '?').slice(0, 1), cls); s.classList.add('gh-el-' + (e.el || 'x')); s.setAttribute('role', 'img'); s.setAttribute('aria-label', e.name);
    return s;
  }
  function sqpic(name, fb, cls, alt) { return pic(name, fb, 'gd-sq ' + (cls || ''), alt); }
  const btn = (cls, fn, label) => { const b = el('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };
  const sect = (box, t) => box.append(el('h4', 'gh-h2', t));
  const pre = (text, cls) => el('p', 'gd-pre ' + (cls || ''), txt(text));
  const chips = (list, cur, set, allLabel) => {
    const bar = el('div', 'gs-chips');
    if (allLabel) bar.append(chip(allLabel, !cur, () => { set(''); X.render(); }));
    list.forEach(([v, l]) => bar.append(chip(l, String(cur) === String(v), () => { set(String(cur) === String(v) ? '' : String(v)); X.render(); })));
    return bar;
  };
  function select(label, options, cur, set) {
    const s = el('select', 'gs-inp gd-sel'); s.setAttribute('aria-label', label);
    options.forEach(([v, l]) => { const o = el('option', '', l); o.value = v; s.append(o); });
    s.value = cur; s.addEventListener('change', () => { set(s.value); X.render(); });
    return s;
  }
  // Suchfeld: tippt nur die Ergebnisliste neu (die Tastatur bleibt offen)
  function searchBox(val, ph, fn) {
    const i = el('input', 'gs-search'); i.type = 'search'; i.placeholder = ph; i.value = val; i.setAttribute('aria-label', ph); i.autocomplete = 'off';
    i.addEventListener('input', () => fn(i.value));
    return i;
  }
  const more = (n, total, fn) => { const b = el('button', 'gs-add gd-more', 'Mehr anzeigen (' + (total - n) + ')'); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const badge = (t, cls) => el('span', 'gd-badge ' + (cls || ''), t);

  // ---------- Navigation ----------
  function open(v) { S.stack.push({ view: S.view, y: window.scrollY }); S.view = v; S.ref = 1; X.render(); window.scrollTo(0, 0); }
  function back() { const e = S.stack.pop(); S.view = e ? e.view : null; X.render(); if (e) window.scrollTo(0, e.y); }
  const openChar = (id, tab) => open({ k: 'char', id, tab });
  function backBar(root) { if (!S.stack.length && !S.view) return; const b = el('button', 'gs-chip gd-back', '← Zurück'); b.type = 'button'; b.addEventListener('click', back); root.append(b); }
  function reset() { S.view = null; S.stack = []; }

  // ---------- Team-Karte (Best Teams, Figurenseite) ----------
  function teamCard(t, o) {
    const n = t.members.filter(m => o[m]).length, c = el('div', 'gh-card glass gd-team'), top = el('div', 'gh-team-top');
    top.append(el('b', '', t.name), el('small', '', n + '/4 da')); c.append(top);
    const meta = el('div', 'gd-teammeta');
    if (t.rating) meta.append(badge(t.rating, tierCls(t.rating))); if (t.archetype) meta.append(el('span', 'gh-arch', t.archetype));
    c.append(meta);
    const row = el('div', 'gd-slots');
    t.members.forEach(s => { const w = btn('gh-slot gh-slotbtn', () => openChar(s), X.byId[s] ? X.byId[s].name : s); const p = cpic(s, 'gh-md'); if (!o[s]) p.classList.add('wish'); w.append(p, el('small', '', X.byId[s] ? X.byId[s].name : s)); row.append(w); });
    c.append(row);
    if (t.hint) c.append(el('p', 'gh-note', t.hint));
    const b = el('button', 'gs-primary', 'Als Wunsch-Team übernehmen'); b.type = 'button'; b.style.marginTop = '8px'; b.addEventListener('click', () => X.adopt(t, b)); c.append(b);
    return c;
  }

  // ---------- Waffen-/Set-Zeilen (Build-Tab) ----------
  function passiveText(w, r) {
    if (!w || !w.pTpl) return '';
    const vals = (w.pVals && w.pVals[Math.min((w.pVals.length || 1), r) - 1]) || [];
    return txt(w.pTpl.replace(/\{(\d+)\}/g, (m, i) => vals[i] != null ? txt(vals[i]) : m));
  }
  const wStats = w => [w.atk != null ? 'ANG ' + num(w.atk) : '', w.sub ? subVal(w.sub, w.subVal) : ''].filter(Boolean).join(' · ');
  function weaponRow(id, rank) {
    const w = wMap[id], mw = X.wById[id], row = el('div', 'gd-wrow');
    const rk = el('span', 'gd-rank' + (rank === 1 ? ' top' : ''), String(rank)); rk.title = rank === 1 ? 'Best in slot' : 'Platz ' + rank;
    const head = btn('gd-wrow-h', () => w && open({ k: 'weapon', id }), w ? w.n : (mw && mw.n) || id);
    head.append(rk, sqpic((w && w.i) || (mw && mw.i), '⚔', 'gh-md'));
    const t = el('span', 'gd-wrow-t'); t.append(el('b', '', (w && w.n) || (mw && mw.n) || id));
    const r = (w && w.r) || (mw && mw.r) || 0;
    t.append(el('small', '', [r ? stars(r) : '', w ? wStats(w) : ''].filter(Boolean).join(' · ')));
    if (rank === 1) t.append(badge('Best in slot', 'top'));
    head.append(t); row.append(head);
    const p = w && passiveText(w, 1);
    if (p) { const d = el('details', 'gd-det'), s = el('summary', '', w.pName || 'Passiv'); d.append(s, pre(p)); row.append(d); }
    return row;
  }
  function setRow(so, rank) {
    const row = el('div', 'gd-wrow'), ps = so.s.map(x => sMap[x]), first = ps[0] || X.sById[so.s[0]];
    const head = btn('gd-wrow-h', () => { if (ps[0]) open({ k: 'set', id: so.s[0] }); }, so.s.map(X.sName).join(' + '));
    head.append(el('span', 'gd-rank' + (rank === 1 ? ' top' : ''), String(rank)), sqpic(first && first.i, '✦', 'gh-md'));
    const t = el('span', 'gd-wrow-t'); t.append(el('b', '', so.s.map(x => (sMap[x] && sMap[x].n) || X.sName(x)).join(' + ')), el('small', '', PIECES_L[so.p] || so.p));
    head.append(t); row.append(head);
    ps.forEach((s, i) => { if (!s) return; const d = el('details', 'gd-det'); d.append(el('summary', '', s.n + ' – Boni')); if (s.b2) d.append(pre('2er: ' + s.b2)); if (s.b4) d.append(pre('4er: ' + s.b4)); row.append(d); });
    return row;
  }
  const tags = (arr, ordered) => { const w = el('div', 'gh-tags'); (arr || []).forEach((x, i) => w.append(el('span', 'gh-tag', (ordered ? (i + 1) + '. ' : '') + X.sl(x)))); return w; };

  function buildTab(box, e) {
    const m = e.m, b = m && m.build;
    if (!b) { box.append(el('p', 'gs-hint', 'Zu dieser Figur gibt es noch keine Build-Daten.')); return; }
    if (m.note) box.append(el('p', 'gh-note', m.note));
    const o = om()[e.id]; if (o && o.sc) box.append(X.compare(m, o.sc));
    if ((b.weapon || []).length) { sect(box, 'Waffen-Rangliste'); b.weapon.forEach((id, i) => box.append(weaponRow(id, i + 1))); }
    if ((b.sets || []).length) { sect(box, 'Artefakt-Sets'); b.sets.forEach((so, i) => box.append(setRow(so, i + 1))); }
    if (b.main) {
      sect(box, 'Hauptwerte');
      ['sands', 'goblet', 'circlet'].forEach(s => { if ((b.main[s] || []).length) { const r = el('div', 'gh-kv'); r.append(el('b', '', SLOT_MAIN[s]), tags(b.main[s])); box.append(r); } });
      const f = el('div', 'gh-kv'); f.append(el('b', '', 'Blume / Feder'), el('span', 'gh-sub', 'immer LP / ANG')); box.append(f);
    }
    if ((b.subs || []).length) { sect(box, 'Substat-Reihenfolge'); box.append(tags(b.subs, true)); }
    if ((b.talents || []).length) {
      const tn = k => { const t = e.it && e.it.talents && e.it.talents[k]; return (TALK[k] || k) + (t && t.n ? ' (' + txt(t.n) + ')' : ''); };
      sect(box, 'Talent-Priorität'); box.append(el('p', 'gh-note', b.talents.map(tn).join(' → ')));
    }
    const gl = Object.entries(b.goals || {});
    if (gl.length) { sect(box, 'Ziele'); gl.forEach(([k, v]) => box.append(el('p', 'gh-note', ({ er: 'Aufladung', em: 'Elementarkunde', cr: 'Krit-Rate', cd: 'Krit-Schaden' }[k] || k) + ': ' + v))); }
  }

  const MAT_ORDER = k => parseInt(String(k).replace(/\D/g, ''), 10) || 0;
  function matBlock(box, title, obj, labelFn) {
    if (!obj) return; const keys = Object.keys(obj).sort((a, b) => MAT_ORDER(a) - MAT_ORDER(b)); if (!keys.length) return;
    sect(box, title);
    keys.forEach(k => { const r = el('div', 'gh-kv'); r.append(el('b', '', labelFn(k))); const g = el('div', 'gh-tags'); (obj[k] || []).forEach(x => g.append(el('span', 'gh-tag', txt(x.n) + ' ×' + num(x.c)))); r.append(g); box.append(r); });
  }
  const ASC_LV = [20, 40, 50, 60, 70, 80];

  // ---------- Figurenseite ----------
  function charPage(root, v) {
    const e = ent(v.id); if (!e) { root.append(el('p', 'gs-hint', 'Figur nicht gefunden.')); return; }
    backBar(root);
    const it = e.it, m = e.m, o = om()[e.id];
    const wrap = el('div', 'gd-char'), side = el('aside', 'gd-side glass gh-el-' + (e.el || 'x'));
    const ico = (it && it.i) || X.iconName(e.id), spl = (it && it.splash) || (ico ? ico.replace('UI_AvatarIcon_', 'UI_Gacha_AvatarImg_') : '');
    const sp = sqpic(spl || ico, (e.name || '?').slice(0, 1), 'gd-splash gh-el-' + (e.el || 'x'), spl && ico ? ico : ''); side.append(sp);
    const h = el('div', 'gd-name'); h.append(el('h3', '', e.name)); if (it && it.title) h.append(el('small', '', txt(it.title))); side.append(h);
    const tg = el('div', 'gh-tags');
    if (e.rar) tg.append(el('span', 'gh-tag gd-star', stars(e.rar)));
    tg.append(el('span', 'gh-tag gd-el', EL_LABEL[e.el] || (it && it.el) || '?'));
    if (e.wt) tg.append(el('span', 'gh-tag', e.wt));
    if (m.role && X.ROLE[m.role]) tg.append(el('span', 'gh-tag', X.ROLE[m.role]));
    if (e.region) tg.append(el('span', 'gh-tag', e.region));
    side.append(tg);
    if (e.tier) { const t = el('p', 'gd-tierline'); t.append(el('span', '', 'Tier '), badge(e.tier, tierCls(e.tier))); if (m.tierAlt && m.tierAlt.length) t.append(el('small', '', ' (auch ' + m.tierAlt.join(', ') + ')')); side.append(t); }
    if (it && it.stats90) {
      const s = it.stats90, g = el('div', 'gh-statrow');
      [['LP', s.hp], ['ANG', s.atk], ['VER', s.def]].forEach(([k, val]) => { if (val != null) { const b = el('div', 'gh-stat'); b.append(el('small', k + ' Lv90'), el('b', '', num(val))); g.append(b); } });
      if (it.subStat && s.sub != null) { const b = el('div', 'gh-stat'); b.append(el('small', txt(it.subStat)), el('b', '', isFlat(it.subStat) ? num(s.sub) : num(s.sub * 100, 1) + ' %')); g.append(b); }
      side.append(g);
    }
    side.append(el('p', 'gh-mine' + (o ? '' : ' wish'), o ? 'Im Besitz: Lv ' + o.lv + ' · C' + o.c + (o.t && o.t.length ? ' · Talente ' + o.t.join('/') : '') : 'Hast du noch nicht.'));
    if (it && it.desc) side.append(pre(it.desc, 'gd-desc'));
    const gbt = gbOf(e);
    if (gbt.length) { const t = el('p', 'gd-tierline'); t.append(el('span', '', 'genshin-build: ')); gbt.sort((x, y) => GB_ORDER.indexOf(x[0]) - GB_ORDER.indexOf(y[0])).forEach(([r, v]) => { t.append(el('small', '', (GB_ROLE[r] || r) + ' '), badge(v.tier + (v.c ? ' · ' + v.c : ''), tierCls(v.tier))); }); side.append(t); }
    const facts = it ? [['Zugehörigkeit', it.affil], ['Geburtstag', it.bday], ['Version', it.version]].filter(x => x[1]) : [];
    if (facts.length) { const f = el('p', 'gd-facts'); f.textContent = facts.map(x => x[0] + ': ' + txt(x[1])).join(' · '); side.append(f); }
    wrap.append(side);

    const main = el('div', 'gd-main');
    const teams = X.meta ? X.meta.teams.filter(t => t.members.includes(e.id)) : [];
    const tabs = [];
    if (m.build) tabs.push(['build', 'Build']);
    if (teams.length) tabs.push(['teams', 'Best Teams (' + teams.length + ')']);
    if (it && it.talents && Object.keys(it.talents).length) tabs.push(['talents', 'Talente']);
    if (it && it.cons && it.cons.length) tabs.push(['cons', 'Konstellationen']);
    if (it && (it.talentMats || it.ascMats)) tabs.push(['mats', 'Material']);
    const cur = (tabs.find(t => t[0] === v.tab) || tabs[0] || [''])[0];
    const bar = el('div', 'gs-chips gd-tabs');
    tabs.forEach(([k, l]) => bar.append(chip(l, k === cur, () => { v.tab = k; X.render(); })));
    main.append(bar);
    const box = el('div', 'gd-tabbody');
    if (!tabs.length) box.append(el('p', 'gs-hint', 'Zu dieser Figur gibt es noch keine Daten.'));
    else if (cur === 'build') buildTab(box, e);
    else if (cur === 'teams') { const o2 = om(); teams.forEach(t => box.append(teamCard(t, o2))); }
    else if (cur === 'talents') {
      Object.keys(it.talents).forEach(k => { const t = it.talents[k], c = el('div', 'gh-card glass'); if (!t) return;
        const label = TALK[k] || (/^passive/.test(k) ? 'Passiv-Talent' : k);
        c.append(el('small', 'gh-sub', label), el('b', '', txt(t.n))); if (t.d) c.append(pre(t.d)); box.append(c); });
    } else if (cur === 'cons') {
      it.cons.forEach((t, i) => { const c = el('div', 'gh-card glass'); c.append(el('small', 'gh-sub', 'Konstellation C' + (i + 1)), el('b', '', txt(t.n))); if (t.d) c.append(pre(t.d)); box.append(c); });
    } else if (cur === 'mats') {
      matBlock(box, 'Aufstieg', it.ascMats, k => 'Aufstieg ' + MAT_ORDER(k) + (ASC_LV[MAT_ORDER(k) - 1] ? ' (bis Lv ' + ASC_LV[MAT_ORDER(k) - 1] + ')' : ''));
      matBlock(box, 'Talente', it.talentMats, k => 'Talent auf Stufe ' + MAT_ORDER(k));
      if (!box.children.length) box.append(el('p', 'gs-hint', 'Keine Materialdaten.'));
    }
    main.append(box); wrap.append(main); root.append(wrap);
  }

  // ---------- Figuren-Raster (Builds und Datenbank) ----------
  function charGrid(root, mode) {
    const f = S.cf, all = entities(), o = om();
    const els = Object.keys(EL_LABEL).filter(k => all.some(e => e.el === k)).map(k => [k, EL_LABEL[k]]);
    const wts = Object.values(WK_LABEL).filter(w => all.some(e => e.wt === w)).map(w => [w, w]);
    const regs = [...new Set(all.map(e => e.region).filter(Boolean))].sort(cmp);
    root.append(searchBox(f.q, 'Figur suchen', val => { f.q = val; f.n = 60; fill(); }));
    const bar = el('div', 'gd-filters'); bar.append(chips(els, f.el, v => { f.el = v; f.n = 60; }, 'Alle Elemente'), chips(wts, f.wt, v => { f.wt = v; f.n = 60; }, 'Alle Waffen'));
    const row = el('div', 'gd-selrow');
    row.append(chips([['5', '5★'], ['4', '4★']], f.rar, v => { f.rar = v; f.n = 60; }, 'Alle Seltenheiten'));
    if (regs.length) row.append(select('Region', [['', 'Alle Regionen'], ...regs.map(r => [r, r])], f.region, v => { f.region = v; f.n = 60; }));
    row.append(select('Sortierung', [['new', 'Neueste'], ['az', 'A–Z'], ['rar', 'Seltenheit']], f.sort, v => { f.sort = v; }));
    bar.append(row); root.append(bar);
    const box = el('div', 'gd-grid gd-cgrid'); root.append(box);
    const cnt = el('p', 'gs-hint'); root.append(cnt);
    const moreBox = el('div'); root.append(moreBox);
    function fill() {
      const q = f.q.trim().toLowerCase();
      let list = all.filter(e => (!f.el || e.el === f.el) && (!f.wt || e.wt === f.wt) && (!f.rar || e.rar === +f.rar) && (!f.region || e.region === f.region) && (!q || e.name.toLowerCase().includes(q)));
      list.sort((a, b) => f.sort === 'az' ? cmp(a.name, b.name) : f.sort === 'rar' ? (b.rar - a.rar) || cmp(a.name, b.name) : (b.ver - a.ver) || cmp(a.name, b.name));
      box.textContent = ''; moreBox.textContent = '';
      list.slice(0, f.n).forEach(e => {
        const c = btn('gd-card gh-el-' + (e.el || 'x'), () => openChar(e.id, mode === 'build' ? 'build' : 'talents'), e.name);
        const p = cpic(e.id, 'gh-md'); c.append(p, el('b', '', e.name));
        const sub = el('small', '', [stars(e.rar), EL_LABEL[e.el] || ''].filter(Boolean).join(' · ')); c.append(sub);
        const bd = el('span', 'gd-badges'); if (e.tier) bd.append(badge(e.tier, tierCls(e.tier))); if (o[e.id]) bd.append(badge('✓ im Besitz', 'own')); c.append(bd);
        box.append(c);
      });
      cnt.textContent = list.length ? list.length + ' Figuren' : 'Keine Figur gefunden.';
      if (list.length > f.n) moreBox.append(more(f.n, list.length, () => { f.n += 60; fill(); }));
    }
    fill();
  }

  // ---------- Waffen ----------
  function weaponList(root) {
    const f = S.wf, o = om(), all = items.weapons;
    const types = Object.entries(WT_LABEL).filter(([k]) => all.some(w => w.t === k));
    const subs = [...new Set(all.map(w => w.sub).filter(Boolean))].sort(cmp);
    const rb = r => r >= 5 ? '5' : r === 4 ? '4' : r === 3 ? '3' : '2';
    root.append(searchBox(f.q, 'Waffe suchen', val => { f.q = val; f.n = 60; fill(); }));
    const bar = el('div', 'gd-filters'); bar.append(chips([['5', '5★'], ['4', '4★'], ['3', '3★'], ['2', '≤2★']], f.rar, v => { f.rar = v; f.n = 60; }, 'Alle Seltenheiten'), chips(types.map(([k, l]) => [k, l]), f.t, v => { f.t = v; f.n = 60; }, 'Alle Typen'));
    const row = el('div', 'gd-selrow'); row.append(select('Substat', [['', 'Alle Substats'], ...subs.map(s => [s, s])], f.sub, v => { f.sub = v; f.n = 60; }), select('Sortierung', [['az', 'A–Z'], ['atk', 'Basis-ANG'], ['rar', 'Seltenheit']], f.sort, v => { f.sort = v; }));
    bar.append(row); root.append(bar);
    const box = el('div', 'gd-grid gd-wgrid'), cnt = el('p', 'gs-hint'), moreBox = el('div'); root.append(box, cnt, moreBox);
    function fill() {
      const q = f.q.trim().toLowerCase();
      const list = all.filter(w => (!f.rar || rb(w.r) === f.rar) && (!f.t || w.t === f.t) && (!f.sub || w.sub === f.sub) && (!q || w.n.toLowerCase().includes(q)));
      list.sort((a, b) => f.sort === 'atk' ? (b.atk || 0) - (a.atk || 0) || cmp(a.n, b.n) : f.sort === 'rar' ? (b.r - a.r) || cmp(a.n, b.n) : cmp(a.n, b.n));
      box.textContent = ''; moreBox.textContent = '';
      list.slice(0, f.n).forEach(w => {
        const c = btn('gd-card gd-wcard', () => open({ k: 'weapon', id: w.id }), w.n);
        c.append(sqpic(w.i, '⚔', 'gh-md'), el('b', '', txt(w.n)), el('small', '', stars(w.r) + ' · ' + (WT_LABEL[w.t] || '')), el('small', 'gd-dim', wStats(w)));
        box.append(c);
      });
      cnt.textContent = list.length ? list.length + ' Waffen' : 'Keine Waffe gefunden.';
      if (list.length > f.n) moreBox.append(more(f.n, list.length, () => { f.n += 60; fill(); }));
    }
    fill();
  }
  const usedBy = (box, ids) => {
    sect(box, 'Genutzt von (' + ids.length + ')');
    if (!ids.length) { box.append(el('p', 'gs-hint', 'Keine Figur in den Build-Daten.')); return; }
    const o = om(), g = el('div', 'gd-used');
    ids.forEach(([id, rank]) => { const b = btn('gh-slot gh-slotbtn', () => openChar(id, 'build'), X.byId[id] ? X.byId[id].name : id); const p = cpic(id, 'gh-md'); if (!o[id]) p.classList.add('wish'); b.append(p, el('small', '', X.byId[id] ? X.byId[id].name : id)); if (rank) b.append(badge('Platz ' + rank)); g.append(b); });
    box.append(g);
  };
  function weaponPage(root, v) {
    const w = wMap[v.id]; if (!w) { backBar(root); root.append(el('p', 'gs-hint', 'Waffe nicht gefunden.')); return; }
    backBar(root);
    const c = el('div', 'gh-card glass gd-detail'), h = el('div', 'gd-dhead');
    h.append(sqpic(w.i, '⚔', 'gd-xl'));
    const t = el('div', 'gd-dtitle'); t.append(el('h3', '', txt(w.n)), el('small', '', stars(w.r) + ' · ' + (WT_LABEL[w.t] || ''))); h.append(t); c.append(h);
    const g = el('div', 'gh-statrow');
    if (w.atk != null) { const b = el('div', 'gh-stat'); b.append(el('small', 'Basis-ANG Lv90'), el('b', '', num(w.atk))); g.append(b); }
    if (w.sub && w.subVal != null) { const b = el('div', 'gh-stat'); b.append(el('small', w.sub), el('b', '', isFlat(w.sub) ? num(w.subVal) : num(w.subVal * 100, 1) + ' %')); g.append(b); }
    if (g.children.length) c.append(g);
    if (w.pTpl && w.pVals && w.pVals.length) {
      sect(c, 'Passiv' + (w.pName ? ': ' + txt(w.pName) : ''));
      const rb = el('div', 'gs-chips'); for (let r = 1; r <= w.pVals.length && r <= 5; r++) rb.append(chip('R' + r, S.ref === r, () => { S.ref = r; X.render(); }));
      c.append(rb, pre(passiveText(w, S.ref)));
    }
    if (w.desc) c.append(pre(w.desc, 'gd-desc'));
    if (w.story) { const d = el('details', 'gd-det'); d.append(el('summary', '', 'Geschichte'), pre(w.story)); c.append(d); }
    const ids = []; Object.keys(X.byId).forEach(id => { const m = X.mc(id), i = m && m.build && (m.build.weapon || []).indexOf(w.id); if (i != null && i >= 0) ids.push([id, i + 1]); });
    ids.sort((a, b) => a[1] - b[1] || cmp(X.byId[a[0]].name, X.byId[b[0]].name));
    usedBy(c, ids);
    if (w.mats) matBlock(c, 'Aufstiegsmaterial', w.mats, k => 'Aufstieg ' + MAT_ORDER(k) + (ASC_LV[MAT_ORDER(k) - 1] ? ' (bis Lv ' + ASC_LV[MAT_ORDER(k) - 1] + ')' : ''));
    root.append(c);
  }

  // ---------- Artefakte ----------
  const maxRar = s => Array.isArray(s.rar) ? Math.max(...s.rar) : (s.rar || 0);
  function setList(root) {
    const f = S.af, all = items.sets;
    root.append(searchBox(f.q, 'Artefakt-Set suchen', val => { f.q = val; fill(); }));
    root.append(el('div', 'gd-filters')); root.lastChild.append(chips([['5', '5★'], ['4', '4★'], ['3', '≤3★']], f.rar, v => { f.rar = v; }, 'Alle Seltenheiten'));
    const box = el('div', 'gd-grid gd-wgrid'), cnt = el('p', 'gs-hint'); root.append(box, cnt);
    function fill() {
      const q = f.q.trim().toLowerCase();
      const list = all.filter(s => (!f.rar || (f.rar === '3' ? maxRar(s) <= 3 : maxRar(s) === +f.rar)) && (!q || s.n.toLowerCase().includes(q))).sort((a, b) => maxRar(b) - maxRar(a) || cmp(a.n, b.n));
      box.textContent = '';
      list.forEach(s => {
        const c = btn('gd-card gd-wcard', () => open({ k: 'set', id: s.id }), s.n);
        c.append(sqpic(s.i, '✦', 'gh-md'), el('b', '', txt(s.n)), el('small', '', stars(maxRar(s)))); box.append(c);
      });
      cnt.textContent = list.length ? list.length + ' Sets' : 'Kein Set gefunden.';
    }
    fill();
  }
  function setPage(root, v) {
    const s = sMap[v.id]; backBar(root); if (!s) { root.append(el('p', 'gs-hint', 'Set nicht gefunden.')); return; }
    const c = el('div', 'gh-card glass gd-detail'), h = el('div', 'gd-dhead');
    h.append(sqpic(s.i, '✦', 'gd-xl'));
    const t = el('div', 'gd-dtitle'); t.append(el('h3', '', txt(s.n)), el('small', '', stars(maxRar(s)))); h.append(t); c.append(h);
    sect(c, 'Set-Boni'); if (s.b2) c.append(pre('2er-Bonus: ' + s.b2)); if (s.b4) c.append(pre('4er-Bonus: ' + s.b4));
    const ps = SLOT_ORDER.filter(k => s.pieces && s.pieces[k]);
    if (ps.length) {
      sect(c, 'Teile');
      ps.forEach(k => { const p = s.pieces[k], r = el('div', 'gd-piece'); r.append(sqpic(p.i, '✦', 'gh-md'));
        const x = el('div', 'gd-piece-t'); x.append(el('b', '', txt(p.n)), el('small', '', SLOT_L[k] || p.type || ''));
        if (p.desc) x.append(pre(p.desc, 'gd-dim')); if (p.story) { const d = el('details', 'gd-det'); d.append(el('summary', '', 'Geschichte'), pre(p.story)); x.append(d); }
        r.append(x); c.append(r); });
    }
    const ids = []; Object.keys(X.byId).forEach(id => { const m = X.mc(id), i = m && m.build && (m.build.sets || []).findIndex(so => so.s.includes(s.id)); if (i != null && i >= 0) ids.push([id, i + 1]); });
    ids.sort((a, b) => a[1] - b[1] || cmp(X.byId[a[0]].name, X.byId[b[0]].name));
    usedBy(c, ids);
    root.append(c);
  }

  // ---------- Tierliste (zwei Quellen: game8 und genshin-build.com mit T0–T5 je Rolle) ----------
  const GB_ROLE = { onfield: 'On-Field', damage_support: 'Sub-DPS', support: 'Support' };
  const GB_ABBR = { onfield: 'On', damage_support: 'Sub', support: 'Sup' };
  const GB_ORDER = ['onfield', 'damage_support', 'support'];
  const gbOf = e => (e.m && e.m.tiers && typeof e.m.tiers === 'object') ? Object.entries(e.m.tiers).filter(([, v]) => v && v.tier) : [];
  function tierList(root) {
    const meta = X.meta; if (!meta) { root.append(el('p', 'gs-hint', 'Die Tierliste konnte nicht geladen werden.')); return; }
    const f = S.tf, o = om(), all = entities();
    const hasGb = all.some(e => gbOf(e).length), gb = f.src === 'gb' && hasGb;
    if (hasGb) {
      const sb = el('div', 'gs-chips gd-src');
      [['game8', 'game8'], ['gb', 'genshin-build (T0–T5)']].forEach(([k, l]) => sb.append(chip(l, f.src === k, () => { f.src = k; f.role = ''; X.render(); })));
      root.append(sb);
    }
    const ts = meta.tierSource || {};
    root.append(el('p', 'gs-hint', gb
      ? 'Quelle: ' + (ts.src || 'genshin-build.com') + ', Patch ' + (ts.patch || meta.patch) + '. T0 = stärkste, T5 = schwächste Stufe, je Rolle. Die C-Angabe unter dem Namen ist die Konstellation, für die die Stufe gilt.'
      : 'Stand: Patch ' + meta.patch + ', ' + String(meta.date || '').split('-').reverse().join('.') + (meta.source ? ' · ' + meta.source : '') + '. Tierlisten sind Meinungen – nimm sie als Anhaltspunkt.'));
    const roles = gb ? GB_ORDER.filter(r => all.some(e => gbOf(e).some(([k]) => k === r)))
      : [...new Set(all.map(e => e.role).filter(Boolean))].sort((x, y) => (ROLE_ORDER.indexOf(x) < 0 ? 9 : ROLE_ORDER.indexOf(x)) - (ROLE_ORDER.indexOf(y) < 0 ? 9 : ROLE_ORDER.indexOf(y)));
    const bar = el('div', 'gs-chips');
    bar.append(chip('Alle', !f.role, () => { f.role = ''; X.render(); }));
    roles.forEach(r => bar.append(chip(gb ? GB_ROLE[r] : (X.ROLE[r] || r), f.role === r, () => { f.role = f.role === r ? '' : r; X.render(); })));
    bar.append(chip('Nur meine', f.mine, () => { f.mine = !f.mine; X.render(); }));
    root.append(bar);
    // Einträge: game8 = eine Wertung je Figur; genshin-build = je Rolle (ohne Rollenfilter nur die beste Rolle der Figur)
    let rows = [];
    if (gb) all.forEach(e => {
      let g = gbOf(e).map(([role, v]) => ({ e, tier: v.tier, role, c: v.c, tags: v.tags || [] }));
      if (f.role) g = g.filter(x => x.role === f.role); else g.sort((x, y) => tierRank(x.tier) - tierRank(y.tier)), g = g.slice(0, 1);
      rows.push(...g);
    });
    else all.filter(e => !f.role || e.role === f.role).forEach(e => rows.push({ e, tier: e.tier || '' }));
    rows = rows.filter(x => !f.mine || o[x.e.id]);
    const order = gb ? TIER_ORDER.filter(t => /^T/.test(t))
      : (Array.isArray(meta.tiers) && meta.tiers.length ? meta.tiers : [...new Set(all.map(e => e.tier).filter(Boolean))].sort((x, y) => tierRank(x) - tierRank(y) || cmp(x, y)));
    const known = new Set(order); const extra = gb ? [...new Set(rows.map(x => x.tier))].filter(t => t && !known.has(t)).sort(cmp) : [];
    const cols = el('div', 'gd-tcols');
    [...order, ...extra, ...(gb ? [] : [''])].forEach(t => {
      const list = rows.filter(x => (x.tier || '') === t).sort((x, y) => y.e.rar - x.e.rar || cmp(x.e.name, y.e.name));
      if (!list.length) return;
      const col = el('div', 'gd-tcol glass'), head = el('div', 'gd-tcol-h ' + (t ? tierCls(t) : 'gh-t-x'), t || 'ohne Wertung');
      const g = el('div', 'gd-tcol-g');
      list.forEach(x => {
        const e = x.e, b = btn('gh-tc gh-el-' + (e.el || 'x'), () => openChar(e.id, 'build'), e.name);
        const p = cpic(e.id, 'gh-md'); if (!o[e.id]) p.classList.add('wish');
        b.append(p, el('small', '', e.name));
        if (gb) { const cap = [f.role ? '' : GB_ABBR[x.role], x.c].filter(Boolean).join(' · '); if (cap) b.append(el('small', 'gd-cap', cap)); b.title = GB_ROLE[x.role] + (x.tags.length ? ' · ' + x.tags.join(', ') : ''); }
        g.append(b);
      });
      col.append(head, g); cols.append(col);
    });
    root.append(cols);
    if (!cols.children.length) root.append(el('p', 'gs-hint', 'Hier ist nichts für diese Auswahl.'));
    root.append(el('p', 'gs-hint', 'Abgedunkelt = hast du noch nicht.'));
  }

  // ---------- Best Teams ----------
  function curatedTeams(root) {
    const meta = X.meta; if (!meta) { root.append(el('p', 'gs-hint', 'Die Teams konnten nicht geladen werden.')); return; }
    const f = S.bf, o = om(), teams = meta.teams;
    const archs = [...new Set(teams.map(t => t.archetype).filter(Boolean))].sort(cmp);
    const ratings = [...new Set(teams.map(t => t.rating).filter(Boolean))].sort((a, b) => tierRank(a) - tierRank(b));
    const els = Object.keys(EL_LABEL).filter(k => teams.some(t => t.members.some(m => X.byId[m] && X.byId[m].el === k))).map(k => [k, EL_LABEL[k]]);
    root.append(searchBox(f.q, 'Team oder Figur suchen', val => { f.q = val; f.n = 24; fill(); }));
    const bar = el('div', 'gd-filters');
    bar.append(chips(ratings.map(r => [r, r]), f.rating, v => { f.rating = v; f.n = 24; }, 'Alle Ratings'), chips(els, f.el, v => { f.el = v; f.n = 24; }, 'Alle Elemente'));
    const row = el('div', 'gd-selrow'); row.append(select('Archetyp / Reaktion', [['', 'Alle Archetypen'], ...archs.map(a => [a, a])], f.arch, v => { f.arch = v; f.n = 24; }));
    row.append(chip('Mind. 3 von 4 da', f.mine, () => { f.mine = !f.mine; f.n = 24; X.render(); }));
    bar.append(row); root.append(bar);
    const box = el('div', 'gd-teams'), cnt = el('p', 'gs-hint'), moreBox = el('div'); root.append(box, cnt, moreBox);
    function fill() {
      const q = f.q.trim().toLowerCase();
      const list = teams.map(t => ({ t, n: t.members.filter(m => o[m]).length })).filter(({ t, n }) =>
        (!f.rating || t.rating === f.rating) && (!f.arch || t.archetype === f.arch) && (!f.mine || n >= 3) &&
        (!f.el || t.members.some(m => X.byId[m] && X.byId[m].el === f.el)) &&
        (!q || (t.name || '').toLowerCase().includes(q) || t.members.some(m => ((X.byId[m] && X.byId[m].name) || m).toLowerCase().includes(q))));
      list.sort((a, b) => tierRank(a.t.rating) - tierRank(b.t.rating) || b.n - a.n);
      box.textContent = ''; moreBox.textContent = '';
      list.slice(0, f.n).forEach(x => box.append(teamCard(x.t, o)));
      cnt.textContent = list.length ? list.length + ' Teams' : 'Kein Team gefunden.';
      if (list.length > f.n) moreBox.append(more(f.n, list.length, () => { f.n += 24; fill(); }));
    }
    fill();
  }

  // ---------- Pro-Teams (genshin-build.com, Feld teamsPro in meta.json) ----------
  const rxName = r => String(r || '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  function proTeams(root) {
    const f = S.bf, o = om(), all = X.meta.teamsPro || [];
    const nm = id => (X.byId[id] && X.byId[id].name) || id;
    const rxs = [...new Set(all.flatMap(t => (t.reactions || []).map(rxName)).filter(Boolean))].sort(cmp);
    const els = Object.keys(EL_LABEL).filter(k => all.some(t => X.byId[t.main] && X.byId[t.main].el === k)).map(k => [k, EL_LABEL[k]]);
    root.append(searchBox(f.q, 'Team oder Figur suchen', val => { f.q = val; f.pn = 24; fill(); }));
    const bar = el('div', 'gd-filters'); bar.append(chips(els, f.el, v => { f.el = v; f.pn = 24; }, 'Alle Elemente'));
    const row = el('div', 'gd-selrow'); row.append(select('Reaktion', [['', 'Alle Reaktionen'], ...rxs.map(r => [r, r])], f.rx, v => { f.rx = v; f.pn = 24; }));
    row.append(chip('Mind. 3 von 4 da', f.mine, () => { f.mine = !f.mine; f.pn = 24; X.render(); }));
    bar.append(row); root.append(bar);
    const box = el('div', 'gd-teams'), cnt = el('p', 'gs-hint'), moreBox = el('div'); root.append(box, cnt, moreBox);
    function card(t) {
      const mem = t.slots.map(s => s.char), n = mem.filter(m => o[m]).length, c = el('div', 'gh-card glass gd-team'), top = el('div', 'gh-team-top');
      top.append(el('b', '', t.name), el('small', '', n + '/' + mem.length + ' da')); c.append(top);
      const tg = el('div', 'gd-teammeta'); (t.reactions || []).map(rxName).filter(Boolean).forEach(r => tg.append(badge(r))); if (t.resonance) tg.append(el('span', 'gh-arch', t.resonance)); c.append(tg);
      const rowS = el('div', 'gd-slots');
      t.slots.forEach(s => {
        const w = btn('gh-slot gh-slotbtn', () => openChar(s.char), nm(s.char)); const p = cpic(s.char, 'gh-md'); if (!o[s.char]) p.classList.add('wish');
        w.append(p, el('small', '', nm(s.char))); if (s.role) w.append(el('small', 'gd-cap', s.role)); rowS.append(w);
      });
      c.append(rowS);
      const alts = t.slots.filter(s => (s.alts || []).length).map(s => nm(s.char) + ' → ' + s.alts.map(nm).join(', '));
      if (alts.length) c.append(el('p', 'gh-note', 'Alternativen: ' + alts.join(' · ')));
      if (mem.every(m => X.byId[m])) {
        const b = el('button', 'gs-primary', 'Als Wunsch-Team übernehmen'); b.type = 'button'; b.style.marginTop = '8px';
        b.addEventListener('click', () => X.adopt({ id: t.id, name: t.name, members: mem, archetype: (t.reactions || []).map(rxName).filter(Boolean).join(', ') }, b)); c.append(b);
      }
      return c;
    }
    function fill() {
      const q = f.q.trim().toLowerCase();
      const list = all.filter(t => {
        const mem = t.slots.map(s => s.char), n = mem.filter(m => o[m]).length;
        return (!f.el || (X.byId[t.main] && X.byId[t.main].el === f.el)) && (!f.rx || (t.reactions || []).map(rxName).includes(f.rx)) && (!f.mine || n >= Math.min(3, mem.length)) &&
          (!q || (t.name || '').toLowerCase().includes(q) || mem.some(m => nm(m).toLowerCase().includes(q)));
      });
      box.textContent = ''; moreBox.textContent = '';
      list.slice(0, f.pn).forEach(t => box.append(card(t)));
      cnt.textContent = list.length ? list.length + ' Teams' : 'Kein Team gefunden.';
      if (list.length > f.pn) moreBox.append(more(f.pn, list.length, () => { f.pn += 24; fill(); }));
    }
    fill();
  }
  function bestTeams(root) {
    const meta = X.meta, hasPro = meta && Array.isArray(meta.teamsPro) && meta.teamsPro.length;
    if (hasPro) {
      const sb = el('div', 'gs-chips gd-src');
      [['curated', 'Kuratiert'], ['pro', 'Pro-Teams (genshin-build)']].forEach(([k, l]) => sb.append(chip(l, S.bf.mode === k, () => { S.bf.mode = k; X.render(); })));
      root.append(sb);
    }
    if (hasPro && S.bf.mode === 'pro') proTeams(root); else curatedTeams(root);
  }

  // ---------- Tools: Aufstiegs-Rechner (aus den Materialdaten) ----------
  function sumMats(parts) {
    const t = new Map(); parts.forEach(([list, mul]) => (list || []).forEach(x => t.set(txt(x.n), (t.get(txt(x.n)) || 0) + x.c * mul)));
    return [...t.entries()].sort((a, b) => (a[0] === 'Mora' ? -1 : b[0] === 'Mora' ? 1 : 0) || cmp(a[0], b[0]));
  }
  function tools(root) {
    const T = S.tools;
    root.append(el('p', 'gs-hint', 'Rechnet die Materialien aus den Aufstiegs- und Talentstufen der Datenbank zusammen. Stufen von „aktuell“ bis „Ziel“.'));
    const range = (n, from) => Array.from({ length: n + 1 - from }, (_, i) => [String(i + from), String(i + from)]);
    const resBox = (title, rows, note) => { const c = el('div', 'gh-card glass'); c.append(el('h3', 'gh-h', title)); if (!rows.length) c.append(el('p', 'gs-hint', note || 'Nichts zu tun.')); else { const g = el('div', 'gh-tags'); rows.forEach(([n, k]) => g.append(el('span', 'gh-tag', n + ' ×' + num(k)))); c.append(g); } return c; };
    // Figur
    const cl = items.chars, cids = Object.keys(cl).filter(id => cl[id].ascMats || cl[id].talentMats).sort((a, b) => cmp(cl[a].n, cl[b].n));
    if (!T.cid || !cl[T.cid]) T.cid = cids[0] || '';
    const c1 = el('div', 'gh-card glass'); c1.append(el('h3', 'gh-h', 'Figur'));
    c1.append(select('Figur', cids.map(id => [id, cl[id].n]), T.cid, v => { T.cid = v; }));
    const r1 = el('div', 'gd-selrow'); r1.append(el('small', 'gh-sub', 'Aufstieg'), select('Aufstieg aktuell', range(6, 0), String(T.ca[0]), v => { T.ca[0] = +v; }), select('Aufstieg Ziel', range(6, 0), String(T.ca[1]), v => { T.ca[1] = +v; })); c1.append(r1);
    const r2 = el('div', 'gd-selrow'); r2.append(el('small', 'gh-sub', 'Talent'), select('Talent aktuell', range(10, 1), String(T.ct[0]), v => { T.ct[0] = +v; }), select('Talent Ziel', range(10, 1), String(T.ct[1]), v => { T.ct[1] = +v; }), select('Anzahl Talente', [['3', '3 Talente'], ['2', '2 Talente'], ['1', '1 Talent']], String(T.cn), v => { T.cn = +v; })); c1.append(r2);
    root.append(c1);
    const ch = cl[T.cid];
    if (ch) {
      const parts = [];
      for (let k = T.ca[0] + 1; k <= T.ca[1]; k++) parts.push([ch.ascMats && ch.ascMats['ascend' + k], 1]);
      for (let k = T.ct[0] + 1; k <= T.ct[1]; k++) parts.push([ch.talentMats && ch.talentMats['lvl' + k], T.cn]);
      root.append(resBox('Benötigt für ' + ch.n, sumMats(parts)));
    }
    // Waffe
    const wl = items.weapons.filter(w => w.mats).sort((a, b) => cmp(a.n, b.n));
    if (!T.wid || !wMap[T.wid]) T.wid = (wl[0] || {}).id || '';
    const c2 = el('div', 'gh-card glass'); c2.append(el('h3', 'gh-h', 'Waffe'));
    c2.append(select('Waffe', wl.map(w => [w.id, txt(w.n) + ' (' + w.r + '★)']), T.wid, v => { T.wid = v; }));
    const r3 = el('div', 'gd-selrow'); r3.append(el('small', 'gh-sub', 'Aufstieg'), select('Waffe aktuell', range(6, 0), String(T.wa[0]), v => { T.wa[0] = +v; }), select('Waffe Ziel', range(6, 0), String(T.wa[1]), v => { T.wa[1] = +v; })); c2.append(r3);
    root.append(c2);
    const w = wMap[T.wid];
    if (w && w.mats) { const parts = []; for (let k = T.wa[0] + 1; k <= T.wa[1]; k++) parts.push([w.mats['ascend' + k], 1]); root.append(resBox('Benötigt für ' + txt(w.n), sumMats(parts))); }
    root.append(el('p', 'gs-hint', 'Aufstieg 1–6 = Lv 20/40/50/60/70/80. Nur Materialien aus den Daten, ohne Erfahrungsbücher.'));
  }

  // ---------- Ansichten, die der Hub aufruft ----------
  const subBar = root => {
    const b = el('div', 'gs-chips gd-sub');
    [['chars', 'Characters'], ['weapons', 'Weapons'], ['arts', 'Artifacts']].forEach(([k, l]) => b.append(chip(l, S.sub === k, () => { S.sub = k; X.render(); })));
    root.append(b);
  };
  function detail(root) {
    const v = S.view;
    if (v.k === 'char') charPage(root, v); else if (v.k === 'weapon') weaponPage(root, v); else setPage(root, v);
  }
  const wrap = fn => root => {
    try { fn(root); } catch (e) { console.error(e); root.append(el('p', 'gs-hint', 'Diese Ansicht hat nicht geladen.')); }
  };
  const views = {
    builds: wrap(root => { if (needItems(root)) return; if (S.view) return detail(root); root.append(el('p', 'gs-hint', 'Beste Waffen, Artefakte und Teams je Figur – Figur antippen.')); charGrid(root, 'build'); }),
    tier: wrap(root => { if (S.view) { if (needItems(root)) return; return detail(root); } tierList(root); }),
    best: wrap(root => { if (S.view) { if (needItems(root)) return; return detail(root); } bestTeams(root); }),
    db: wrap(root => {
      if (needItems(root)) return;
      if (S.view) return detail(root);
      subBar(root);
      if (S.sub === 'weapons') weaponList(root); else if (S.sub === 'arts') setList(root); else charGrid(root, 'db');
    }),
    tools: wrap(root => { if (needItems(root)) return; if (S.view) return detail(root); tools(root); }),
  };
  window.GH_DB = { views, reset };
})();

// „Mein Plan“ im Genshin Hub: Idas Teams-&-Builds-Checkliste (Inhalt: genshin/plan.json).
// Haken liegen in genshin_data.checks als „plan:<id>“; gleiche id = gleicher Haken auf allen Seiten.
// Schreiben darf nur Ida selbst (Regel der Collection). Alle Texte nur per textContent.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let plan = null, failed = false, page = 'start', queue = Promise.resolve(), ctx = null;
  const pending = new Map();   // id -> true/false, noch nicht gespeichert

  async function fetchPlan() {
    try { const r = await fetch('/genshin/plan.json'); if (!r.ok) throw 0; plan = await r.json(); } catch (_) { failed = true; }
    ctx.render();
  }

  const checked = id => pending.has(id) ? pending.get(id) : !!(ctx.rec() && ctx.rec().checks && ctx.rec().checks['plan:' + id]);
  const idsOf = p => p.blocks.flatMap(b => b.type === 'tasks' || b.type === 'arts' ? b.items.map(i => i.id) : []);
  const byId = id => plan.pages.find(p => p.id === id);
  // Name auf einer Kachel -> Seite ("A Varesa" auf dem Start = Team A, sonst Figur)
  function target(from, label) {
    const team = /^([A-E]) /.exec(label);
    if (team) return 'team-' + team[1].toLowerCase();
    if (from === 'team-e' && label === 'Anastasya') return 'anastasya-e';
    const p = plan.pages.find(x => x.nav === label && x.id !== from);
    return p ? p.id : '';
  }
  const tiles = p => (p.blocks[0] && p.blocks[0].type === 'info' && /^(start|team-)/.test(p.id)) ? p.blocks[0].rows : [];
  // Fortschritt: Team = eigene Seite + Figurenseiten, Start = alles
  function progress(p) {
    const pages = p.id === 'start' ? plan.pages : [p, ...(p.id.startsWith('team-') ? tiles(p).map(r => byId(target(p.id, r[0]))).filter(Boolean) : [])];
    const ids = [...new Set(pages.flatMap(idsOf))];
    return { n: ids.length, d: ids.filter(checked).length };
  }

  function toggle(id, on) {
    const me = (pb.authStore.record || pb.authStore.model)?.id;
    pending.set(id, on); ctx.render();
    queue = queue.then(async () => {
      try {
        // frisch lesen, damit Haken/Figuren aus dem Tracker nicht überschrieben werden
        const list = await pb.collection('genshin_data').getFullList({ filter: pb.filter('user = {:u}', { u: me }), requestKey: null });
        const r = list[0], checks = { ...(r && r.checks) };
        if (on) checks['plan:' + id] = 1; else delete checks['plan:' + id];
        const n = r ? await pb.collection('genshin_data').update(r.id, { checks }, { requestKey: null })
          : await pb.collection('genshin_data').create({ user: me, chars: {}, checks, routine: {} }, { requestKey: null });
        ctx.setRec(n);
      } catch (e) { console.error(e); ctx.toast('Haken nicht gespeichert.'); }
      if (pending.get(id) === on) pending.delete(id);
      ctx.render();
    });
  }

  function go(id) { page = id; ctx.render(); document.getElementById('s-genshinhub').scrollTop = 0; window.scrollTo(0, 0); }

  function box(id, ro, cls) {
    const l = el('label', cls + (checked(id) ? ' done' : ''));
    const c = el('input'); c.type = 'checkbox'; c.checked = checked(id); c.disabled = ro;
    c.addEventListener('change', () => toggle(id, c.checked));
    l.append(c); return l;
  }
  function dl(rows) { const d = el('dl', 'gs-facts gp-facts glass'); rows.forEach(([k, v]) => d.append(el('dt', '', k), el('dd', '', v))); return d; }

  function block(root, p, b, ro) {
    if (b.type === 'h') root.append(el('h3', 'gh-h', b.text));
    else if (b.type === 'note') root.append(el('p', 'gs-hint', b.text));
    else if (b.type === 'info') {
      if (b !== p.blocks[0] || !tiles(p).length) { root.append(dl(b.rows)); return; }
      const g = el('div', 'gp-tiles');
      b.rows.forEach(([name, role]) => {
        const id = target(p.id, name), t = byId(id);
        const btn = el('button', 'gp-tile glass'); btn.type = 'button';
        const pr = t ? progress(t) : null;
        btn.append(el('b', '', name), el('small', '', role + (pr && pr.n ? ' · ' + pr.d + '/' + pr.n : '')));
        if (t) btn.addEventListener('click', () => go(id)); else btn.disabled = true;
        g.append(btn);
      });
      root.append(g);
    } else if (b.type === 'tasks' || b.type === 'arts') {
      const list = el('div', 'gp-list glass');
      b.items.forEach(i => {
        const l = box(i.id, ro, 'gp-item'), t = el('span');
        if (b.type === 'tasks') { t.append(el('b', '', i.text)); if (i.hint) t.append(el('small', '', i.hint)); }
        else t.append(el('b', '', i.slot + ': ' + i.main), el('small', '', i.subs));
        l.append(t); list.append(l);
      });
      root.append(list);
    } else if (b.type === 'steps') {
      const o = el('ol', 'gp-steps glass');
      b.items.forEach(i => { const li = el('li'); li.append(el('b', '', i.who + ': '), document.createTextNode(i.text)); o.append(li); });
      root.append(o);
    } else if (b.type === 'table') {
      let day = '';
      const list = el('div', 'gp-list glass');
      b.rows.forEach(r => { day = r[0] || day; const x = el('div', 'gp-row'), t = el('span'); t.append(el('b', '', day + ' · ' + r[2]), el('small', '', r[1] + ' – ' + r[3])); x.append(t); list.append(x); });
      root.append(list);
    }
  }

  function view(root, c) {
    ctx = c;
    if (!plan) { root.append(el('p', 'gs-hint', failed ? 'Plan konnte nicht geladen werden.' : 'Lade …')); if (failed) failed = false; else fetchPlan(); return; }
    const ro = !c.mine();
    const nav = el('div', 'gs-views');
    let section = 'start';
    for (const p of plan.pages) { if (/^team-|^farmtage$/.test(p.id)) section = p.id; if (p.id === page) break; }
    plan.pages.filter(p => /^(start|team-.|farmtage)$/.test(p.id)).forEach(p => {
      const pr = progress(p);
      const b = el('button', 'gs-chip' + (p.id === page ? ' on' : ''), p.nav + (pr.n ? ' ' + pr.d + '/' + pr.n : '')); b.type = 'button';
      b.addEventListener('click', () => go(p.id)); nav.append(b);
    });
    root.append(nav);
    if (ro) root.append(el('p', 'gs-hint', 'Du schaust dir Idas Plan an (nur lesen).'));
    const p = byId(page) || plan.pages[0];
    root.append(el('h2', 'gp-title', p.title));
    if (p.sub) root.append(el('p', 'gs-hint', p.sub));
    if (p.intro) root.append(el('p', 'gh-note', p.intro));
    p.blocks.forEach(b => block(root, p, b, ro));
    // Zurück zum Team, zu dem die Figur gehört
    const team = !/^(start|farmtage|team-)/.test(p.id) && plan.pages.find(t => t.id.startsWith('team-') && tiles(t).some(r => target(t.id, r[0]) === p.id));
    if (team) { const b = el('button', 'gs-link', '← ' + team.title); b.type = 'button'; b.addEventListener('click', () => go(team.id)); root.append(b); }
  }

  window.GH_PLAN = { view, reset: () => { page = 'start'; } };
})();

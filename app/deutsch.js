// Deutsch (Lernen → Ida): Erörterung und Kommentar – Lernen, Quiz, Schreiben. Inhalte: app/lernen/deutsch-data.js.
// Speicher: nur lokal im Browser (Schlüssel 'lernen-de-v1-<uid>'), keine Datenbank.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (pb.authStore.record || pb.authStore.model)?.id;
  const $ = id => document.getElementById(id);
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Laden fehlgeschlagen')); document.head.append(s); });
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  let D = null, el = null, ST = { read: {}, quiz: {}, check: {} };
  const E = { art: 'eroerterung', tab: 'lernen', open: null, qdeck: null, qpos: 0, qpick: null, qwrong: 0, qdone: false, aufg: null };
  const SKEY = () => 'lernen-de-v1-' + uid();
  const load = () => { try { const j = JSON.parse(localStorage.getItem(SKEY()) || 'null'); if (j) ST = Object.assign({ read: {}, quiz: {}, check: {} }, j); } catch (_) {} };
  const persist = () => { try { localStorage.setItem(SKEY(), JSON.stringify(ST)); } catch (_) {} };
  const art = () => D.arten.find(a => a.id === E.art) || D.arten[0];

  // ---------- Kopf ----------
  function progress() {
    let done = 0, all = 0;
    D.arten.forEach(a => {
      all += a.pfade.length + a.quiz.length;
      a.pfade.forEach(p => { if (ST.read[p.id]) done++; });
      a.quiz.forEach((_, i) => { if (ST.quiz[a.id]?.[i] === 1) done++; });
    });
    return { done, all };
  }
  function head() {
    const p = progress(), pc = p.all ? p.done / p.all * 100 : 0;
    const chips = D.arten.map(a => `<button type="button" data-de="art" data-x="${esc(a.id)}" class="${E.art === a.id ? 'on' : ''}">${esc(a.name)}</button>`).join('');
    return `<section class="en-hero">
        <div class="en-hero-row"><div class="en-hero-t"><small>${esc(D.fach)}</small><h2>${esc(D.anlass)}</h2></div></div>
        <div class="en-bar"><span class="g" style="width:${pc}%"></span></div>
        <div class="en-meta">${p.done} von ${p.all} Schritten geschafft</div>
      </section>
      <div class="en-chips">${chips}</div>
      <div class="ln-seg en-tabs">${[['lernen', 'Lernen'], ['quiz', 'Quiz'], ['schreiben', 'Schreiben']].map(([k, n]) => `<button type="button" data-de="tab" data-x="${k}" class="${E.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  }
  function render() {
    if (!el) return;
    el.innerHTML = '<div class="en-wrap">' + head() + '<div id="deBody" class="en-body"></div></div>';
    ({ lernen: vLernen, quiz: vQuiz, schreiben: vSchreiben })[E.tab]($('deBody'));
  }

  // ---------- Lernen ----------
  function vLernen(b) {
    const a = art();
    b.innerHTML = `<div class="po-note">${esc(a.untertitel)}. ${esc(D.hinweis)}</div>` + a.pfade.map(p => {
      const open = E.open === p.id, rd = !!ST.read[p.id];
      return `<section class="po-th ${open ? 'open' : ''}"><button type="button" class="po-thh" data-de="open" data-id="${esc(p.id)}"><span><b>${rd ? '✓ ' : ''}${esc(p.name)}</b><small>${esc(p.untertitel || '')}</small></span><i>${open ? '–' : '+'}</i></button>
        ${open ? '<div class="po-thb">' + p.sektionen.map(s => `<h4>${esc(s.h)}</h4><ul>${s.punkte.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('') +
          `<button type="button" class="ln-btn sm ${rd ? 'soft' : 'ok'}" data-de="read" data-id="${esc(p.id)}">${rd ? 'Als nicht gelesen markieren' : 'Gelesen'}</button></div>` : ''}</section>`;
    }).join('');
  }

  // ---------- Quiz ----------
  function startQuiz(onlyWrong) {
    const a = art(), q = ST.quiz[a.id] || {};
    let ids = a.quiz.map((_, i) => i);
    if (onlyWrong) ids = ids.filter(i => q[i] !== 1);
    E.qdeck = shuffle(ids); E.qpos = 0; E.qpick = null; E.qwrong = 0; E.qdone = !ids.length;
  }
  function vQuiz(b) {
    const a = art();
    if (!E.qdeck || E.qdeck.some(i => !a.quiz[i])) startQuiz(false);
    const done = a.quiz.filter((_, i) => ST.quiz[a.id]?.[i] === 1).length;
    if (E.qdone || E.qpos >= E.qdeck.length) {
      const left = a.quiz.length - done;
      b.innerHTML = `<div class="de-q de-end"><b>Runde geschafft</b><span>${done} von ${a.quiz.length} Fragen richtig beantwortet${E.qwrong ? `, ${E.qwrong} in dieser Runde falsch` : ''}.</span>
        <div class="de-btns">${left ? '<button type="button" class="ln-btn" data-de="qwrong">Nur offene Fragen</button>' : ''}<button type="button" class="ln-btn soft" data-de="qall">Alle nochmal</button></div></div>`;
      return;
    }
    const i = E.qdeck[E.qpos], q = a.quiz[i], n = E.qpos + 1, shown = E.qpick !== null;
    b.innerHTML = `<div class="de-q"><div class="de-qh"><span>${q.k ? esc(q.k) : 'Frage'}</span><span>${n} / ${E.qdeck.length}</span></div>
      <div class="de-qt">${esc(q.f)}</div>
      <div class="de-opts">${q.o.map((o, k) => `<button type="button" class="de-opt ${shown ? (k === q.r ? 'ok' : k === E.qpick ? 'bad' : '') : ''}" data-de="pick" data-k="${k}" ${shown ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
      ${shown ? `<div class="de-ex ${E.qpick === q.r ? 'ok' : 'bad'}"><b>${E.qpick === q.r ? 'Richtig' : 'Leider falsch'}</b> ${esc(q.e)}</div><button type="button" class="ln-btn big" data-de="next">${n >= E.qdeck.length ? 'Fertig' : 'Weiter'}</button>` : ''}</div>`;
  }
  function pick(k) {
    if (E.qpick !== null) return;
    const a = art(), i = E.qdeck[E.qpos], q = a.quiz[i];
    E.qpick = k;
    (ST.quiz[a.id] ||= {})[i] = k === q.r ? 1 : 0;
    if (k !== q.r) E.qwrong++;
    persist(); render();
  }

  // ---------- Schreiben ----------
  function vSchreiben(b) {
    const a = art();
    if (!E.aufg || !a.aufgaben.some(x => x.id === E.aufg)) E.aufg = a.aufgaben[0]?.id;
    const t = a.aufgaben.find(x => x.id === E.aufg), ck = ST.check[a.id] ||= {};
    const sel = `<div class="en-chips">${a.aufgaben.map((x, n) => `<button type="button" data-de="aufg" data-x="${esc(x.id)}" class="${E.aufg === x.id ? 'on' : ''}">Aufgabe ${n + 1}</button>`).join('')}</div>`;
    const steps = a.checkliste;
    const got = steps.filter((_, i) => ck[E.aufg + ':' + i]).length;
    b.innerHTML = sel + `<div class="de-q"><div class="de-qh"><span>Schreibaufgabe</span></div><div class="de-qt">${esc(t.thema)}</div><div class="po-note">${esc(t.hinweis)}</div>
      <h4>Gliederung</h4><ol class="de-ol">${t.gliederung.map(g => `<li>${esc(g)}</li>`).join('')}</ol></div>
      <div class="de-q"><div class="de-qh"><span>Checkliste</span><span>${got} / ${steps.length}</span></div>
      ${steps.map((s, i) => `<button type="button" class="de-ck ${ck[E.aufg + ':' + i] ? 'on' : ''}" data-de="ck" data-i="${i}" aria-pressed="${!!ck[E.aufg + ':' + i]}"><i>${ck[E.aufg + ':' + i] ? '✓' : ''}</i><span>${esc(s)}</span></button>`).join('')}
      <button type="button" class="ln-btn sm soft" data-de="ckreset">Zurücksetzen</button></div>`;
  }

  function onClick(e) {
    const t = e.target.closest('[data-de]'); if (!t) return;
    const d = t.dataset;
    switch (d.de) {
      case 'art': E.art = d.x; E.open = null; E.qdeck = null; E.aufg = null; render(); break;
      case 'tab': E.tab = d.x; render(); break;
      case 'open': E.open = E.open === d.id ? null : d.id; render(); break;
      case 'read': ST.read[d.id] = ST.read[d.id] ? 0 : 1; persist(); render(); break;
      case 'pick': pick(+d.k); break;
      case 'next': E.qpos++; E.qpick = null; render(); break;
      case 'qall': startQuiz(false); render(); break;
      case 'qwrong': startQuiz(true); render(); break;
      case 'aufg': E.aufg = d.x; render(); break;
      case 'ck': { const c = ST.check[art().id] ||= {}, k = E.aufg + ':' + d.i; c[k] = c[k] ? 0 : 1; persist(); render(); break; }
      case 'ckreset': { const c = ST.check[art().id] ||= {}; Object.keys(c).forEach(k => { if (k.startsWith(E.aufg + ':')) delete c[k]; }); persist(); render(); break; }
    }
  }

  async function mount(target) {
    el = target; el.onclick = onClick; el.onkeydown = null; el.onchange = null;
    el.innerHTML = '<div class="ln-empty">Lade …</div>';
    try { if (!window.WIR_DEUTSCH) await loadScript('/lernen/deutsch-data.js'); } catch (_) { el.innerHTML = '<div class="ln-empty">Konnte nicht geladen werden. Bitte einmal mit Netz öffnen.</div>'; return; }
    D = window.WIR_DEUTSCH;
    load();
    E.tab = 'lernen'; E.qdeck = null;
    render();
  }
  function unmount() { if (el) { el.onclick = null; el.onkeydown = null; } el = null; }
  window.WIR_DEUTSCH_UI = { mount, unmount };
})();

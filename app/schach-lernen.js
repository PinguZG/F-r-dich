// Schach lernen (13.12.2026): Lernpfad je Person, Tagesrätsel mit Streak, Extra-Rätsel mit Stufen. Regeln: lib/chess.js.
// Inhalte: lib/schach-lektionen.json + lib/schach-raetsel.json (per dev/schach-*.js erzeugt, jede Aufgabe mit chess.js geprüft).
// Fortschritt liegt nur lokal (localStorage je Nutzer) – kein Server, keine Coins, keine Schema-Änderung.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const meRec = () => pb.authStore.record || pb.authStore.model;
  const uid = () => meRec()?.id || 'x';
  const isDaniel = () => { const u = meRec(); return !!u && (/daniel/i.test(u.name || '') || /^daniel/i.test(u.email || '')); };
  const FILES = 'abcdefgh';
  const KEY = () => 'wir-schach-lernen-' + uid();
  const LEVELS = [
    { name: 'Stufe 1 · Figuren gewinnen', kinds: ['gratis'] },
    { name: 'Stufe 2 · Matt in 1', kinds: ['gratis', 'mate1'] },
    { name: 'Stufe 3 · Gabeln & Matt', kinds: ['mate1', 'gabel', 'gratis'] },
    { name: 'Stufe 4 · Matt in 2', kinds: ['mate1', 'gabel', 'mate2'] },
  ];

  // ---------- Daten / Fortschritt ----------
  let lessons = null, raetsel = null, st = null, pathId = null;
  async function ensureData() {
    if (lessons && raetsel) return;
    const [a, b] = await Promise.all([fetch('/lib/schach-lektionen.json').then(r => r.json()), fetch('/lib/schach-raetsel.json').then(r => r.json())]);
    lessons = a.paths; raetsel = b;
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY())); } catch (_) {}
    st = Object.assign({ done: {}, lvl: isDaniel() ? 1 : 0, hist: [], seen: [], streak: 0, last: '', daily: '', solved: 0, path: isDaniel() ? 'daniel' : 'ida' }, s || {});
    pathId = st.path;
  }
  const save = () => { try { localStorage.setItem(KEY(), JSON.stringify(st)); } catch (_) {} };
  const streakNow = () => (st.last === today() || st.last === yesterday() ? st.streak : 0);
  function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const kindsFor = lvl => LEVELS[lvl].kinds.filter(k => raetsel[k]?.length);
  function pickPuzzle(kinds, seed) {
    const rnd = (() => { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; })();
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    const list = raetsel[kind];
    const fresh = list.filter(p => !st.seen.includes(p.id));
    const pool = fresh.length ? fresh : list;
    return pool[Math.floor(rnd() * pool.length)];
  }
  function record(p, clean) {
    st.seen = [p.id, ...st.seen].slice(0, 200);
    st.solved++;
    st.hist = [...st.hist, !!clean].slice(-8);
    if (st.hist.length >= 5) {
      const acc = st.hist.filter(Boolean).length / st.hist.length;
      if (acc >= 0.8 && st.lvl < LEVELS.length - 1) { st.lvl++; st.hist = []; note('Stufe hoch! 🚀 ' + LEVELS[st.lvl].name); }
      else if (acc <= 0.4 && st.lvl > 0) { st.lvl--; st.hist = []; note('Eine Stufe leichter – üb in Ruhe. 💪'); }
    }
    save();
  }
  let noteText = '';
  const note = t => { noteText = t; };

  // ---------- Brett ----------
  const boardEl = () => $('clBoard');
  let chess = null, flip = false, sel = null, targets = [], hl = [], lastMove = null, onMove = null, locked = false;
  function setPosition(fen, o = {}) {
    chess = new Chess(fen);
    flip = o.flip != null ? o.flip : chess.turn() === 'b';
    sel = null; targets = []; hl = o.marks || []; lastMove = null; locked = !!o.locked;
    renderBoard();
  }
  function renderBoard() {
    const { pieceSvg, PIECE_NAME } = window.WIR_CHESSUI;
    const grid = chess.board();
    let checkSq = null;
    if (chess.in_check()) grid.forEach((row, r) => row.forEach((p, f) => { if (p && p.type === 'k' && p.color === chess.turn()) checkSq = FILES[f] + (8 - r); }));
    const cells = [];
    for (let i = 0; i < 64; i++) {
      const r = flip ? 7 - Math.floor(i / 8) : Math.floor(i / 8);
      const f = flip ? 7 - (i % 8) : i % 8;
      const sq = FILES[f] + (8 - r);
      const p = grid[r][f];
      const b = el('button', 'sq ' + ((r + f) % 2 ? 'dark' : 'light'));
      b.type = 'button'; b.dataset.sq = sq;
      if (lastMove && (lastMove.from === sq || lastMove.to === sq)) b.classList.add('last');
      if (sel === sq) b.classList.add('sel');
      if (checkSq === sq) b.classList.add('check');
      if (hl.includes(sq)) b.classList.add('hint');
      const t = targets.find(m => m.to === sq);
      if (t) b.classList.add(p || t.flags.includes('e') ? 'cap' : 'dot');
      if (p) b.append(pieceSvg(p.type, p.color));
      if (i % 8 === 0) b.append(el('i', 'co rk', String(8 - r)));
      if (i >= 56) b.append(el('i', 'co fl', FILES[f]));
      b.setAttribute('aria-label', sq + (p ? ' ' + PIECE_NAME[p.type] : ''));
      cells.push(b);
    }
    boardEl().replaceChildren(...cells);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('#clBoard .sq');
    if (!b || locked || !chess || !onMove) return;
    const sq = b.dataset.sq;
    const tgt = targets.filter(m => m.to === sq);
    if (sel && tgt.length) { const m = tgt.find(x => x.promotion === 'q') || tgt[0]; const from = sel; sel = null; targets = []; return onMove(from, sq, m.promotion ? 'q' : ''); }
    const p = chess.get(sq);
    if (p && p.color === chess.turn() && sel !== sq) { sel = sq; targets = chess.moves({ square: sq, verbose: true }); }
    else { sel = null; targets = []; }
    renderBoard();
  });
  const shake = () => { const w = $('clBoardWrap'); w.classList.remove('cl-shake'); void w.offsetWidth; w.classList.add('cl-shake'); };

  // ---------- Aufgaben-Läufer (Lektions-Übung und Rätsel) ----------
  // task: { fen, ok?:[uci], from?, sol?:[uci], kind?, ziel?, why?, wrong? }
  let run = null;
  const sideName = c => (c === 'w' ? 'Weiß' : 'Schwarz');
  function isMating(fen, from, to, promo) { const c = new Chess(fen); const m = c.move({ from, to, promotion: promo || undefined }); return !!m && c.in_checkmate(); }
  function judge(task, from, to, promo, fenNow, stage) {
    const uci = from + to + (promo || '');
    if (task.kind === 'mate1' || (task.kind === 'mate2' && stage === 2)) return isMating(fenNow, from, to, promo);
    if (task.ok) return task.ok.includes(uci);
    if (task.from) return from === task.from;
    if (task.sol) return task.sol[0] === uci;
    return false;
  }
  const WRONG = {
    mate1: 'Das ist noch nicht Matt. Such einen Schachzug, nach dem der König nirgends hin kann.',
    gratis: 'Nicht ganz – welche Figur steht ungedeckt? Und wird dein Zug danach zurückgeschlagen?',
    gabel: 'Das gewinnt noch kein Material. Such den Zug, der zwei Figuren gleichzeitig angreift.',
    mate2: 'Noch nicht – such den Zug, der egal wie der Gegner antwortet zum Matt führt.',
  };
  const WHY = {
    mate1: 'Schachmatt! 🎉', gabel: 'Doppelangriff! Egal was der Gegner tut, du gewinnst Material. 🍴',
    mate2: 'Stark – Matt in 2!', gratis: t => `Gratis! Der ${t.ziel || 'Stein'} war ungedeckt – niemand kann zurückschlagen. 🎁`,
  };
  function startTask(task, cb) { // cb({clean}) bei Lösung
    run = { task, mistakes: 0, stage: 1, cb, solved: false };
    setPosition(task.fen);
    $('clSide').textContent = sideName(chess.turn()) + ' am Zug';
    $('clMsg').className = 'cl-msg'; $('clMsg').textContent = '';
    $('clTip').hidden = false; $('clSolve').hidden = true; $('clNext').hidden = true;
    onMove = (from, to, promo) => attempt(from, to, promo);
  }
  function solFrom() { const t = run.task; return t.sol ? t.sol[0].slice(0, 2) : t.ok ? t.ok[0].slice(0, 2) : t.from; }
  function attempt(from, to, promo) {
    const t = run.task, fenNow = chess.fen();
    if (!judge(t, from, to, promo, fenNow, run.stage)) {
      run.mistakes++; shake();
      const msg = $('clMsg'); msg.className = 'cl-msg bad';
      msg.textContent = t.wrong || WRONG[t.kind] || 'Nicht ganz – probier es nochmal.';
      sel = null; targets = []; hl = []; renderBoard();
      if (run.mistakes >= 2) $('clSolve').hidden = false;
      return;
    }
    const m = chess.move({ from, to, promotion: promo || undefined });
    lastMove = m; sel = null; targets = []; hl = [];
    if (t.kind === 'mate2' && run.stage === 1) { // Gegner antwortet, dann Matt finden
      run.stage = 2; renderBoard(); locked = true;
      $('clMsg').className = 'cl-msg good'; $('clMsg').textContent = 'Gut! Der Gegner antwortet …';
      setTimeout(() => { const r = chess.moves({ verbose: true }); if (r.length) { lastMove = chess.move(r[0]); } locked = false; $('clMsg').textContent = 'Jetzt: Matt in 1!'; renderBoard(); }, 700);
      return;
    }
    finish();
  }
  function finish() {
    const t = run.task;
    run.solved = true; locked = true; renderBoard();
    const w = t.why || (typeof WHY[t.kind] === 'function' ? WHY[t.kind](t) : WHY[t.kind]) || 'Richtig! ✅';
    $('clMsg').className = 'cl-msg good'; $('clMsg').innerHTML = fmt(w);
    $('clTip').hidden = true; $('clSolve').hidden = true; $('clNext').hidden = false;
    $('clNext').onclick = () => run.cb({ clean: run.mistakes === 0 });
  }
  $('clTip')?.addEventListener('click', () => { if (!run || run.solved) return; const f = solFrom(); hl = f ? [f] : []; renderBoard(); $('clMsg').className = 'cl-msg'; $('clMsg').textContent = 'Tipp: Diese Figur ist wichtig.'; });
  $('clSolve')?.addEventListener('click', () => {
    if (!run || run.solved) return; const t = run.task; run.mistakes += 5;
    const u = t.sol ? t.sol[0] : t.ok ? t.ok[0] : null;
    if (u) hl = [u.slice(0, 2), u.slice(2, 4)]; else if (t.from) hl = [t.from];
    if (run.stage === 2) { const c = new Chess(chess.fen()); const m = c.moves({ verbose: true }).find(x => { c.move(x); const r = c.in_checkmate(); c.undo(); return r; }); if (m) hl = [m.from, m.to]; }
    renderBoard(); $('clMsg').className = 'cl-msg'; $('clMsg').textContent = 'Die markierten Felder zeigen den Zug. Spiel ihn selbst!';
  });

  // ---------- Ansichten ----------
  const view = id => { for (const v of ['clHome', 'clRun']) $(v).hidden = v !== id; };
  const back = () => { render(); };
  const levelBadge = () => LEVELS[st.lvl].name;
  function status() {
    const s = $('gcChesslearnStatus'); if (!s) return;
    if (!st) { s.textContent = 'Lektionen & Rätsel'; return; }
    s.textContent = st.daily === today() ? '✓ Heute gelöst' + (streakNow() ? ' · 🔥' + streakNow() : '') : '🧩 Tagesrätsel wartet';
  }
  function render() {
    load(); status();
    view('clHome');
    const path = lessons.find(p => p.id === pathId) || lessons[0];
    const home = $('clHome'); home.replaceChildren();
    const doneToday = st.daily === today();
    const hero = el('div', 'cl-hero glass');
    hero.innerHTML = `<div class="cl-hero-top"><div><h3>Tagesrätsel</h3><small>${esc(levelBadge())}</small></div><div class="cl-streak" title="Tage in Folge">🔥 <b>${streakNow()}</b></div></div>
      <p>${doneToday ? 'Heute schon gelöst – stark! Wenn du magst, üb noch weiter.' : 'Ein Rätsel pro Tag hält das Auge scharf. Dauert eine Minute.'}</p>`;
    const daily = el('button', 'mem-btn', doneToday ? '✓ Tagesrätsel nochmal ansehen' : '🧩 Tagesrätsel starten'); daily.type = 'button'; daily.onclick = startDaily;
    const more = el('button', 'pack-btn', '➕ Mehr Rätsel üben'); more.type = 'button'; more.onclick = () => startExtra();
    hero.append(daily, more);
    if (noteText) { hero.append(el('p', 'cl-note', esc(noteText))); noteText = ''; }
    home.append(hero);

    const sw = el('div', 'cl-path-head');
    sw.append(el('h3', '', `${path.ico} ${esc(path.name)}`));
    const other = lessons.find(p => p.id !== path.id);
    const sb = el('button', 'link-btn', 'Pfad wechseln: ' + esc(other.name)); sb.type = 'button';
    sb.onclick = () => { st.path = other.id; pathId = other.id; save(); render(); };
    sw.append(el('small', '', esc(path.sub)), sb);
    home.append(sw);
    let nextMarked = false;
    const list = el('div', 'cl-lessons');
    for (const l of path.lessons) {
      const d = !!st.done[l.id];
      const b = el('button', 'cl-lesson glass' + (d ? ' done' : !nextMarked ? ' next' : ''));
      if (!d) nextMarked = true;
      b.type = 'button';
      b.innerHTML = `<span class="cl-ico">${l.ico}</span><span class="cl-lt"><b>${esc(l.title)}</b><small>${l.steps.length} Schritte</small></span><span class="cl-chk">${d ? '✓' : '›'}</span>`;
      b.onclick = () => startLesson(l);
      list.append(b);
    }
    home.append(list);

    const play = el('div', 'cl-play');
    play.append(el('h3', '', 'Anwenden'));
    const row = el('div', 'cl-row');
    row.innerHTML = '<button class="g-card glass" data-go="s-chess" type="button"><span class="gc-ico gc-emoji">⚔️</span><b>Gegeneinander</b><small>Du gegen Ida / Daniel</small></button>' +
      '<button class="g-card glass" data-go="s-chessai" type="button"><span class="gc-ico gc-emoji">🤖</span><b>Gegen KI</b><small>Stufen von leicht bis stark</small></button>';
    play.append(row);
    home.append(play);
  }
  // Tagesrätsel / Extra
  function puzzleTask(p) { return Object.assign({}, p); }
  function showPuzzle(p, label, onDone, hdr) {
    view('clRun');
    $('clTitle').textContent = label; $('clCount').textContent = hdr || '';
    $('clText').hidden = true; $('clQuiz').hidden = true; $('clBoardWrap').hidden = false; $('clTask').hidden = false;
    const ask = { gratis: 'Eine Figur steht ungedeckt – nimm sie, ohne sie zu verlieren.', mate1: 'Matt in 1 – finde den Zug.', mate2: 'Matt in 2 – finde den ersten Zug.', gabel: 'Finde den Zug, der zwei Figuren gleichzeitig bedroht.' }[p.type];
    $('clTask').textContent = ask;
    startTask(Object.assign({ kind: p.type }, puzzleTask(p)), onDone);
  }
  function startDaily() {
    const kinds = kindsFor(st.lvl);
    const p = pickPuzzle(kinds, hash(uid() + today()));
    showPuzzle(p, '🧩 Tagesrätsel', r => {
      if (st.daily !== today()) {
        st.streak = st.last === yesterday() ? st.streak + 1 : 1; st.last = today(); st.daily = today();
        record(p, r.clean);
      }
      render();
    }, '🔥 ' + streakNow());
  }
  function startExtra() {
    const p = pickPuzzle(kindsFor(st.lvl), Math.floor(Math.random() * 4e9));
    showPuzzle(p, '➕ Rätsel', r => { record(p, r.clean); startExtra(); }, LEVELS[st.lvl].name.split(' · ')[0]);
  }

  // Lektionen
  function startLesson(l) {
    let i = 0;
    const next = () => { i++; if (i >= l.steps.length) { st.done[l.id] = true; save(); noteText = `„${l.title}“ geschafft! ✅`; return render(); } step(); };
    const step = () => {
      const s = l.steps[i];
      view('clRun');
      $('clTitle').textContent = l.ico + ' ' + l.title;
      $('clCount').textContent = `${i + 1}/${l.steps.length}`;
      $('clText').hidden = true; $('clQuiz').hidden = true; $('clBoardWrap').hidden = true; $('clTask').hidden = true;
      $('clTip').hidden = true; $('clSolve').hidden = true; $('clNext').hidden = true; $('clMsg').textContent = ''; $('clMsg').className = 'cl-msg'; $('clSide').textContent = '';
      onMove = null;
      if (s.t === 'text') {
        $('clText').hidden = false;
        $('clText').replaceChildren(el('h3', '', esc(s.title)), ...s.body.map(b => el('p', '', fmt(b))));
        if (s.fen) { $('clBoardWrap').hidden = false; setPosition(s.fen, { flip: false, marks: s.marks || [], locked: true }); }
        $('clNext').hidden = false; $('clNext').onclick = next;
      } else if (s.t === 'quiz') {
        const q = $('clQuiz'); q.hidden = false; q.replaceChildren(el('h3', '', fmt(s.q)));
        s.opts.forEach((o, k) => {
          const b = el('button', 'pack-btn cl-opt', fmt(o)); b.type = 'button';
          b.onclick = () => {
            if (k === s.a) { b.classList.add('ok'); $('clMsg').className = 'cl-msg good'; $('clMsg').innerHTML = '✅ ' + fmt(s.why || 'Richtig!'); q.querySelectorAll('.cl-opt').forEach(x => (x.disabled = true)); $('clNext').hidden = false; $('clNext').onclick = next; }
            else { b.classList.add('no'); b.disabled = true; $('clMsg').className = 'cl-msg bad'; $('clMsg').textContent = 'Nicht ganz – versuch eine andere Antwort.'; }
          };
          q.append(b);
        });
      } else if (s.t === 'move') {
        $('clBoardWrap').hidden = false; $('clTask').hidden = false; $('clTask').innerHTML = fmt(s.task);
        startTask({ fen: s.fen, ok: s.ok, from: s.from, why: s.why, wrong: s.wrong }, next);
      } else if (s.t === 'pool') {
        let n = 0;
        const again = () => {
          if (n >= s.n) return next();
          const p = pickPuzzle([s.kind], hash(l.id + i + n + uid() + st.solved));
          n++;
          $('clCount').textContent = `${i + 1}/${l.steps.length} · Aufgabe ${n}/${s.n}`;
          $('clBoardWrap').hidden = false; $('clTask').hidden = false; $('clTask').textContent = s.task;
          startTask(Object.assign({ kind: p.type }, p), r => { st.seen = [p.id, ...st.seen].slice(0, 200); save(); again(); });
        };
        again();
      }
    };
    step();
  }
  $('clBack')?.addEventListener('click', () => { onMove = null; run = null; render(); });

  document.addEventListener('wir:show', async e => {
    if (e.detail === 's-games') { try { load(); status(); } catch (_) {} }
    if (e.detail !== 's-chesslearn') return;
    try { await ensureData(); render(); } catch (err) { $('clHome').textContent = 'Laden fehlgeschlagen – bist du online?'; view('clHome'); }
  });
  document.addEventListener('wir:started', () => { try { load(); status(); } catch (_) {} });
})();

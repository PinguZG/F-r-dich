// Spiele: Schach (asynchron gegeneinander), Sudoku (generiert, Rangliste), Tic Tac Toe (KI + gegeneinander).
// Züge gehen über die Server-Routen /api/games/... (pb_hooks/wir_spiele.pb.js), die alles prüfen.
// Nutzt die PocketBase-Verbindung von app.js (window.WIR_PB, API unter https://wir.geep-flops.ts.net).
(() => {
  const pb = window.WIR_PB;
  pb.autoCancellation(false);

  const $ = id => document.getElementById(id);
  const myId = () => (pb.authStore.record || pb.authStore.model)?.id;
  let started = false;
  // Versteckte Spiele (nur ausgeblendet – Code, Hooks, Daten, Coins bleiben). Zurückholen: Liste leeren → [].
  // Schlüssel = data-game der Karten in s-games (ttt, mono, trail, pokerduo, pokerai).
  const HIDDEN_GAMES = ['ttt', 'mono', 'trail', 'pokerduo', 'pokerai'];
  const isHidden = k => HIDDEN_GAMES.includes(k === 'poker' ? 'pokerduo' : k);
  document.querySelectorAll('#s-games [data-game]').forEach(c => { c.hidden = HIDDEN_GAMES.includes(c.dataset.game); });
  document.querySelectorAll('#s-games .g-grid').forEach(g => {
    const empty = ![...g.children].some(c => !c.hidden);
    g.hidden = empty;
    if (g.previousElementSibling?.classList.contains('g-group')) g.previousElementSibling.hidden = empty;
  });
  let users = [];
  const userById = id => users.find(u => u.id === id);
  const partner = () => users.find(u => u.id !== myId());
  const pname = () => partner()?.name || 'Schatz';
  const isActive = id => $(id)?.classList.contains('active');

  function errText(err) {
    const d = err?.response?.data;
    if (d && Object.keys(d).length) {
      return Object.entries(d).map(([k, v]) => k + ': ' + (v.message || JSON.stringify(v))).join(', ');
    }
    return err?.response?.message || err?.message || 'unbekannter Fehler';
  }
  function debounce(fn, ms = 300) {
    let t;
    return () => { clearTimeout(t); t = setTimeout(() => fn().catch(console.error), ms); };
  }
  const post = (path, body = {}) => pb.send(path, { method: 'POST', body });
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const pad2 = n => String(n).padStart(2, '0');
  const fmtTime = s => `${Math.floor(s / 60)}:${pad2(s % 60)}`;
  const fmtDay = s => { const d = new Date(String(s).replace(' ', 'T')); return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.`; };

  function avatar(u, cls = 'sm') {
    const a = el('span', 'avatar ' + cls + (u?.frame ? ' fr-' + u.frame : ''));
    a.textContent = (u?.name || '?').charAt(0).toUpperCase();
    if (u?.avatar) {
      a.style.backgroundImage = `url("${pb.files.getURL(u, u.avatar, { thumb: '200x200' })}")`;
      a.classList.add('has');
    }
    return a;
  }

  // Spielstand-Kacheln: [{ label, value, tone: 'me' | 'mid' | 'them' }]
  function tiles(box, items) {
    if (!box) return;
    box.replaceChildren(...items.map(t => {
      const d = el('div', 'score-tile ' + (t.tone || 'mid'));
      d.append(el('b', '', String(t.value)), el('small', '', t.label));
      return d;
    }));
  }

  // ======================================================================
  // Eigene SVGs: Spiel-Icons + runde Schachfiguren
  // ======================================================================
  const NS = 'http://www.w3.org/2000/svg';
  const BASE = '<path d="M25 79h50l7 10H18z"/><path class="dt" fill="none" d="M24 85h52"/>';
  const PIECE_SHAPES = {
    p: '<path d="M39 43a16 16 0 1 1 22 0c-2 8 2 22 12 36H27c10-14 14-28 12-36z"/><path class="dt" fill="none" d="M36 49h28"/>',
    r: '<path d="M23 15h15v12h24V15h15v27l-10 9 4 28H29l4-28-10-9z"/><path class="dt" fill="none" d="M24 41h52M33 51h34M30 72h40"/><path d="M44 15h12v12H44z"/>',
    n: '<path d="M26 79c0-15 12-27 24-37l-12 8-13-3-7-10 20-20 2-12 13 10c20 0 29 18 27 37l-5 27z"/><path class="dt" fill="none" d="M55 22c14 9 17 26 10 43M21 39l10 3"/><circle class="dtf" cx="43" cy="28" r="3"/>',
    b: '<circle cx="50" cy="12" r="6"/><path d="M50 18C36 29 27 40 33 51q5 9 17 9t17-9c6-11-3-22-17-33z"/><path d="M36 60h28l-3 7 11 12H28l11-12z"/><path class="dt" fill="none" d="M55 29L44 43M36 60h28M39 67h22"/>',
    q: '<path d="M20 26l15 19 5-24 10 23 10-23 5 24 15-19-11 38H31z"/><circle cx="20" cy="21" r="5"/><circle cx="39" cy="16" r="5"/><circle cx="61" cy="16" r="5"/><circle cx="80" cy="21" r="5"/><path d="M31 64h38l-4 6 8 9H27l8-9z"/><path class="dt" fill="none" d="M32 63h36M35 70h30"/>',
    k: '<path d="M46 6h8v9h10v8H54v13h-8V23H36v-8h10z"/><path d="M50 38c-12-15-30-9-30 6 0 10 10 17 15 21h30c5-4 15-11 15-21 0-15-18-21-30-6z"/><path d="M35 65h30l-3 5 10 9H28l10-9z"/><path class="dt" fill="none" d="M50 38v25M35 65h30M38 71h24"/>',
  };
  (function sprite() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    svg.innerHTML = Object.entries(PIECE_SHAPES).map(([k, s]) => `<symbol id="pc-${k}" viewBox="0 0 100 100">${s}${BASE}</symbol>`).join('');
    document.body.prepend(svg);
  })();
  const PIECE_NAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
  function pieceSvg(type, color) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 100 100');
    s.setAttribute('class', 'pc pc-' + color);
    s.innerHTML = `<use href="#pc-${type}"/>`;
    return s;
  }

  window.WIR_CHESSUI = { pieceSvg, PIECE_NAME }; // chessai.js

  const ICONS = {
    chess: '<svg viewBox="0 0 100 100"><g class="gi-fill">' + PIECE_SHAPES.n + BASE + '</g></svg>',
    sudoku: '<svg viewBox="0 0 100 100"><rect x="14" y="14" width="72" height="72" rx="16" class="gi-soft"/><path class="gi-line" d="M38 18v64M62 18v64M18 38h64M18 62h64"/><text x="26" y="34" class="gi-txt">1</text><text x="50" y="58" class="gi-txt">5</text><text x="74" y="82" class="gi-txt">9</text></svg>',
    mono: '<svg viewBox="0 0 100 100"><path class="gi-fill" d="M18 50L50 22l32 28v32a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6z"/><path class="gi-heart" d="M50 76c-9-6-15-11-15-18 0-5 4-8 8-8 3 0 5 2 7 4 2-2 4-4 7-4 4 0 8 3 8 8 0 7-6 12-15 18z"/><path class="gi-line" d="M64 30V18h9v20"/></svg>',
    ttt: '<svg viewBox="0 0 100 100"><path class="gi-line" d="M38 16v68M62 16v68M16 38h68M16 62h68"/><path class="gi-x" d="M20 20l12 12M32 20L20 32M68 68l12 12M80 68L68 80"/><circle class="gi-o" cx="50" cy="50" r="7"/><circle class="gi-o" cx="74" cy="26" r="7"/></svg>',
    trail: '<svg viewBox="0 0 100 100"><path class="gi-line" d="M18 80V54h26V30h38"/><path class="gi-x" d="M82 70H58V46"/><circle class="gi-o" cx="82" cy="30" r="6"/></svg>',
    poker: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="34" class="gi-soft"/><circle cx="50" cy="50" r="22" class="gi-line"/><path style="fill:var(--accent)" d="M50 62c-7-5-12-9-12-14 0-4 3-6 6-6 3 0 5 2 6 4 1-2 3-4 6-4 3 0 6 2 6 6 0 5-5 9-12 14z"/></svg>',
    cards: '<svg viewBox="0 0 100 100"><rect x="18" y="22" width="40" height="56" rx="8" class="gi-soft" transform="rotate(-12 38 50)"/><rect x="40" y="20" width="40" height="56" rx="8" class="gi-fill" transform="rotate(8 60 48)"/><path class="gi-heart" d="M61 60c-6-4-10-7-10-12 0-3 2-5 5-5 2 0 4 1 5 3 1-2 3-3 5-3 3 0 5 2 5 5 0 5-4 8-10 12z"/></svg>',
    chessai: '<svg viewBox="0 0 100 100"><g class="gi-fill">' + PIECE_SHAPES.k + BASE + '</g><circle class="gi-o" cx="76" cy="24" r="9"/></svg>',
  };
  document.querySelectorAll('[data-icon]').forEach(e => { e.innerHTML = ICONS[e.dataset.icon] || ''; });

  // ======================================================================
  // Schach
  // ======================================================================
  const DE = { N: 'S', B: 'L', R: 'T', Q: 'D', K: 'K' };
  const sanDe = san => String(san).replace(/[NBRQK]/g, c => DE[c]);
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const FILES = 'abcdefgh';

  let chessList = [];   // alle Partien ohne Zugliste (für Bilanz)
  let cg = null;        // aktuelle bzw. letzte Partie mit Zugliste
  let chess = null;     // chess.js-Stand von cg
  let chSel = null, chTargets = [], chBusy = false;

  async function loadChess() {
    chessList = await pb.collection('chess_games').getFullList({ sort: '-created', fields: 'id,white,black,status,reason,winner,turn,draw_offer,created,updated' });
    const cur = chessList.find(g => g.status === 'active') || chessList[0];
    cg = cur ? await pb.collection('chess_games').getOne(cur.id) : null;
    rebuildChess();
    renderChess();
    renderHub();
  }

  function rebuildChess() {
    chess = new Chess();
    for (const m of cg?.moves || []) chess.move(m.san);
    chSel = null; chTargets = [];
  }

  const myColor = () => !cg ? 'w' : cg.white === myId() ? 'w' : 'b';
  const chessMine = () => cg && (cg.white === myId() || cg.black === myId());
  const myChessTurn = () => cg?.status === 'active' && cg.turn === myId();

  function chessResultText(g) {
    const winnerName = g.winner === myId() ? 'Du' : userById(g.winner)?.name || pname();
    const won = g.winner === myId();
    switch (g.status) {
      case 'checkmate': return won ? 'Schachmatt – du hast gewonnen 🎉' : `Schachmatt – ${winnerName} hat gewonnen`;
      case 'resigned': return won ? `${pname()} hat aufgegeben – du gewinnst 🎉` : 'Du hast aufgegeben';
      case 'stalemate': return 'Patt – unentschieden 🤝';
      case 'agreed': return 'Remis vereinbart 🤝';
      case 'draw': return { threefold: 'Remis durch dreifache Wiederholung 🤝', insufficient: 'Remis – zu wenig Material 🤝', fifty: 'Remis nach der 50-Züge-Regel 🤝' }[g.reason] || 'Remis 🤝';
      default: return '';
    }
  }

  function chessStatus() {
    if (!cg) return 'Noch keine Partie – leg los! ♟️';
    if (cg.status !== 'active') return chessResultText(cg);
    const check = chess.in_check();
    if (myChessTurn()) return check ? 'Schach! Du bist am Zug' : 'Du bist am Zug';
    return check ? `Schach! ${pname()} ist am Zug` : `${pname()} ist am Zug`;
  }

  function lastMove() { const m = cg?.moves || []; return m[m.length - 1]; }

  function renderChessBoard() {
    const board = $('chBoard');
    const flip = myColor() === 'b';
    const grid = chess.board(); // [0] = Reihe 8
    const lm = lastMove();
    let checkSq = null;
    if (chess.in_check()) {
      grid.forEach((row, r) => row.forEach((p, f) => { if (p && p.type === 'k' && p.color === chess.turn()) checkSq = FILES[f] + (8 - r); }));
    }
    const cells = [];
    for (let i = 0; i < 64; i++) {
      const r = flip ? 7 - Math.floor(i / 8) : Math.floor(i / 8);
      const f = flip ? 7 - (i % 8) : i % 8;
      const sq = FILES[f] + (8 - r);
      const p = grid[r][f];
      const b = el('button', 'sq ' + ((r + f) % 2 ? 'dark' : 'light'));
      b.type = 'button';
      b.dataset.sq = sq;
      if (lm && (lm.from === sq || lm.to === sq)) b.classList.add('last');
      if (chSel === sq) b.classList.add('sel');
      if (checkSq === sq) b.classList.add('check');
      const t = chTargets.find(m => m.to === sq);
      if (t) b.classList.add(p || t.flags.includes('e') ? 'cap' : 'dot');
      if (p) b.append(pieceSvg(p.type, p.color));
      if (i % 8 === 0) b.append(el('i', 'co rk', String(8 - r)));
      if (i >= 56) b.append(el('i', 'co fl', FILES[f]));
      b.setAttribute('aria-label', sq + (p ? ' ' + PIECE_NAME[p.type] + (p.color === 'w' ? ' weiß' : ' schwarz') : ''));
      cells.push(b);
    }
    board.replaceChildren(...cells);
    board.classList.toggle('my-turn', myChessTurn());
  }

  function capturedBy(color) {
    // Figuren, die "color" geschlagen hat
    return (cg?.moves || []).filter(m => m.captured && m.color === color).map(m => m.captured)
      .sort((a, b) => VALUE[b] - VALUE[a]);
  }

  function renderPlayer(box, u, color) {
    const caps = capturedBy(color);
    const diff = caps.reduce((s, t) => s + VALUE[t], 0) - capturedBy(color === 'w' ? 'b' : 'w').reduce((s, t) => s + VALUE[t], 0);
    const name = el('div', 'chp-name');
    name.append(el('b', '', u?.id === myId() ? 'Du' : u?.name || pname()), el('small', '', color === 'w' ? 'Weiß' : 'Schwarz'));
    const capBox = el('div', 'chp-caps');
    caps.forEach(t => capBox.append(pieceSvg(t, color === 'w' ? 'b' : 'w')));
    if (diff > 0) capBox.append(el('span', 'chp-plus', '+' + diff));
    const turn = cg?.status === 'active' && cg.turn === u?.id;
    box.classList.toggle('turn', !!turn);
    box.replaceChildren(avatar(u), name, capBox);
  }

  function renderChessMoves() {
    const moves = cg?.moves || [];
    const box = $('chMoves');
    if (!moves.length) { box.replaceChildren(el('div', 'empty-note', 'Noch keine Züge')); return; }
    const rows = [];
    for (let i = 0; i < moves.length; i += 2) {
      const row = el('div', 'mv-row');
      row.append(el('span', 'mv-no', (i / 2 + 1) + '.'), el('span', 'mv', sanDe(moves[i].san)), el('span', 'mv', moves[i + 1] ? sanDe(moves[i + 1].san) : ''));
      rows.push(row);
    }
    box.replaceChildren(...rows);
    const last = box.querySelectorAll('.mv');
    last[moves.length - 1]?.classList.add('now');
    box.scrollTop = box.scrollHeight;
  }

  function chessTally() {
    const done = chessList.filter(g => g.status !== 'active');
    const won = done.filter(g => g.winner === myId()).length;
    const lost = done.filter(g => g.winner && g.winner !== myId()).length;
    return { won, lost, draw: done.length - won - lost };
  }

  function renderChess() {
    if (!chess) rebuildChess();
    const me = userById(myId()), you = partner();
    const top = myColor() === 'w' ? 'b' : 'w';
    renderPlayer($('chTop'), you, top);
    renderPlayer($('chBottom'), me, myColor());
    renderChessBoard();
    $('chStatus').textContent = chessStatus();
    $('chStatus').classList.toggle('hot', myChessTurn());

    const active = cg?.status === 'active' && chessMine();
    $('chActions').hidden = !active;
    $('chNew').hidden = active;
    const offer = active ? cg.draw_offer : '';
    $('chOffer').hidden = !offer;
    if (offer) {
      const mine = offer === myId();
      $('chOfferText').textContent = mine ? `🤝 Du hast ${pname()} ein Remis angeboten` : `🤝 ${pname()} bietet dir ein Remis an`;
      $('chOfferBtns').hidden = mine;
      $('chDrawWithdraw').hidden = !mine;
    }
    $('chDrawBtn').disabled = !!offer;
    renderChessMoves();
    if (started) syncTurns();

    const t = chessTally();
    tiles($('chTiles'), [
      { label: 'DU', value: t.won, tone: 'me' },
      { label: 'REMIS', value: t.draw },
      { label: pname().toUpperCase(), value: t.lost, tone: 'them' },
    ]);
    const hist = chessList.filter(g => g.status !== 'active').slice(0, 6);
    $('chHist').replaceChildren(...hist.map(g => {
      const row = el('div', 'date');
      const win = g.winner === myId(), lose = g.winner && !win;
      row.append(el('span', 'ico', win ? '🏆' : lose ? '💗' : '🤝'));
      const d = el('div');
      d.append(el('b', '', chessResultText(g).replace(/ 🎉| 🤝/g, '')), el('small', '', `${fmtDay(g.updated)} · du hattest ${g.white === myId() ? 'Weiß' : 'Schwarz'}`));
      row.append(d);
      return row;
    }));
  }

  $('chBoard').addEventListener('click', e => {
    const b = e.target.closest('.sq');
    if (!b || chBusy || !myChessTurn()) return;
    const sq = b.dataset.sq;
    const target = chTargets.filter(m => m.to === sq);
    if (chSel && target.length) {
      if (target.some(m => m.flags.includes('p'))) choosePromotion(chSel, sq);
      else doChessMove(chSel, sq);
      return;
    }
    const p = chess.get(sq);
    if (p && p.color === myColor() && chSel !== sq) {
      chSel = sq;
      chTargets = chess.moves({ square: sq, verbose: true });
    } else {
      chSel = null; chTargets = [];
    }
    renderChessBoard();
  });

  function choosePromotion(from, to) {
    $('promoList').replaceChildren(...['q', 'r', 'b', 'n'].map(t => {
      const b = el('button', 'promo-btn');
      b.type = 'button';
      b.append(pieceSvg(t, myColor()), el('span', '', PIECE_NAME[t]));
      b.addEventListener('click', () => { UI.sheet('promoSheet', false); doChessMove(from, to, t); });
      return b;
    }));
    UI.sheet('promoSheet');
  }

  async function doChessMove(from, to, promotion) {
    const ply = cg.moves.length;
    const m = chess.move({ from, to, promotion });
    if (!m) return;
    // sofort zeigen, Server entscheidet
    cg.moves = [...cg.moves, { san: m.san, from: m.from, to: m.to, piece: m.piece, color: m.color, captured: m.captured, promotion: m.promotion }];
    cg.turn = '';
    chSel = null; chTargets = [];
    chBusy = true;
    $('chMsg').textContent = '';
    renderChess();
    try {
      cg = await post(`/api/games/chess/${cg.id}/move`, { from, to, promotion, ply });
      rebuildChess();
      const ix = chessList.findIndex(g => g.id === cg.id);
      if (ix >= 0) chessList[ix] = { ...chessList[ix], ...cg };
      renderChess();
      renderHub();
      if (cg.status !== 'active' && cg.winner === myId()) burstAt($('chBoard'));
    } catch (err) {
      $('chMsg').textContent = 'Zug ging nicht: ' + errText(err);
      await loadChess().catch(console.error);
    } finally {
      chBusy = false;
    }
  }

  async function chessAction(path, body, confirmText) {
    if (confirmText && !confirm(confirmText)) return;
    $('chMsg').textContent = '';
    try {
      await post(`/api/games/chess/${cg.id}/${path}`, body);
      await loadChess();
    } catch (err) {
      $('chMsg').textContent = 'Ging nicht: ' + errText(err);
      await loadChess().catch(console.error);
    }
  }
  $('chResignBtn').addEventListener('click', () => chessAction('resign', {}, 'Wirklich aufgeben?'));
  $('chDrawBtn').addEventListener('click', () => chessAction('draw', { action: 'offer' }, `${pname()} ein Remis anbieten?`));
  $('chDrawAccept').addEventListener('click', () => chessAction('draw', { action: 'accept' }));
  $('chDrawDecline').addEventListener('click', () => chessAction('draw', { action: 'decline' }));
  $('chDrawWithdraw').addEventListener('click', () => chessAction('draw', { action: 'withdraw' }));

  async function newChess(color) {
    $('chMsg').textContent = '';
    try {
      await post('/api/games/chess/new', color ? { color } : {});
      await loadChess();
      burstAt($('chBoard'), 12);
    } catch (err) {
      $('chMsg').textContent = 'Neue Partie ging nicht: ' + errText(err);
      await loadChess().catch(console.error);
    }
  }
  $('chNewBtn').addEventListener('click', () => newChess());
  document.querySelectorAll('.ch-color [data-color]').forEach(b => b.addEventListener('click', () => newChess(b.dataset.color)));

  function burstAt(node, n = 22) {
    const r = node.getBoundingClientRect();
    UI.burst(r.left + r.width / 2, r.top + r.height / 2, n);
  }

  // ======================================================================
  // Sudoku
  // ======================================================================
  const LEVELS = { easy: 'Leicht', medium: 'Mittel', hard: 'Schwer', expert: 'Experte', master: 'Meister', extreme: 'Extrem' };
  const SD_TARGET = { easy: 38, medium: 31, hard: 26, expert: 24, master: 23, extreme: 22 };   // Vorgaben
  const SD_MAX = { easy: 50, medium: 37, hard: 31, expert: 27, master: 25, extreme: 24 };      // muss zu pb_hooks/spiele_lib.js passen
  const box = (r, c) => Math.floor(r / 3) * 3 + Math.floor(c / 3);

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Backtracking mit Bitmasken. fill=true: zufällig füllen und Lösung stehen lassen; sonst Lösungen zählen (bis limit)
  function sdSearch(g, limit, fill) {
    const R = new Int32Array(9), C = new Int32Array(9), X = new Int32Array(9);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const b = 1 << g[i], r = (i / 9) | 0, c = i % 9;
      R[r] |= b; C[c] |= b; X[box(r, c)] |= b;
    }
    let count = 0;
    const rec = () => {
      let best = -1, bm = 0, bn = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const r = (i / 9) | 0, c = i % 9;
        const m = ~(R[r] | C[c] | X[box(r, c)]) & 0x3FE;
        let n = 0, t = m;
        while (t) { t &= t - 1; n++; }
        if (n < bn) { bn = n; bm = m; best = i; if (n <= 1) break; }
      }
      if (best < 0) { count++; return count >= limit; }
      if (bn === 0) return false;
      const r = (best / 9) | 0, c = best % 9, x = box(r, c);
      const ds = [];
      for (let d = 1; d <= 9; d++) if (bm & (1 << d)) ds.push(d);
      if (fill) shuffle(ds);
      for (const d of ds) {
        const b = 1 << d;
        g[best] = d; R[r] |= b; C[c] |= b; X[x] |= b;
        const stop = rec();
        if (stop && fill) return true;
        g[best] = 0; R[r] &= ~b; C[c] &= ~b; X[x] &= ~b;
        if (stop) return true;
      }
      return false;
    };
    rec();
    return count;
  }

  function sdGenerate(level) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const sol = new Int8Array(81);
      sdSearch(sol, 1, true);
      const puz = Int8Array.from(sol);
      let givens = 81;
      for (const i of shuffle([...Array(81).keys()])) {
        if (givens <= SD_TARGET[level]) break;
        const v = puz[i];
        puz[i] = 0;
        if (sdSearch(Int8Array.from(puz), 2, false) !== 1) puz[i] = v;
        else givens--;
      }
      if (givens <= SD_MAX[level]) return { puzzle: puz.join(''), solution: sol.join('') };
    }
    throw new Error('Rätsel konnte nicht erzeugt werden');
  }

  let sd = null;          // { id, difficulty, puzzle, solution, cells:int[], notes:int[], elapsed, mistakes, show_errors }
  let sdSel = -1, sdNoteMode = false, sdUndoStack = [], sdBusy = false;
  let sdPick = 0;         // (alt, unbenutzt: früher Zahl zuerst wählen)
  let sdLastErr = -1;     // zuletzt falsch gesetztes Feld (für den Hinweis unter dem Brett)
  // Nachbarn je Feld (gleiche Zeile, Spalte, Block)
  const SD_PEERS = Array.from({ length: 81 }, (_, i) => {
    const r = Math.floor(i / 9), c = i % 9, out = [];
    for (let j = 0; j < 81; j++) { const rj = Math.floor(j / 9), cj = j % 9; if (j !== i && (rj === r || cj === c || box(rj, cj) === box(r, c))) out.push(j); }
    return out;
  });
  // Wo kollidiert die Zahl in Feld i? -> { cells: [...], where: 'Zeile'|'Spalte'|'Block' }
  function sdClashOf(i) {
    const v = sd.cells[i];
    if (!v) return null;
    const cells = SD_PEERS[i].filter(j => sd.cells[j] === v);
    if (!cells.length) return null;
    const r = Math.floor(i / 9), c = i % 9, j = cells[0], rj = Math.floor(j / 9), cj = j % 9;
    return { cells, where: rj === r ? 'dieser Zeile' : cj === c ? 'dieser Spalte' : 'diesem Block' };
  }
  let sdScores = [];
  const sdKey = () => 'wir-sudoku-' + myId();

  // ---------- Sudoku zu zweit: gemeinsames Brett, live über sudoku_coop ----------
  // sd = gerade gezeigtes Brett. Im Koop-Modus ist sd === sdCo und das Solo-Rätsel liegt in sdStash.
  let sdMode = (() => { try { return localStorage.getItem('wir-sd-mode') === 'coop' ? 'coop' : 'solo'; } catch (_) { return 'solo'; } })();
  let sdStash = null, sdCo = null, sdUndoOther = [];
  let sdCoFlash = -1, sdCoDone = '', sdCoSeq = 0;
  const sdCoPending = new Map();  // Feld -> { v, n, seq }: eigene Eingaben, die noch zum Server unterwegs sind
  const soloSd = () => sdMode === 'coop' ? sdStash : sd;
  function setSolo(v) { if (sdMode === 'coop') sdStash = v; else sd = v; }
  const sdCoErr = () => { try { return localStorage.getItem('wir-sdco-err') !== '0'; } catch (_) { return true; } };

  function sdCoFromRec(r) {
    const s = {
      coop: true, id: r.id, rev: r.rev | 0, difficulty: r.difficulty, puzzle: r.puzzle, solution: r.solution,
      cells: r.cells.split('').map(Number),
      notes: Array.isArray(r.notes) && r.notes.length === 81 ? r.notes.map(n => n | 0) : Array(81).fill(0),
      mistakes: r.mistakes || 0, started: r.started || Date.now(), elapsed: 0,
      show_errors: sdCoErr(), sel: r.sel || {}, last: r.last || {},
    };
    s.elapsed = Math.max(0, Math.floor((Date.now() - s.started) / 1000));
    for (const [i, p] of sdCoPending) { s.cells[i] = p.v; s.notes[i] = p.n; } // eigene Eingaben unterwegs drüberlegen
    return s;
  }

  // Server-Stand übernehmen (nur neuere Stände). true = etwas hat sich geändert
  function setCo(rec) {
    if (!rec) return false;
    if (rec.status !== 'active') {
      if (sdCo?.id !== rec.id) return false;       // altes Rätsel, uninteressant
      if (rec.status === 'solved') sdCoSolved(rec);
      sdCo = null; sdCoPending.clear();
      if (sdMode === 'coop') { sd = null; sdUndoStack = []; } else sdUndoOther = [];
      return true;
    }
    if (sdCo?.id === rec.id && (rec.rev | 0) <= sdCo.rev) return false;
    const prev = sdCo;
    if (prev?.id !== rec.id) { sdCoPending.clear(); if (sdMode === 'coop') sdUndoStack = []; else sdUndoOther = []; }
    sdCo = sdCoFromRec(rec);
    const li = rec.last?.i;
    if (prev?.id === rec.id && rec.last?.by && rec.last.by !== myId() && li >= 0 &&
        (prev.cells[li] !== sdCo.cells[li] || prev.notes[li] !== sdCo.notes[li])) sdCoFlash = li;
    if (sdMode === 'coop') sd = sdCo;
    return true;
  }

  function sdCoSolved(rec) {
    if (sdCoDone === rec.id) return;
    sdCoDone = rec.id;
    if (!isActive('s-sudoku') || document.hidden) return;
    UI.done({ ico: '💞', title: 'Zusammen gelöst!', pts: '+' + rec.points + ' Punkte',
      text: `Für euch beide · ${LEVELS[rec.difficulty]} in ${fmtTime(rec.seconds)} min` + (rec.mistakes ? ` · ${rec.mistakes} Fehler` : ' · ohne Fehler ✨') });
    UI.burst(window.innerWidth / 2, window.innerHeight / 2, 30);
  }

  async function loadCoop() {
    const list = await pb.collection('sudoku_coop').getList(1, 1, { filter: "status = 'active'", sort: '-created' });
    const rec = list.items[0];
    if (rec) setCo(rec);
    else if (sdCo) { sdCo = null; if (sdMode === 'coop') sd = null; }
    renderSudoku();
    renderHub();
  }

  function onCoopEvent(rec) {
    const fresh = rec.status === 'active' && sdCo?.id !== rec.id;
    if (!setCo(rec)) return;
    // die andere Person hat ein gemeinsames Rätsel gestartet -> beim nächsten Öffnen gleich zu zweit
    if (fresh && rec.a !== myId() && !isActive('s-sudoku')) sdSetMode('coop', true);
    if (isActive('s-sudoku')) renderSudoku();
    renderHub();
  }

  // Eingaben nacheinander an den Server (gleiche Reihenfolge wie getippt)
  let sdCoQueue = Promise.resolve();
  function coopSend(op) {
    const co = sdCo;
    if (!co) return;
    const seq = ++sdCoSeq;
    if (op.t !== 'sel') sdCoPending.set(op.i, { v: co.cells[op.i], n: co.notes[op.i], seq });
    const done = () => { if (op.t !== 'sel' && sdCoPending.get(op.i)?.seq === seq) sdCoPending.delete(op.i); };
    sdCoQueue = sdCoQueue.then(async () => {
      try {
        const rec = await post(`/api/games/sudoku/coop/${co.id}/act`, op);
        done();
        if (setCo(rec) && sdMode === 'coop' && isActive('s-sudoku')) renderSudoku();
        renderHub();
      } catch (err) {
        done();
        console.error(err);
        if (op.t !== 'sel' && $('sdMsg')) { $('sdMsg').className = 'sd-msg bad'; $('sdMsg').textContent = 'Ging nicht: ' + errText(err); }
        await loadCoop().catch(console.error);
      }
    });
  }

  async function coopStart(level) {
    if (sdBusy) return;
    sdBusy = true;
    $('sdGenMsg').textContent = 'Rätsel für euch wird gemischt … 🎲';
    await UI.wait(30);
    try {
      const g = sdGenerate(level);
      const rec = await post('/api/games/sudoku/coop/new', { difficulty: level, puzzle: g.puzzle, solution: g.solution });
      setCo(rec);
      sdSel = -1; sdNoteMode = false; sdPick = 0; sdLastErr = -1;
      $('sdGenMsg').textContent = '';
      renderSudoku();
      renderHub();
    } catch (err) {
      $('sdGenMsg').textContent = 'Ging nicht: ' + errText(err);
    } finally {
      sdBusy = false;
    }
  }

  function sdSetMode(m, quiet) {
    if (m === sdMode) return;
    if (m === 'coop') { sdStash = sd; sd = sdCo; } else { sd = sdStash; sdStash = null; }
    sdMode = m;
    [sdUndoStack, sdUndoOther] = [sdUndoOther, sdUndoStack];
    sdSel = -1; sdPick = 0; sdLastErr = -1; sdNoteMode = false;
    $('sdGenMsg').textContent = '';
    try { localStorage.setItem('wir-sd-mode', m); } catch (_) {}
    if (!quiet) { renderSudoku(); renderRank(); }
  }
  document.querySelectorAll('#sdModes .chip-btn').forEach(b => b.addEventListener('click', () => sdSetMode(b.dataset.mode)));

  function sdFromRec(r) {
    return {
      id: r.id, difficulty: r.difficulty, puzzle: r.puzzle, solution: r.solution,
      cells: r.cells.split('').map(Number),
      notes: Array.isArray(r.notes) && r.notes.length === 81 ? r.notes.map(n => n | 0) : Array(81).fill(0),
      elapsed: r.elapsed || 0, mistakes: r.mistakes || 0, show_errors: !!r.show_errors,
    };
  }
  const sdData = s => ({
    difficulty: s.difficulty, puzzle: s.puzzle, solution: s.solution, cells: s.cells.join(''),
    notes: s.notes, elapsed: s.elapsed, mistakes: s.mistakes, show_errors: s.show_errors,
  });

  async function loadSudoku() {
    const [prog, scores] = await Promise.all([
      pb.collection('sudoku_progress').getFullList({ filter: pb.filter('user = {:u}', { u: myId() }) }),
      pb.collection('sudoku_scores').getFullList({ sort: '-created' }),
    ]);
    sdScores = scores;
    const rec = prog[0];
    const cur = soloSd();
    if (!rec) { setSolo(null); try { localStorage.removeItem(sdKey()); } catch (_) {} }
    else if (!cur || cur.id !== rec.id || rec.elapsed > cur.elapsed) {
      let next = sdFromRec(rec), newer = false;
      // ungespeicherter Stand auf diesem Handy ist neuer? -> den nehmen
      try {
        const local = JSON.parse(localStorage.getItem(sdKey()) || 'null');
        if (local && local.id === rec.id && local.puzzle === rec.puzzle && local.elapsed > rec.elapsed) { next = local; newer = true; }
      } catch (_) {}
      setSolo(next);
      if (newer) sdSaveSoon();
      if (sdMode === 'solo') sdUndoStack = []; else sdUndoOther = [];
    }
    renderSudoku();
    renderRank();
    renderHub();
  }

  let sdDirty = false, sdSaveT = null, sdSaving = null;
  function sdLocal() { const s = soloSd(); try { if (s) localStorage.setItem(sdKey(), JSON.stringify(s)); } catch (_) {} }
  function sdSaveSoon(ms = 1500) {
    sdDirty = true;
    sdLocal();
    clearTimeout(sdSaveT);
    sdSaveT = setTimeout(() => sdSave().catch(console.error), ms);
  }
  async function sdSave() {
    clearTimeout(sdSaveT);
    const s = soloSd();
    if (!s || !s.id || !sdDirty) return;
    if (sdSaving) await sdSaving.catch(() => {});
    sdDirty = false;
    sdSaving = pb.collection('sudoku_progress').update(s.id, sdData(s));
    try { await sdSaving; } catch (err) { sdDirty = true; throw err; } finally { sdSaving = null; }
  }

  async function sdStart(level) {
    if (sdBusy) return;
    sdBusy = true;
    $('sdGenMsg').textContent = 'Rätsel wird gemischt … 🎲';
    await UI.wait(30);
    try {
      const g = sdGenerate(level);
      const data = {
        user: myId(), difficulty: level, puzzle: g.puzzle, solution: g.solution, cells: g.puzzle,
        notes: Array(81).fill(0), elapsed: 0, mistakes: 0, show_errors: soloSd()?.show_errors ?? true,
      };
      const old = await pb.collection('sudoku_progress').getFullList({ filter: pb.filter('user = {:u}', { u: myId() }) });
      const rec = old[0] ? await pb.collection('sudoku_progress').update(old[0].id, data) : await pb.collection('sudoku_progress').create(data);
      setSolo(sdFromRec(rec));
      sdSel = -1; sdUndoStack = []; sdNoteMode = false; sdDirty = false; sdPick = 0; sdLastErr = -1;
      sdLocal();
      $('sdGenMsg').textContent = '';
      renderSudoku();
      renderHub();
    } catch (err) {
      $('sdGenMsg').textContent = 'Ging nicht: ' + errText(err);
    } finally {
      sdBusy = false;
    }
  }
  document.querySelectorAll('.sd-level').forEach(b => b.addEventListener('click', () => sdMode === 'coop' ? coopStart(b.dataset.level) : sdStart(b.dataset.level)));
  $('sdNewBtn').addEventListener('click', async () => {
    if (sdMode === 'coop') {
      if (!sdCo || !confirm('Das gemeinsame Rätsel für euch beide beenden?')) return;
      try { setCo(await post(`/api/games/sudoku/coop/${sdCo.id}/end`, {})); } catch (err) { console.error(err); await loadCoop().catch(() => {}); }
      renderSudoku(); renderHub();
      return;
    }
    if (!confirm('Dieses Rätsel abbrechen und ein neues anfangen?')) return;
    try {
      if (sd?.id) await pb.collection('sudoku_progress').delete(sd.id);
    } catch (err) { console.error(err); }
    setSolo(null);
    try { localStorage.removeItem(sdKey()); } catch (_) {}
    renderSudoku();
    renderHub();
  });

  function renderSudoku() {
    const coop = sdMode === 'coop';
    document.querySelectorAll('#sdModes .chip-btn').forEach(b => {
      const on = b.dataset.mode === sdMode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    $('sdCoopDot').hidden = coop || !sdCo;
    $('sdCoopNote').hidden = !coop;
    $('sdNewBtn').textContent = coop ? '🛑 Gemeinsames Rätsel beenden' : '🔄 Neues Rätsel';
    $('sdNewBtn').style.display = coop && !sdCo ? 'none' : '';
    $('sdStart').hidden = !!sd;
    $('sdGame').hidden = !sd;
    window.WIR_SHOP?.applyLooks();
    if (!sd) return;
    $('sdMate').hidden = !sd.coop;
    if (sd.coop) $('sdMate').textContent = '💞 mit ' + pname();
    $('sdTip').style.display = sd.coop ? 'none' : '';
    $('sdLevel').textContent = LEVELS[sd.difficulty];
    $('sdTime').textContent = '⏱ ' + fmtTime(sd.elapsed);
    $('sdMist').textContent = 'Fehler ' + sd.mistakes;
    $('sdShowErr').checked = sd.show_errors;
    $('sdNotes').classList.toggle('on', sdNoteMode);
    $('sdNotes').setAttribute('aria-pressed', sdNoteMode);
    $('sdNoteFlag').textContent = sdNoteMode ? 'ON' : 'OFF';
    renderSdGrid();
    renderSdPad();
  }

  // Hinweiszeile unter dem Brett: Fehlerursache oder kurze Bedienhilfe

  function renderSdMsg(clash) {
    const m = $('sdMsg');
    if (!m) return;
    m.className = 'sd-msg';
    const i = sdLastErr;
    if (sd.show_errors && i >= 0 && sd.cells[i] && String(sd.cells[i]) !== sd.solution[i]) {
      const c = sdClashOf(i), v = sd.cells[i];
      m.classList.add('bad');
      m.textContent = c ? `✗ Die ${v} gibt es schon in ${c.where} – rot umrandet.` : `✗ Die ${v} passt hier nicht – sie führt später zu einem Widerspruch.`;
      return;
    }
    const wrong = sd.show_errors ? sd.cells.filter((v, k) => v && String(v) !== sd.solution[k]).length : 0;
    if (wrong) { m.classList.add('bad'); m.textContent = `✗ ${wrong} ${wrong === 1 ? 'Feld ist' : 'Felder sind'} noch falsch` + (clash.size ? ' · doppelte Zahlen sind rot umrandet' : ''); return; }
    m.textContent = sdNoteMode ? '✏️ Notizen an – Zahlen landen als kleine Notiz im Feld' : sdSel < 0 ? 'Feld antippen, dann unten die Zahl wählen' : '';
  }

  // Brett und Zahlenleiste werden nur einmal gebaut und danach nur aktualisiert
  // (kein Neuaufbau bei jedem Live-Update -> nichts springt, Fokus bleibt)
  function sdCellsEls() {
    const g = $('sdGrid');
    if (g.children.length !== 81) {
      const cells = [];
      for (let i = 0; i < 81; i++) { const b = el('button', 'sd-cell'); b.type = 'button'; b.dataset.i = i; cells.push(b); }
      g.replaceChildren(...cells);
    }
    return g.children;
  }

  function renderSdGrid() {
    const selVal = sdSel >= 0 ? sd.cells[sdSel] : 0;
    const sr = Math.floor(sdSel / 9), sc = sdSel % 9;
    // doppelte Zahlen in Zeile/Spalte/Block (nur wenn Fehler angezeigt werden)
    const clash = new Set();
    if (sd.show_errors) for (let i = 0; i < 81; i++) if (sd.cells[i]) for (const j of SD_PEERS[i]) if (sd.cells[j] === sd.cells[i]) { clash.add(i); clash.add(j); }
    const errClash = sdLastErr >= 0 && sd.show_errors ? (sdClashOf(sdLastErr)?.cells || []) : [];
    const mate = sd.coop ? (Object.entries(sd.sel || {}).find(([k]) => k !== myId())?.[1] ?? -1) : -1;
    const els = sdCellsEls();
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9), c = i % 9;
      const b = els[i];
      const cls = ['sd-cell'];
      if (c % 3 === 2 && c < 8) cls.push('br');
      if (r % 3 === 2 && r < 8) cls.push('bb');
      const v = sd.cells[i];
      if (sd.puzzle[i] !== '0') cls.push('given');
      if (sdSel >= 0) {
        if (i === sdSel) cls.push('sel');
        else if (r === sr || c === sc || box(r, c) === box(sr, sc)) cls.push('peer');
      }
      if (v && v === selVal && i !== sdSel) cls.push('same');
      if (clash.has(i)) cls.push('clash');
      if (errClash.includes(i)) cls.push('cause');
      if (i === mate) cls.push('mate');
      if (sd.coop && i === sdCoFlash) cls.push('flash');
      if (v && sd.show_errors && String(v) !== sd.solution[i]) cls.push('err');
      const name = cls.join(' ');
      if (b.className !== name) b.className = name;
      // Inhalt nur ändern, wenn er sich wirklich unterscheidet
      const key = v ? 'v' + v : sd.notes[i] ? 'n' + sd.notes[i] + ':' + (selVal || 0) : '';
      if (b.dataset.k === key) continue;
      b.dataset.k = key;
      if (v) b.textContent = v;
      else if (sd.notes[i]) {
        const n = el('span', 'sd-notes');
        for (let d = 1; d <= 9; d++) n.append(el('i', selVal === d && sd.notes[i] & (1 << d) ? 'hl' : '', sd.notes[i] & (1 << d) ? String(d) : ''));
        b.replaceChildren(n);
      } else b.replaceChildren();
    }
    sdCoFlash = -1;
    renderSdMsg(clash);
  }

  function renderSdPad() {
    const counts = Array(10).fill(0);
    sd.cells.forEach((v, i) => { if (v && String(v) === sd.solution[i]) counts[v]++; });
    const pad = $('sdPad');
    if (pad.children.length !== 9) {
      pad.replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
        const b = el('button', 'sd-num');
        b.type = 'button';
        b.dataset.d = d;
        b.setAttribute('aria-label', 'Zahl ' + d);
        b.append(el('b', '', String(d)), el('small', '', ''));
        return b;
      }));
    }
    [...pad.children].forEach((b, k) => {
      const d = k + 1, done = counts[d] >= 9;
      b.classList.toggle('done', done);
      b.lastChild.textContent = done ? '✓' : String(9 - counts[d]);
    });
  }

  const sdEditable = i => i >= 0 && sd.puzzle[i] === '0';
  // Richtig eingetragene Zahlen sind gesperrt (nur über Rückgängig änderbar) – nur wenn Fehler angezeigt werden, sonst würde die Sperre Fehler verraten
  const sdLocked = i => !!sd?.show_errors && sdEditable(i) && !!sd.cells[i] && String(sd.cells[i]) === sd.solution[i];
  const sdLockMsg = () => { const m = $('sdMsg'); m.className = 'sd-msg'; m.textContent = '✓ Richtig – nur über Rückgängig änderbar'; };
  // zu zweit nur das eine Feld merken (sonst würde Rückgängig auch Eingaben der anderen Person zurückdrehen)
  const sdSnap = i => sdUndoStack.push(sd.coop ? { i, v: sd.cells[i], n: sd.notes[i] } : { cells: sd.cells.slice(), notes: sd.notes.slice() }) > 200 && sdUndoStack.shift();

  // Feld antippen = auswählen (auch ausgefüllte Felder: gleiche Zahlen leuchten auf)
  $('sdGrid').addEventListener('click', e => {
    const b = e.target.closest('.sd-cell');
    if (!b || !sd) return;
    const i = +b.dataset.i;
    if (i === sdSel) return;
    sdSel = i;
    renderSdGrid();
    if (sd.coop) coopSend({ t: 'sel', i });
  });

  const sdSolved = () => sd && sd.cells.every((v, k) => String(v) === sd.solution[k]);
  function sdInput(d, toggle) {
    if (!sd?.coop && sdSolved()) { sdFinish(); return; } // Speichern war fehlgeschlagen -> nochmal
    if (!sd || !sdEditable(sdSel)) return;
    if (sdLocked(sdSel)) { sdLockMsg(); return; }
    const i = sdSel;
    let op;
    if (sdNoteMode) {
      if (sd.cells[i]) return;
      sdSnap(i);
      sd.notes[i] ^= 1 << d;
      op = { t: 'note', i, d };
    } else if (sd.cells[i] === d) {
      if (!toggle) return;
      sdSnap(i);
      sd.cells[i] = 0;
      if (sdLastErr === i) sdLastErr = -1;
      op = { t: 'erase', i };
    } else {
      sdSnap(i);
      op = { t: 'set', i, v: d };
      sd.cells[i] = d;
      sd.notes[i] = 0;
      if (String(d) !== sd.solution[i]) {
        sd.mistakes++;
        sdLastErr = i;
      } else {
        if (sdLastErr === i) sdLastErr = -1;
        // passende Notizen in Zeile/Spalte/Block entfernen
        const r = Math.floor(i / 9), c = i % 9;
        for (let j = 0; j < 81; j++) {
          const rj = Math.floor(j / 9), cj = j % 9;
          if (rj === r || cj === c || box(rj, cj) === box(r, c)) sd.notes[j] &= ~(1 << d);
        }
      }
    }
    renderSudoku();
    if (sd.show_errors && sdLastErr === i && sd.cells[i]) UI.shake($('sdGrid').children[i]);
    if (sd.coop) { coopSend(op); return; } // gelöst meldet der Server (für beide)
    sdSaveSoon();
    if (sdSolved()) sdFinish();
  }
  // Zahlenleiste: trägt die Zahl ins ausgewählte Feld ein (bzw. setzt/entfernt die Notiz)
  $('sdPad').addEventListener('click', e => {
    const b = e.target.closest('.sd-num');
    if (!b || !sd) return;
    if (!sdEditable(sdSel)) {
      const m = $('sdMsg');
      m.className = 'sd-msg';
      m.textContent = sdSel < 0 ? 'Erst ein leeres Feld antippen 🙂' : 'Vorgegebene Zahlen kann man nicht ändern';
      return;
    }
    sdInput(+b.dataset.d, false);
  });
  $('sdErase').addEventListener('click', () => {
    if (!sd || !sdEditable(sdSel) || (!sd.cells[sdSel] && !sd.notes[sdSel])) return;
    if (sdLocked(sdSel)) { sdLockMsg(); return; }
    sdSnap(sdSel);
    sd.cells[sdSel] = 0; sd.notes[sdSel] = 0;
    renderSudoku();
    if (sd.coop) coopSend({ t: 'erase', i: sdSel }); else sdSaveSoon();
  });
  $('sdUndo').addEventListener('click', () => {
    const s = sdUndoStack.pop();
    if (!s || !sd) return;
    if (sd.coop) {
      if (s.i === undefined || !sdEditable(s.i)) return;
      sd.cells[s.i] = s.v; sd.notes[s.i] = s.n; sdSel = s.i;
      renderSudoku();
      coopSend({ t: 'restore', i: s.i, v: s.v, n: s.n });
      return;
    }
    sd.cells = s.cells; sd.notes = s.notes;
    renderSudoku(); sdSaveSoon();
  });
  $('sdNotes').addEventListener('click', () => { sdNoteMode = !sdNoteMode; renderSudoku(); });
  $('sdShowErr').addEventListener('change', () => {
    if (!sd) return;
    sd.show_errors = $('sdShowErr').checked;
    renderSudoku();
    // zu zweit: Einstellung nur für dieses Handy
    if (sd.coop) { try { localStorage.setItem('wir-sdco-err', sd.show_errors ? '1' : '0'); } catch (_) {} } else sdSaveSoon();
  });

  // 💡 Tipp (kostet Coins, Server deckt ein sinnvolles Feld auf; Ergebnis bekommt 💡 in der Rangliste)
  $('sdTip').addEventListener('click', async () => {
    if (!sd || sd.coop || sdSolved()) return;
    await sdSave().catch(() => {});
    const r = await window.WIR_SHOP?.buyTip('sudoku', sd.id, { cells: sd.cells.join('') });
    if (!r?.hint || sd?.coop) return;
    sdSnap();
    sd.cells[r.hint.i] = r.hint.v;
    sd.notes[r.hint.i] = 0;
    sdSel = r.hint.i;
    renderSudoku();
    const c = $('sdGrid').children[r.hint.i];
    c?.classList.add('tip');
    setTimeout(() => c?.classList.remove('tip'), 1600);
    sdSaveSoon();
    if (sdSolved()) sdFinish();
  });
  async function sdFinish() {
    const done = sd;
    try {
      const score = await post('/api/games/sudoku/finish', { cells: done.cells.join(''), elapsed: done.elapsed, mistakes: done.mistakes });
      setSolo(null);
      try { localStorage.removeItem(sdKey()); } catch (_) {}
      UI.done({ title: 'Gelöst!', pts: '+' + score.points + ' Punkte', text: `${LEVELS[score.difficulty]} in ${fmtTime(score.seconds)} min` +
        (score.mistakes ? ` · ${score.mistakes} ${score.mistakes === 1 ? 'Fehler' : 'Fehler'}` : ' · ohne Fehler ✨') });
      UI.burst(window.innerWidth / 2, window.innerHeight / 2, 30);
      await loadSudoku();
    } catch (err) {
      $('sdMist').textContent = 'Speichern ging nicht – tipp eine Zahl';
      console.error(err);
    }
  }

  // läuft nur, wenn Sudoku offen und die App sichtbar ist
  setInterval(() => {
    if (!sd || document.hidden || !isActive('s-sudoku')) return;
    // zu zweit: echte Zeit seit Start (vom Server)
    if (sd.coop) { sd.elapsed = Math.max(0, Math.floor((Date.now() - sd.started) / 1000)); $('sdTime').textContent = '⏱ ' + fmtTime(sd.elapsed); return; }
    if (sdSolved()) return;
    sd.elapsed++;
    $('sdTime').textContent = '⏱ ' + fmtTime(sd.elapsed);
    if (sd.elapsed % 15 === 0) sdSaveSoon(100); else sdLocal();
  }, 1000);

  function renderRank() {
    const people = [userById(myId()), partner()].filter(Boolean);
    const stats = people.map(u => {
      const mine = sdScores.filter(s => s.user === u.id);
      const per = {};
      for (const l of Object.keys(LEVELS)) {
        const ls = mine.filter(s => s.difficulty === l);
        per[l] = { n: ls.length, best: ls.length ? Math.min(...ls.map(s => s.seconds)) : null };
      }
      return { u, points: mine.reduce((s, x) => s + x.points, 0), solved: mine.length, per };
    });
    const lead = stats.length === 2 && stats[0].points !== stats[1].points ? (stats[0].points > stats[1].points ? 0 : 1) : -1;
    const card = el('div', 'rank-card glass');
    const head = el('div', 'rank-row rank-head');
    head.append(el('span', ''));
    stats.forEach((s, k) => {
      const h = el('span', 'rank-who');
      h.append(avatar(s.u), el('b', '', (k === lead ? '👑 ' : '') + (s.u.id === myId() ? 'Du' : s.u.name)));
      head.append(h);
    });
    card.append(head);
    const row = (label, fn, strong) => {
      const r = el('div', 'rank-row' + (strong ? ' strong' : ''));
      r.append(el('span', 'rank-lbl', label));
      stats.forEach(s => r.append(el('span', 'rank-val', fn(s))));
      card.append(r);
    };
    row('Punkte', s => String(s.points), true);
    row('Gelöst', s => String(s.solved));
    row('davon mit 💡', s => String(sdScores.filter(x => x.user === s.u.id && x.hints > 0).length));
    row('zu zweit 💞', s => String(sdScores.filter(x => x.user === s.u.id && x.coop).length));
    for (const [l, name] of Object.entries(LEVELS)) row(name, s => s.per[l].n ? `${s.per[l].n}× · ⏱ ${fmtTime(s.per[l].best)}` : '–');
    $('sdRank').replaceChildren(card);
  }

  // ======================================================================
  // Tic Tac Toe
  // ======================================================================
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winLine = b => LINES.find(l => b[l[0]] !== '-' && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) || null;
  let tttGames = [];
  let tttSeg = 'ai', tttLevel = 'easy';
  try { tttLevel = localStorage.getItem('wir-ttt-level') || 'easy'; } catch (_) {}
  const ai = { board: Array(9).fill('-'), turn: 'x', starter: 'x', done: false, line: null };

  async function loadTtt() {
    tttGames = await pb.collection('ttt_games').getFullList({ sort: '-created' });
    renderTtt();
    renderHub();
  }
  const pvpGame = () => tttGames.find(g => g.mode === 'pvp');
  const myTttTurn = () => { const g = pvpGame(); return g?.status === 'active' && g.turn === myId(); };

  function markSvg(m, color) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 100 100');
    s.setAttribute('class', 'mark mark-' + m);
    s.style.setProperty('--mc', color);
    s.innerHTML = m === 'x' ? '<path d="M28 28l44 44M72 28L28 72"/>' : '<circle cx="50" cy="50" r="24"/>';
    return s;
  }

  function renderBoard(boxEl, board, colors, line, clickable) {
    const cells = board.map((v, i) => {
      const b = el('button', 'ttt-cell');
      b.type = 'button';
      b.dataset.i = i;
      b.disabled = !clickable || v !== '-';
      if (v !== '-') b.append(markSvg(v, colors[v]));
      return b;
    });
    boxEl.replaceChildren(...cells);
    if (line) {
      const c = i => [(i % 3) * 100 / 3 + 100 / 6, Math.floor(i / 3) * 100 / 3 + 100 / 6];
      const [x1, y1] = c(line[0]), [x2, y2] = c(line[2]);
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 100 100');
      s.setAttribute('class', 'win-line');
      s.innerHTML = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" pathLength="100"/>`;
      boxEl.append(s);
    }
    boxEl.classList.toggle('playable', !!clickable);
  }

  const hearts = () => window.WIR_HEARTS || { me: '#ff5fa2', partner: '#3b9eff' };

  function renderTtt() {
    document.querySelectorAll('[data-tseg]').forEach(b => b.classList.toggle('on', b.dataset.tseg === tttSeg));
    $('tttAiPane').hidden = tttSeg !== 'ai';
    $('tttPvpPane').hidden = tttSeg !== 'pvp';
    document.querySelectorAll('#tttLevels [data-level]').forEach(b => b.classList.toggle('on', b.dataset.level === tttLevel));

    // gegen die KI
    const res = tttGames.filter(g => g.mode === 'ai' && g.level === tttLevel);
    tiles($('tttAiTiles'), [
      { label: 'DU', value: res.filter(g => g.result === 'win').length, tone: 'me' },
      { label: 'UNENTSCHIEDEN', value: res.filter(g => g.result === 'draw').length },
      { label: 'KI', value: res.filter(g => g.result === 'loss').length, tone: 'them' },
    ]);
    const aiColors = { x: hearts().me, o: 'var(--ink-faint)' };
    renderBoard($('tttAiBoard'), ai.board, aiColors, ai.line, !ai.done && ai.turn === 'x');
    $('tttAiStatus').textContent = ai.done
      ? (ai.line ? (ai.board[ai.line[0]] === 'x' ? 'Du hast gewonnen 🎉' : 'Die KI hat gewonnen 🤖') : 'Unentschieden 🤝')
      : ai.turn === 'x' ? 'Du bist dran ✕' : 'KI denkt nach …';
    $('tttAiNew').hidden = !ai.done;

    // gegeneinander
    const pvp = tttGames.filter(g => g.mode === 'pvp' && g.status !== 'active');
    const won = pvp.filter(g => g.winner === myId()).length, lost = pvp.filter(g => g.winner && g.winner !== myId()).length;
    tiles($('tttPvpTiles'), [
      { label: 'DU', value: won, tone: 'me' },
      { label: 'UNENTSCHIEDEN', value: pvp.length - won - lost },
      { label: pname().toUpperCase(), value: lost, tone: 'them' },
    ]);
    const g = pvpGame();
    const board = (g?.board || '---------').split('');
    const colors = g ? { x: g.x === myId() ? hearts().me : hearts().partner, o: g.o === myId() ? hearts().me : hearts().partner } : { x: hearts().me, o: hearts().partner };
    const line = g?.status === 'won' && Array.isArray(g.line) && g.line.length === 3 ? g.line : null;
    renderBoard($('tttPvpBoard'), board, colors, line, myTttTurn() && !tttBusy);
    const myMark = g && (g.x === myId() ? '✕' : '◯');
    let st;
    if (!g) st = 'Noch kein Spiel – fang eins an 💗';
    else if (g.status === 'active') st = g.turn === myId() ? `Du bist am Zug ${myMark}` : `${pname()} ist am Zug`;
    else if (g.status === 'won') st = g.winner === myId() ? 'Du hast gewonnen 🎉' : `${pname()} hat gewonnen`;
    else if (g.status === 'resigned') st = g.winner === myId() ? `${pname()} hat aufgegeben – du gewinnst 🎉` : 'Du hast aufgegeben';
    else st = 'Unentschieden 🤝';
    $('tttPvpStatus').textContent = st;
    $('tttPvpStatus').classList.toggle('hot', myTttTurn());
    $('tttPvpNew').hidden = g?.status === 'active';
    $('tttPvpResign').hidden = g?.status !== 'active';
    if (started) syncTurns();
  }

  document.querySelectorAll('[data-tseg]').forEach(b => b.addEventListener('click', () => { tttSeg = b.dataset.tseg; renderTtt(); }));
  document.querySelectorAll('#tttLevels [data-level]').forEach(b => b.addEventListener('click', () => {
    tttLevel = b.dataset.level;
    try { localStorage.setItem('wir-ttt-level', tttLevel); } catch (_) {}
    aiReset();
  }));

  // ---------- KI ----------
  function minimax(b, player, depth) {
    const l = winLine(b);
    if (l) return { score: b[l[0]] === 'o' ? 10 - depth : depth - 10 };
    if (!b.includes('-')) return { score: 0 };
    let best = null;
    for (let i = 0; i < 9; i++) {
      if (b[i] !== '-') continue;
      b[i] = player;
      const r = minimax(b, player === 'o' ? 'x' : 'o', depth + 1);
      b[i] = '-';
      if (!best || (player === 'o' ? r.score > best.score : r.score < best.score)) best = { score: r.score, i };
    }
    return best;
  }
  function finding(b, mark) {
    for (const l of LINES) {
      const v = l.map(i => b[i]);
      if (v.filter(x => x === mark).length === 2 && v.includes('-')) return l[v.indexOf('-')];
    }
    return -1;
  }
  function aiPick(b) {
    const free = b.map((v, i) => v === '-' ? i : -1).filter(i => i >= 0);
    const rnd = () => free[Math.floor(Math.random() * free.length)];
    if (tttLevel === 'easy') {
      const w = finding(b, 'o');
      return w >= 0 && Math.random() < 0.5 ? w : rnd();
    }
    if (tttLevel === 'medium') {
      const w = finding(b, 'o'); if (w >= 0) return w;
      const k = finding(b, 'x'); if (k >= 0) return k;
      if (Math.random() < 0.4) return minimax(b.slice(), 'o', 0).i;
      return b[4] === '-' && Math.random() < 0.6 ? 4 : rnd();
    }
    if (free.length === 9) return [0, 2, 4, 6, 8][Math.floor(Math.random() * 5)];
    return minimax(b.slice(), 'o', 0).i;
  }

  function aiCheckEnd() {
    const l = winLine(ai.board);
    if (!l && ai.board.includes('-')) return false;
    ai.done = true;
    ai.line = l;
    const result = !l ? 'draw' : ai.board[l[0]] === 'x' ? 'win' : 'loss';
    post('/api/games/ttt/ai', { level: tttLevel, result, board: ai.board.join(''), line: l || [] })
      .then(() => loadTtt()).catch(console.error);
    if (result === 'win') setTimeout(() => burstAt($('tttAiBoard')), 350);
    return true;
  }

  function aiReset() {
    ai.starter = ai.starter === 'x' ? 'o' : 'x';
    ai.board = Array(9).fill('-');
    ai.done = false; ai.line = null;
    ai.turn = ai.starter;
    renderTtt();
    if (ai.turn === 'o') aiMove();
  }
  function aiMove() {
    setTimeout(() => {
      if (ai.done || ai.turn !== 'o') return;
      ai.board[aiPick(ai.board)] = 'o';
      ai.turn = 'x';
      aiCheckEnd();
      renderTtt();
    }, 450);
  }
  $('tttAiBoard').addEventListener('click', e => {
    const b = e.target.closest('.ttt-cell');
    if (!b || ai.done || ai.turn !== 'x' || ai.board[+b.dataset.i] !== '-') return;
    ai.board[+b.dataset.i] = 'x';
    ai.turn = 'o';
    if (!aiCheckEnd()) aiMove();
    renderTtt();
  });
  $('tttAiNew').addEventListener('click', aiReset);
  ai.starter = 'o'; // aiReset dreht -> erstes Spiel fängst du an
  ai.board = Array(9).fill('-');

  // ---------- gegeneinander ----------
  let tttBusy = false;
  $('tttPvpBoard').addEventListener('click', async e => {
    const b = e.target.closest('.ttt-cell');
    const g = pvpGame();
    if (!b || tttBusy || !myTttTurn()) return;
    const i = +b.dataset.i;
    const board = g.board.split('');
    if (board[i] !== '-') return;
    const ply = board.filter(c => c !== '-').length;
    board[i] = g.x === myId() ? 'x' : 'o';
    g.board = board.join('');
    g.turn = '';
    tttBusy = true;
    $('tttMsg').textContent = '';
    renderTtt();
    try {
      const rec = await post(`/api/games/ttt/${g.id}/move`, { cell: i, ply });
      tttGames = tttGames.map(x => x.id === rec.id ? rec : x);
      tttBusy = false;
      renderTtt();
      renderHub();
      if (rec.status === 'won' && rec.winner === myId()) setTimeout(() => burstAt($('tttPvpBoard')), 350);
    } catch (err) {
      tttBusy = false;
      $('tttMsg').textContent = 'Ging nicht: ' + errText(err);
      await loadTtt().catch(console.error);
    }
  });
  $('tttPvpNew').addEventListener('click', async () => {
    $('tttMsg').textContent = '';
    try { await post('/api/games/ttt/new'); await loadTtt(); }
    catch (err) { $('tttMsg').textContent = 'Ging nicht: ' + errText(err); await loadTtt().catch(console.error); }
  });
  $('tttPvpResign').addEventListener('click', async () => {
    if (!confirm('Wirklich aufgeben?')) return;
    try { await post(`/api/games/ttt/${pvpGame().id}/resign`); await loadTtt(); }
    catch (err) { $('tttMsg').textContent = 'Ging nicht: ' + errText(err); }
  });

  // ======================================================================
  // Übersicht: kurze Statuszeile + Badge pro Karte („Du bist dran“, „Läuft“)
  // ======================================================================
  // Badge setzen: tone 'hot' = du bist dran, 'run' = läuft, '' = keins
  function badge(id, text, tone) {
    const b = $(id);
    if (!b) return;
    b.textContent = text || '';
    b.className = 'g-badge' + (tone ? ' ' + tone : '');
    b.hidden = !text;
    b.closest('.g-card')?.classList.toggle('hot', tone === 'hot');
  }
  window.WIR_BADGE = badge; // mono-ui.js, casino.js

  function renderHub() {
    if (!started) return;
    // Schach
    let cs;
    if (cg?.status === 'active') {
      const zug = Math.floor((cg.moves?.length || 0) / 2) + 1;
      cs = cg.draw_offer && cg.draw_offer !== myId() ? `🤝 ${pname()} bietet Remis an` : `Zug ${zug}`;
    } else cs = 'Gegeneinander';
    $('gcChessStatus').textContent = cs;
    // Sudoku
    const so = soloSd();
    $('gcSudokuStatus').textContent = sdCo ? `💞 Zu zweit · ${LEVELS[sdCo.difficulty]}` : so ? `${LEVELS[so.difficulty]} · ${fmtTime(so.elapsed)} min` : 'Leicht bis Extrem';
    badge('gbSudoku', sdCo ? 'Zu zweit' : so ? 'Läuft' : '', sdCo || so ? 'run' : '');
    // Tic Tac Toe
    const g = pvpGame();
    $('gcTttStatus').textContent = g?.status === 'active' ? 'Gegeneinander' : 'KI oder gegeneinander';
    syncTurns();
  }

  // ======================================================================
  // Wer ist dran? Punkt am Tab, App-Symbol, Hinweis auf Start, Badge, kurze Einblendung
  // ======================================================================
  const TURN_NAME = { chess: 'Schach', ttt: 'Tic Tac Toe', mono: 'Herzstadt', poker: 'Poker' };
  const TURN_SCREEN = { chess: 's-chess', ttt: 's-ttt', mono: 's-mono', poker: 's-poker' };
  const TURN_BADGE = { chess: 'gbChess', ttt: 'gbTtt', mono: 'gbMono', poker: 'gbPokerDuo' };
  const turns = {};       // k -> true, wenn ich gerade etwas tun muss
  const waitsOn = {};     // k -> true, wenn die andere Person dran ist (Erinnern möglich)

  function syncTurns() {
    const ttt = pvpGame();
    setTurn('chess', myChessTurn() || !!(cg?.status === 'active' && cg.draw_offer && cg.draw_offer !== myId()),
      cg?.status === 'active' && chessMine() && !!cg.turn && cg.turn !== myId());
    setTurn('ttt', myTttTurn(), ttt?.status === 'active' && !!ttt.turn && ttt.turn !== myId());
  }

  // mono-ui.js meldet Herzstadt per Event
  document.addEventListener('wir:turn', e => setTurn(e.detail.k, e.detail.on, e.detail.waiting));

  function setTurn(k, on, waiting) {
    const was = turns[k];
    if (isHidden(k)) { on = false; waiting = false; } // versteckte Spiele erzeugen keine Hinweise
    turns[k] = !!on;
    waitsOn[k] = !!waiting;
    // neu dran, während die App offen ist, aber woanders -> kurz einblenden
    if (was === false && on && !document.hidden && !isActive(TURN_SCREEN[k]) && !isActive('s-games')) turnToast(k);
    renderTurns();
  }

  function renderTurns() {
    const mine = Object.keys(TURN_NAME).filter(k => turns[k]);
    $('navGameDot').hidden = !mine.length;
    try {
      if (navigator.setAppBadge) mine.length ? navigator.setAppBadge(mine.length) : navigator.clearAppBadge();
    } catch (_) { /* nicht unterstützt */ }
    for (const k of Object.keys(TURN_NAME)) badge(TURN_BADGE[k], turns[k] ? 'Du bist dran' : waitsOn[k] ? 'Läuft' : '', turns[k] ? 'hot' : waitsOn[k] ? 'run' : '');
    const b = $('homeTurns');
    if (b) {
      b.hidden = !mine.length;
      b.dataset.go = mine.length === 1 ? TURN_SCREEN[mine[0]] : 's-games';
      b.replaceChildren(el('span', 'tb-ico', '🎲'), el('span', 'tb-text', 'Du bist am Zug: ' + mine.map(k => TURN_NAME[k]).join(' · ')), el('span', 'tb-go', '›'));
    }
    document.querySelectorAll('[data-nudge]').forEach(renderNudge);
  }


  let toastTimer = 0;
  function turnToast(k) {
    let t = $('turnToast');
    if (!t) {
      t = el('button', 'turn-toast glass');
      t.id = 'turnToast'; t.type = 'button';
      t.addEventListener('click', () => { t.classList.remove('show'); UI.show(t.dataset.go); });
      document.body.append(t);
    }
    t.dataset.go = TURN_SCREEN[k];
    t.textContent = `🎲 ${TURN_NAME[k]}: Du bist am Zug`;
    requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 4500);
  }

  // ---------- Erinnern ----------
  const NUDGE_GAP = 10 * 60 * 1000;
  const nudgeKey = k => 'wir-nudge-' + k;
  const nudgedAt = k => { try { return +localStorage.getItem(nudgeKey(k)) || 0; } catch (_) { return 0; } };
  let nudgeTimer = 0;

  function renderNudge(b) {
    const k = b.dataset.nudge;
    b.hidden = !waitsOn[k];
    if (b.hidden || b.classList.contains('busy')) return;
    const left = nudgedAt(k) + NUDGE_GAP - Date.now();
    b.disabled = left > 0;
    b.textContent = left > 0 ? `🔔 Erinnert – wieder in ${Math.ceil(left / 60000)} Min.` : `🔔 ${pname()} erinnern`;
    // Countdown nachziehen
    if (left > 0) { clearTimeout(nudgeTimer); nudgeTimer = setTimeout(renderTurns, Math.min(left, 30000)); }
  }

  document.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', async () => {
    const k = b.dataset.nudge;
    b.classList.add('busy'); b.disabled = true;
    b.textContent = '🔔 …';
    try {
      await post('/api/games/nudge', { game: k });
      try { localStorage.setItem(nudgeKey(k), String(Date.now())); } catch (_) {}
      b.textContent = '💌 Erinnerung geschickt';
      const r = b.getBoundingClientRect(); UI.burst(r.left + r.width / 2, r.top + r.height / 2, 12);
      await new Promise(res => setTimeout(res, 1800));
    } catch (err) {
      // Server kennt die Pause besser (z. B. anderes Gerät) -> merken
      if (err?.status === 429) { try { localStorage.setItem(nudgeKey(k), String(Date.now() - NUDGE_GAP + 60000 * (+(/(\d+) Min/.exec(errText(err)) || [0, 10])[1]))); } catch (_) {} }
      b.textContent = errText(err);
      await new Promise(res => setTimeout(res, 2500));
    }
    b.classList.remove('busy');
    renderNudge(b);
  }));


  // ======================================================================
  // Menü ⋯ im Kopf jedes Spiels (Bottom-Sheet); nach einer Aktion schließt es sich
  // ======================================================================
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-menu]');
    if (m) { UI.sheet(m.dataset.menu); return; }
    const b = e.target.closest('.g-menu .sheet button');
    if (b && !b.closest('[data-keep]') && !b.hasAttribute('data-close')) {
      const w = b.closest('.sheet-wrap');
      setTimeout(() => UI.sheet(w.id, false), 0);
    }
  });
  // ======================================================================
  // Start, Live-Updates
  // ======================================================================
  async function loadUsers() { users = await pb.collection('users').getFullList({ fields: 'id,name,avatar,frame,collectionId,collectionName,heart_color,created' }); }

  async function loadAll() {
    await loadUsers().catch(console.error);
    await Promise.all([loadChess(), loadSudoku(), loadCoop(), loadTtt()].map(p => p.catch(console.error)));
  }

  async function start() {
    started = true;
    await loadAll();
    renderHub();
    const rc = debounce(loadChess), rt = debounce(loadTtt), rs = debounce(loadSudoku);
    pb.collection('chess_games').subscribe('*', e => {
      // eigene Antwort ist schon da; nur fremde Änderungen nachladen
      if (chBusy && e.record.id === cg?.id) return;
      rc();
    }).catch(console.error);
    pb.collection('ttt_games').subscribe('*', () => { if (!tttBusy) rt(); }).catch(console.error);
    pb.collection('sudoku_scores').subscribe('*', rs).catch(console.error);
    pb.collection('sudoku_coop').subscribe('*', e => onCoopEvent(e.record)).catch(console.error);
  }

  document.addEventListener('wir:show', e => {
    if (!started) return;
    const id = e.detail;
    if (id !== 's-sudoku' && sdDirty) sdSave().catch(console.error);
    // zu zweit: eigene Markierung beim Verlassen wegnehmen
    if (id !== 's-sudoku' && sdCo && (sdCo.sel?.[myId()] ?? -1) >= 0) { sdCo.sel[myId()] = -1; coopSend({ t: 'sel', i: -1 }); }
    if (id === 's-duo' || id === 's-brain' || id === 's-games') renderHub();
    if (id === 's-chess') { $('chMsg').textContent = ''; renderChess(); }
    if (id === 's-sudoku') { renderSudoku(); renderRank(); }
    if (id === 's-ttt') { $('tttMsg').textContent = ''; renderTtt(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (!started || !pb.authStore.isValid) return;
    if (document.hidden) { if (sdDirty) sdSave().catch(console.error); return; }
    loadAll().catch(console.error);
  });
  window.addEventListener('pagehide', () => { if (sdDirty) sdSave().catch(() => {}); });

  document.addEventListener('wir:started', () => { if (!started) start(); });
})();

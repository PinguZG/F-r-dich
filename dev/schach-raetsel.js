// Erzeugt app/lib/schach-raetsel.json: geprüfte Schach-Rätsel (alle per Brute-Force mit chess.js verifiziert).
// Aufruf: node dev/schach-raetsel.js   (deterministisch, Seed fest)
const { Chess } = require('../app/lib/chess.js');
const fs = require('fs');
let s = 20261213;
const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame' };
const uci = m => m.from + m.to + (m.promotion || '');

function matesIn1(c) { // gültige Mattzüge
  return c.moves({ verbose: true }).filter(m => { c.move(m); const r = c.in_checkmate(); c.undo(); return r; });
}
function hasMate1(c) { return matesIn1(c).length > 0; }
// Matt in 2 für den Zugberechtigten: Liste der Erstzüge, nach denen JEDE Antwort Matt in 1 erlaubt
function matesIn2(c) {
  const out = [];
  for (const m of c.moves({ verbose: true })) {
    c.move(m);
    let ok = false;
    if (!c.in_checkmate() && !c.in_draw() && !c.in_stalemate()) {
      const replies = c.moves({ verbose: true });
      ok = replies.length > 0 && replies.every(r => { c.move(r); const h = hasMate1(c); c.undo(); return h; });
    }
    c.undo();
    if (ok) out.push(m);
  }
  return out;
}
function isDefended(c, sq, byColor) { // deckt byColor das Feld sq? (Figur auf sq durch Gegner-Bauern ersetzen und "schlagen" lassen)
  const t = new Chess(c.fen());
  const enemy = byColor === 'w' ? 'b' : 'w';
  t.remove(sq); t.put({ type: 'q', color: enemy }, sq);
  const fen = t.fen().split(' '); fen[1] = byColor; fen[3] = '-';
  try { const u = new Chess(fen.join(' ')); return u.moves({ verbose: true }).some(m => m.to === sq); } catch (_) { return true; }
}

// Gabel/Doppelangriff: ein ruhiger Zug (kein Schlag), nach dem die Figur sicher steht und der Gegner egal was er tut
// anschließend eine ungedeckte Figur (>= Springer) verliert oder gedeckt gegen Mehrwert getauscht wird.
function gabelMoves(c) {
  const us = c.turn(), them = us === 'w' ? 'b' : 'w', res = [];
  for (const m of c.moves({ verbose: true })) {
    if (m.captured || m.promotion) continue;
    c.move(m);
    let ok = false;
    if (!c.in_checkmate() && !c.game_over() && !c.moves({ verbose: true }).some(r => r.to === m.to)) { // gezogene Figur nicht schlagbar
      const replies = c.moves({ verbose: true });
      ok = replies.length > 0 && replies.every(r => {
        c.move(r);
        const win = !c.game_over() && c.moves({ verbose: true }).some(x => x.captured && VAL[x.captured] >= 3 && !isDefended(c, x.to, them));
        c.undo(); return win;
      });
    }
    c.undo();
    if (ok) res.push(m);
  }
  return res;
}

// Zufallspartie mit Vorliebe für Schläge, damit Stellungen offen und taktisch werden
function* positions() {
  while (true) {
    const c = new Chess();
    const plies = 14 + Math.floor(rnd() * 40);
    for (let i = 0; i < plies && !c.game_over(); i++) {
      const ms = c.moves({ verbose: true });
      const caps = ms.filter(m => m.captured);
      const pool = caps.length && rnd() < 0.45 ? caps : ms;
      c.move(pool[Math.floor(rnd() * pool.length)]);
      if (i > 10) yield new Chess(c.fen());
    }
  }
}
const seen = new Set();
const FILE = __dirname + '/../app/lib/schach-raetsel.json';
const only = process.argv[2]; // z.B. "gratis": nur diese Art neu, Rest aus Datei
const out = { mate1: [], mate2: [], gratis: [], gabel: [] };
if (only && fs.existsSync(FILE)) Object.assign(out, JSON.parse(fs.readFileSync(FILE, 'utf8')), { [only]: [] });
const want = { mate1: 120, mate2: 80, gratis: 120, gabel: 80 };
if (only) for (const k of Object.keys(want)) if (k !== only) want[k] = 0;
const MAXN = 4e6; let n = 0;
for (const c of positions()) {
  if (++n > MAXN) break;
  if (Object.keys(want).every(k => out[k].length >= want[k])) break;
  const key = c.fen().split(' ').slice(0, 2).join(' ');
  if (seen.has(key) || c.game_over() || c.in_check()) continue;
  seen.add(key);
  const board = c.board().flat().filter(Boolean);
  if (board.length < 8 || board.length > 28) continue; // nicht zu leer / zu voll
  const fen = c.fen();
  if (want.mate1 && out.mate1.length < want.mate1) {
    const m = matesIn1(c);
    if (m.length === 1) { out.mate1.push({ id: 'm1-' + out.mate1.length, fen, sol: [uci(m[0])], type: 'mate1' }); continue; }
  }
  if (want.gabel && out.gabel.length < want.gabel && !hasMate1(c)) {
    const gm = gabelMoves(c);
    if (gm.length === 1 && gm[0].piece !== 'p') { out.gabel.push({ id: 'd-' + out.gabel.length, fen, sol: [uci(gm[0])], type: 'gabel' }); continue; }
  }
  if (want.mate2 && out.mate2.length < want.mate2 && !hasMate1(c)) {
    const m = matesIn2(c);
    if (m.length === 1) { out.mate2.push({ id: 'm2-' + out.mate2.length, fen, sol: [uci(m[0])], type: 'mate2' }); continue; }
  }
  if (out.gratis.length < want.gratis && !hasMate1(c)) {
    const us = c.turn(), them = us === 'w' ? 'b' : 'w';
    const free = c.moves({ verbose: true }).filter(m => m.captured && VAL[m.captured] >= 3 && !isDefended(c, m.to, them));
    // nur eindeutig: genau ein gratis schlagbares Ziel ≥ 3 und die eigene Figur steht danach nicht im Schach-Matt
    if (free.length === 1) {
      const m = free[0];
      c.move(m); const bad = (c.in_checkmate() === false && hasMate1(c)) || c.moves({ verbose: true }).some(r => r.to === m.to); c.undo();
      if (!bad) out.gratis.push({ id: 'g-' + out.gratis.length, fen, sol: [uci(m)], type: 'gratis', ziel: NAME[m.captured] });
    }
  }
}
// Gabel nachprüfen: nach jeder Antwort muss ein Schlag mind. +2 Material netto bringen (Rückschlag eingerechnet)
out.gabel = out.gabel.filter(p => {
  const c = new Chess(p.fen); c.move({ from: p.sol[0].slice(0, 2), to: p.sol[0].slice(2, 4), promotion: p.sol[0][4] });
  let worst = 99;
  for (const r of c.moves({ verbose: true })) {
    c.move(r); let best = 0;
    for (const x of c.moves({ verbose: true })) { if (!x.captured) continue; c.move(x); let rec = 0; for (const y of c.moves({ verbose: true })) if (y.captured && y.to === x.to) rec = Math.max(rec, VAL[y.captured]); c.undo(); best = Math.max(best, VAL[x.captured] - rec); }
    c.undo(); worst = Math.min(worst, best);
  }
  return worst >= 2;
});
out.gabel.forEach((p, i) => (p.id = 'd-' + i));
fs.writeFileSync(FILE, JSON.stringify(out));
console.log(n, 'Stellungen;', Object.entries(out).map(([k, v]) => k + ' ' + v.length).join(', '));

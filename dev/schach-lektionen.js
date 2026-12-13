// Baut app/lib/schach-lektionen.json und prüft dabei jede Übung mit chess.js (Züge legal, Aussage stimmt).
// Aufruf: node dev/schach-lektionen.js
const { Chess } = require('../app/lib/chess.js');
const fs = require('fs');

const T = (title, body, fen, marks) => ({ t: 'text', title, body, fen, marks });
// Übung: ok = erlaubte Züge (UCI); from = jeder legale Zug von diesem Feld zählt
const M = (fen, task, o) => Object.assign({ t: 'move', fen, task }, o);
const Q = (q, opts, a, why) => ({ t: 'quiz', q, opts, a, why });
const P = (kind, n, task, why) => ({ t: 'pool', kind, n, task, why });
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const ida = { id: 'ida', name: 'Schach von Null', ico: '🌱', sub: 'Figuren, Regeln, Matt – und worauf du achtest', lessons: [
  { id: 'i1', title: 'Das Brett und die Figuren', ico: '♟️', steps: [
    T('Das Schachbrett', ['64 Felder, abwechselnd hell und dunkel. Jeder hat 16 Figuren: 1 König, 1 Dame, 2 Türme, 2 Läufer, 2 Springer und 8 Bauern.', 'Weiß fängt immer an. Ziel: den gegnerischen König schachmatt setzen.'], START),
    Q('Welche Farbe hat das Feld unten rechts (h1)?', ['Hell', 'Dunkel'], 0, 'Merkregel: „Weiß rechts unten“ – das Feld rechts unten ist hell.'),
    Q('Auf welchem Feld startet die weiße Dame?', ['d1', 'e1'], 0, 'Die Dame steht immer auf ihrer eigenen Farbe: weiße Dame auf hellem Feld (d1), schwarze Dame auf dunklem (d8).'),
  ] },
  { id: 'i2', title: 'Turm und Läufer', ico: '🏰', steps: [
    T('Der Turm', ['Der Turm zieht beliebig weit **gerade**: vorwärts, rückwärts, seitwärts. Er springt nicht über Figuren.'], '4k3/8/8/8/3p4/8/8/3RK3 w - - 0 1', ['d1']),
    M('4k3/8/8/8/3p4/8/8/3RK3 w - - 0 1', 'Zieh den Turm irgendwohin – gerade, so weit du willst.', { from: 'd1', why: 'Genau: gerade Linien, so weit der Weg frei ist.' }),
    M('4k3/8/8/8/3p4/8/8/3RK3 w - - 0 1', 'Schlag jetzt den schwarzen Bauern mit dem Turm.', { ok: ['d1d4'], why: 'Schlagen = auf das Feld der gegnerischen Figur ziehen. Die Figur ist dann weg.', wrong: 'Der Bauer steht auf d4 – genau über deinem Turm.' }),
    T('Der Läufer', ['Der Läufer zieht beliebig weit **diagonal**. Er bleibt immer auf seiner Feldfarbe – darum hat jeder zwei Läufer: einen für helle, einen für dunkle Felder.'], '4k3/8/8/8/3p4/8/1B6/4K3 w - - 0 1', ['b2']),
    M('4k3/8/8/8/3p4/8/1B6/4K3 w - - 0 1', 'Schlag den Bauern auf d4 mit dem Läufer.', { ok: ['b2d4'], why: 'Diagonal b2 → c3 → d4. Der Weg war frei.', wrong: 'Der Läufer zieht nur schräg.' }),
  ] },
  { id: 'i3', title: 'Dame und Springer', ico: '👑', steps: [
    T('Die Dame', ['Die Dame ist die stärkste Figur: Sie zieht wie Turm **und** Läufer zusammen – gerade und diagonal, beliebig weit.'], '4k3/8/8/8/3Q2p1/8/8/4K3 w - - 0 1', ['d4']),
    M('4k3/8/8/8/3Q2p1/8/8/4K3 w - - 0 1', 'Schlag den Bauern auf g4 mit der Dame.', { ok: ['d4g4'], why: 'Gerade über e4 und f4 – wie ein Turm.', wrong: 'Der Bauer steht auf derselben Reihe wie deine Dame.' }),
    T('Der Springer', ['Der Springer zieht in L-Form: 2 Felder gerade, 1 Feld zur Seite. Er ist die **einzige Figur, die über andere springt**.'], '4k3/8/8/8/8/2p5/8/1N2K3 w - - 0 1', ['b1']),
    M('4k3/8/8/8/8/2p5/8/1N2K3 w - - 0 1', 'Schlag den Bauern auf c3 mit dem Springer.', { ok: ['b1c3'], why: 'L-Form: 1 nach rechts, 2 nach oben.', wrong: 'Denk an das L: 2 Felder in eine Richtung, 1 zur Seite.' }),
  ] },
  { id: 'i4', title: 'Bauer und König', ico: '🙂', steps: [
    T('Der Bauer', ['Der Bauer zieht 1 Feld **vorwärts** (aus der Grundstellung auch 2). Aber er schlägt **schräg** nach vorn – das ist die Besonderheit.'], '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', ['e2']),
    M('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'Zieh den Bauern 2 Felder vor.', { ok: ['e2e4'], why: 'Aus der Grundstellung darf der Bauer 2 Felder – danach nur noch 1.', wrong: 'Probier es mit 2 Feldern geradeaus.' }),
    M('4k3/8/8/8/3p4/4P3/8/4K3 w - - 0 1', 'Schlag den schwarzen Bauern – schräg!', { ok: ['e3d4'], why: 'Bauern schlagen schräg nach vorn, ziehen aber gerade.', wrong: 'Gerade vor dem Bauern steht nichts. Geschlagen wird schräg.' }),
    T('Der König', ['Der König zieht 1 Feld in jede Richtung. Er darf **nie auf ein Feld, das der Gegner angreift**.', 'Wird er angegriffen, heißt das **Schach** – dann musst du sofort reagieren: wegziehen, die Angreiferin schlagen oder blockieren.'], '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', ['e1']),
    M('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Gib dem schwarzen König Schach!', { ok: ['a1a8'], why: 'Turm auf a8 greift die 8. Reihe entlang den König an: Schach.', wrong: 'Der schwarze König steht auf e8. Der Turm muss ihn angreifen.' }),
  ] },
  { id: 'i5', title: 'Schachmatt', ico: '🏁', steps: [
    T('Matt = Spielende', ['Schachmatt: Der König steht im Schach und kann nicht mehr entkommen – weder wegziehen noch schlagen noch blockieren. Wer matt setzt, gewinnt.', 'Das häufigste Muster: der König hinter den eigenen Bauern.'], '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', ['g8']),
    M('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'Setz matt in einem Zug.', { ok: ['a1a8'], why: 'Rückreihenmatt: Die eigenen Bauern nehmen dem König alle Fluchtfelder.', wrong: 'Such einen Zug, der Schach gibt – ohne Fluchtfeld.' }),
    P('mate1', 4, 'Setz matt in einem Zug.', 'Matt!'),
  ] },
  { id: 'i6', title: 'Sonderzüge', ico: '✨', steps: [
    T('Rochade', ['Der König zieht 2 Felder zur Seite, der Turm springt auf die andere Seite des Königs. Das bringt den König in Sicherheit und den Turm ins Spiel.', 'Geht nur, wenn weder König noch dieser Turm schon gezogen haben, nichts dazwischensteht und der König nicht im Schach steht oder durch Schach ziehen müsste.'], '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', ['e1', 'a1', 'h1']),
    M('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'Rochiere – egal auf welche Seite. Zieh dafür den König 2 Felder.', { ok: ['e1g1', 'e1c1'], why: 'Rochade erledigt!', wrong: 'Zieh den König zwei Felder zur Seite.' }),
    T('En passant', ['Zieht ein Bauer 2 Felder und landet neben einem gegnerischen Bauern, darf dieser ihn **im Vorbeigehen** schlagen – aber nur direkt im nächsten Zug.'], '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ['d5', 'e5']),
    M('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'Schwarz ist gerade d7–d5 gegangen. Schlag en passant.', { ok: ['e5d6'], why: 'Dein Bauer zieht nach d6, als wäre der schwarze nur 1 Feld gegangen.', wrong: 'Zieh schräg nach d6.' }),
    T('Umwandlung', ['Erreicht ein Bauer die letzte Reihe, wird er zu einer Dame (oder Turm, Läufer, Springer). Fast immer: Dame!'], '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', ['a7']),
    M('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'Zieh den Bauern auf die letzte Reihe – und wandle in eine Dame um.', { ok: ['a7a8q'], why: 'Aus einem Bauern wurde eine Dame – und sogar mit Schach.', wrong: 'Gerade nach vorn ziehen.' }),
  ] },
  { id: 'i7', title: 'Die 3 Fragen vor jedem Zug', ico: '🔍', steps: [
    T('Dein Zug-Check', ['Die meisten Anfänger-Partien entscheiden sich durch **verschenkte Figuren**. Stell dir vor jedem Zug 3 Fragen:', '**1. Was will der Gegner?** Was bedroht seine letzte Bewegung?', '**2. Was kann ich gratis nehmen?** Steht eine Figur ungedeckt?', '**3. Ist mein Zug sicher?** Kann die Figur, auf die ich ziehe, gleich geschlagen werden?']),
    P('gratis', 5, 'Eine gegnerische Figur steht ungedeckt. Nimm sie!', 'Kein Gegner-Stein kann zurückschlagen – gratis gewonnen.'),
    P('mate1', 3, 'Gibt es ein Matt in 1? Immer zuerst danach schauen!', 'Matt!'),
  ] },
  { id: 'i8', title: 'Die Eröffnung', ico: '🚀', steps: [
    T('Drei Eröffnungs-Regeln', ['**1. Die Mitte besetzen:** Bauern nach e4 oder d4.', '**2. Figuren entwickeln:** Springer und Läufer raus – und möglichst vor den Bauern kein zweites Mal ziehen.', '**3. Rochieren:** Der König gehört in Sicherheit.', 'Und: Die Dame nicht zu früh rausholen – sie wird sonst gejagt.']),
    M('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Nach 1.e4 e5: Entwickle eine Figur sinnvoll (Springer oder Läufer).', { ok: ['g1f3', 'b1c3', 'f1c4', 'f1b5', 'f1e2'], why: 'Figur raus, Mitte im Blick – so gehört es sich.', wrong: 'Zu früh die Dame oder Randbauern – lieber Springer oder Läufer entwickeln.' }),
  ] },
] };

const daniel = { id: 'daniel', name: 'Taktik-Training', ico: '⚔️', sub: 'Von 380 Richtung 500: Fehler vermeiden, Taktik sehen', lessons: [
  { id: 'd1', title: 'Blunder-Check', ico: '🛡️', steps: [
    T('Der größte Hebel', ['Auf deinem Niveau werden die meisten Partien durch **einzügige Fehler** entschieden – von beiden Seiten. Wer weniger verschenkt, gewinnt.', 'Vor **jedem** Zug: **1. Was droht mir?** **2. Was kann ich gratis nehmen?** **3. Steht die Figur, auf die ich ziehe, sicher (gedeckt oder nicht angegriffen)?**']),
    P('gratis', 6, 'Eine Figur hängt. Nimm sie – prüf kurz, ob sie wirklich ungedeckt ist.', 'Gratis – genau das Muster, das du bei Gegnern ständig ausnutzen kannst.'),
  ] },
  { id: 'd2', title: 'Gabel (Doppelangriff)', ico: '🍴', steps: [
    T('Eine Figur greift zwei an', ['Eine **Gabel** ist ein Zug, bei dem eine Figur gleichzeitig zwei gegnerische Figuren angreift. Der Gegner kann nur eine retten.', 'Springer sind die gefährlichsten Gabler, weil man ihre Angriffe schwer sieht. Besonders stark: Springergabel mit **Schach** auf König und Turm/Dame.'], 'r3k3/8/4N3/8/8/8/8/4K3 w - - 0 1', ['e6']),
    M('r3k3/8/4N3/8/8/8/8/4K3 w - - 0 1', 'Gabel mit Schach: Welcher Springerzug greift König und Turm an?', { ok: ['e6c7'], why: 'Nc7+ greift e8 und a8 an. Der König muss weg, der Turm fällt.', wrong: 'Such das Feld, das König (e8) und Turm (a8) zugleich vom Springer aus erreicht.' }),
    P('gabel', 6, 'Finde den ruhigen Zug, der zwei Figuren gleichzeitig bedroht.', 'Doppelangriff: Egal was der Gegner tut, du gewinnst Material.'),
  ] },
  { id: 'd3', title: 'Fesselung', ico: '🔗', steps: [
    T('Gefesselt = nicht beweglich', ['Eine Figur ist **gefesselt**, wenn sie nicht ziehen darf, weil dahinter der König (oder eine wertvollere Figur) steht.', 'Greif gefesselte Figuren mehrfach an – sie können nicht weglaufen.'], '4k3/3n4/8/1B6/8/8/8/3R2K1 w - - 0 1', ['b5', 'd7', 'e8']),
    M('4k3/3n4/8/1B6/8/8/8/3R2K1 w - - 0 1', 'Der Springer d7 ist gefesselt und nur vom König gedeckt. Nimm ihn!', { ok: ['d1d7', 'b5d7'], why: 'Zwei Angreifer gegen einen Verteidiger – der König darf nicht zurückschlagen, weil dein zweiter Angreifer deckt.', wrong: 'Schlag den Springer auf d7.' }),
  ] },
  { id: 'd4', title: 'Mattmuster', ico: '🎯', steps: [
    T('Matt erkennen', ['Mit Dame und Turm ist Matt oft nur ein Zug entfernt. Schau immer zuerst nach **Schach-Zügen** und ob dem König Fluchtfelder fehlen.']),
    M('7k/8/6K1/8/8/8/8/3Q4 w - - 0 1', 'Dame und König gegen König: setz matt in 1.', { ok: ['d1d8'], why: 'Dame auf d8 deckt die 8. Reihe; der eigene König nimmt g7 und h7. Kein Fluchtfeld.', wrong: 'Nicht Schach um jeden Preis – der König soll keine Fluchtfelder mehr haben.' }),
    P('mate1', 5, 'Matt in 1 – such den Schlusszug.', 'Matt!'),
    P('mate2', 4, 'Matt in 2: erst ein starker Zug, dann Matt – egal, wie der Gegner antwortet.', 'Matt in 2 geschafft!'),
  ] },
  { id: 'd5', title: 'Eröffnung: Falle vermeiden', ico: '🪤', steps: [
    T('Der Schäfermatt-Trick', ['Gegen Anfänger kommt oft: 1.e4 e5 2.Dh5 Sc6 3.Lc4 – droht Dxf7 Matt. Den Zug zu sehen ist ein einfacher Sieg- und Sicherheitsgewinn.'], 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ['f7']),
    M('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'Weiß droht Dxf7 matt. Wie deckst du f7?', { ok: ['d8e7', 'g7g6', 'g8h6'], why: 'f7 ist jetzt sicher: Dame auf e7 deckt, g6 sperrt die Diagonale, Sh6 deckt das Feld. Der Fehler wäre 3...Sf6?? – dann ist Dxf7 trotzdem Matt!', wrong: 'Damit bleibt f7 ungedeckt – Dxf7 ist Matt. Auch der Zug Sf6 greift zwar die Dame an, hilft aber nicht: Dxf7 matt!' }),
    T('Die Prinzipien', ['Mitte, Figuren raus, rochieren. Wer zuerst fertig entwickelt ist, hat meist die besseren Angriffe. Jeder Bauernzug, der keine Figur befreit, verliert Zeit.']),
  ] },
] };

// ---------- Prüfung ----------
const mv = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
let errs = 0;
const bad = (id, msg) => { errs++; console.error('✗', id, msg); };
for (const path of [ida, daniel]) for (const l of path.lessons) l.steps.forEach((s, i) => {
  const id = l.id + '#' + (i + 1);
  if (s.fen) { const f = new Chess(); if (!f.load(s.fen)) bad(id, 'ungültiges FEN'); }
  if (s.t === 'move') {
    const c = new Chess(s.fen);
    if (s.ok) for (const u of s.ok) { const c2 = new Chess(s.fen); if (!mv(c2, u)) bad(id, 'Zug nicht legal ' + u); }
    if (s.from && !c.moves({ square: s.from }).length) bad(id, 'from ohne Züge');
    if (!s.ok && !s.from) bad(id, 'weder ok noch from');
  }
  if (s.t === 'quiz' && !(s.a >= 0 && s.a < s.opts.length)) bad(id, 'quiz a');
});
// inhaltliche Prüfungen
const chk = (name, fen, u, fn) => { const c = new Chess(fen); const m = mv(c, u); if (!m || !fn(c, m)) bad(name, 'Behauptung falsch'); };
chk('matt-rr', '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', c => c.in_checkmate());
chk('schach', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', c => c.in_check() && !c.in_checkmate() || c.in_check());
chk('dame-matt', '7k/8/6K1/8/8/8/8/3Q4 w - - 0 1', 'd1d8', c => c.in_checkmate());
chk('gabel', 'r3k3/8/4N3/8/8/8/8/4K3 w - - 0 1', 'e6c7', c => c.in_check() && c.moves({ verbose: true }).every(m => m.piece === 'k'));
chk('fesselung1', '4k3/3n4/8/1B6/8/8/8/3R2K1 w - - 0 1', 'd1d7', c => !c.moves({ verbose: true }).some(m => m.to === 'd7'));
chk('fesselung2', '4k3/3n4/8/1B6/8/8/8/3R2K1 w - - 0 1', 'b5d7', c => c.in_check() && !c.moves({ verbose: true }).some(m => m.to === 'd7'));
{ // Schäfermatt-Abwehr: nach den ok-Zügen darf Weiß kein Matt in 1 haben; nach g6 schon
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
  const mate1 = c => c.moves({ verbose: true }).some(m => { c.move(m); const r = c.in_checkmate(); c.undo(); return r; });
  for (const u of ['d8e7', 'g7g6', 'g8h6']) { const c = new Chess(fen); mv(c, u); if (mate1(c)) bad('schaefer', u + ' lässt Matt zu'); }
  for (const u of ['g8f6', 'a7a6']) { const c = new Chess(fen); mv(c, u); if (!mate1(c)) bad('schaefer', u + ' sollte Matt zulassen'); }
}
{ const c = new Chess('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'); const m = c.moves({ verbose: true }).filter(m => m.flags.includes('k') || m.flags.includes('q')); if (m.length !== 2) bad('rochade', 'Rochaden: ' + m.length); }
{ const c = new Chess('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'); const m = mv(c, 'e5d6'); if (!m || !m.flags.includes('e')) bad('ep', 'en passant'); }
if (errs) { console.error(errs, 'Fehler'); process.exit(1); }
fs.writeFileSync(__dirname + '/../app/lib/schach-lektionen.json', JSON.stringify({ paths: [ida, daniel] }));
console.log('ok:', [ida, daniel].map(p => p.id + ' ' + p.lessons.length + ' Lektionen').join(', '));

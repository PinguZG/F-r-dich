// Spiele-Übersicht: Bilder + Untermenü pro Spiel (Spielen, Partner einladen, Verlauf, Statistik).
// Die Karten in #s-games bleiben bestehen (games.js & Co. füllen weiter Status/Badges); hier wird nur der Klick umgeleitet.
(() => {
  const pb = window.WIR_PB, $ = id => document.getElementById(id);
  if (!pb) return;
  const me = () => (pb.authStore.record || pb.authStore.model)?.id;
  const d = s => { try { return new Date(s.replace(' ', 'T')).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }); } catch (e) { return ''; } };
  const sec = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const win = r => r.winner === me() ? 'Gewonnen' : r.winner ? 'Verloren' : 'Remis';

  // key = data-game bzw. data-go der Karte. partner = Spiel auch zu zweit. col/who = Verlauf.
  const G = {
    party:      { name: 'Zusammen spielen', c: '#ff8fb1', art: 'party', partner: 1, tip: 'Malen & Rätseln zu zweit', col: 'party_games', who: 'p1="@"||p2="@"', row: r => [r.status === 'done' ? 'Fertig' : 'Läuft'] },
    chess:      { name: 'Schach', c: '#8a7bff', art: 'chess', partner: 1, tip: 'Gegeneinander', col: 'chess_games', who: 'white="@"||black="@"', row: r => [r.status === 'active' ? 'Läuft' : win(r)],
                  stats: rs => [['Partien', rs.length], ['Siege', rs.filter(r => r.status !== 'active' && r.winner === me()).length], ['Remis', rs.filter(r => r.status !== 'active' && !r.winner).length]] },
    ttt:        { name: 'Tic Tac Toe', c: '#4fc3f7', art: 'ttt', partner: 1, tip: 'KI oder gegeneinander', col: 'ttt_games', who: 'x="@"||o="@"', row: r => [r.status === 'active' ? 'Läuft' : 'Beendet'] },
    mono:       { name: 'Herzstadt', c: '#ff7a7a', art: 'mono', partner: 1, tip: 'Brettspiel zu zweit', col: 'mono_games', who: 'p1="@"||p2="@"', row: r => [r.status === 'active' ? 'Läuft' : 'Beendet'] },
    trail:      { name: 'Herzspur', c: '#ff6fae', art: 'trail', partner: 1, tip: 'Wettlauf zu zweit', col: 'trail_matches', who: 'p1="@"||p2="@"', row: r => [r.status === 'done' || r.winner ? win(r) : 'Läuft'],
                  stats: rs => [['Partien', rs.length], ['Siege', rs.filter(r => r.winner === me()).length], ['Niederlagen', rs.filter(r => r.winner && r.winner !== me()).length]] },
    pokerduo:   { name: 'Poker zu zweit', c: '#e5484d', art: 'pokerduo', partner: 1, tip: 'Mit Spielgeld', col: 'poker_tables', who: 'p1="@"||p2="@"', row: r => [r.status !== 'done' ? 'Läuft' : 'Beendet'] },
    puzzle:     { name: 'Puzzle', c: '#5ad1a6', art: 'puzzle', partner: 1, tip: 'Allein oder zusammen', col: 'puzzles', who: 'owner="@"||partner="@"', row: r => [r.status === 'done' ? 'Fertig · ' + sec(r.seconds || 0) : 'Offen'] },
    sudoku:     { name: 'Sudoku', c: '#6fa8ff', art: 'sudoku', partner: 1, tip: 'Allein oder zu zweit', col: 'sudoku_scores', who: 'user="@"', row: r => [`${r.difficulty ?? ''} · ${sec(r.seconds || 0)}`, `${r.points ?? 0} P`],
                  stats: rs => [['Gelöst', rs.length], ['Beste Zeit', rs.length ? sec(Math.min(...rs.map(r => r.seconds || 9e9))) : '–'], ['Punkte', rs.reduce((a, r) => a + (r.points || 0), 0)]] },
    solitaire:  { name: 'Solitär', c: '#7bd88f', art: 'solitaire', tip: 'Karten legen, allein', col: 'solitaire_games', who: 'user="@"', row: r => [r.status === 'won' ? 'Gewonnen · ' + sec(r.seconds || 0) : r.status === 'active' ? 'Läuft' : 'Aufgegeben'],
                  stats: rs => [['Partien', rs.length], ['Gewonnen', rs.filter(r => r.status === 'won').length], ['Beste Zeit', (w => w.length ? sec(Math.min(...w.map(r => r.seconds || 9e9))) : '–')(rs.filter(r => r.status === 'won'))]] },
    chessai:    { name: 'Schach gegen KI', c: '#9aa7ff', art: 'chessai', tip: 'Leicht bis stark', col: 'chessai_games', who: 'user="@"', row: r => [{ win: 'Gewonnen', draw: 'Remis', loss: 'Verloren' }[r.result] || 'Läuft', `Stufe ${r.level ?? ''}`],
                  stats: rs => [['Siege', rs.filter(r => r.result === 'win').length], ['Remis', rs.filter(r => r.result === 'draw').length], ['Niederlagen', rs.filter(r => r.result === 'loss').length]] },
    snake:      { name: 'Snake', c: '#8bd450', art: 'snake', tip: 'Rekorde jagen', col: 'snake_games', who: 'user="@"', row: r => [`${r.score ?? 0} Punkte`, `Level ${r.level ?? 1}`],
                  stats: rs => [['Runden', rs.length], ['Rekord', rs.length ? Math.max(...rs.map(r => r.score || 0)) : 0], ['Ø Punkte', rs.length ? Math.round(rs.reduce((a, r) => a + (r.score || 0), 0) / rs.length) : 0]] },
    tetris:     { name: 'Tetris', c: '#a98bff', art: 'tetris', direct: 1 },
    bj:         { name: 'Blackjack', c: '#2fbf8f', art: 'bj', tip: 'Gegen die Bank', col: 'casino_rounds', who: 'user="@"', row: r => [r.status === 'done' || r.payout != null ? `Einsatz ${r.bet}` : 'Läuft', `${(r.payout || 0) - (r.bet || 0) >= 0 ? '+' : ''}${(r.payout || 0) - (r.bet || 0)}`],
                  stats: rs => [['Runden', rs.length], ['Gewonnen', rs.filter(r => (r.payout || 0) > (r.bet || 0)).length], ['Saldo', rs.reduce((a, r) => a + (r.payout || 0) - (r.bet || 0), 0)]] },
    pokerai:    { name: 'Poker gegen KI', c: '#ffb36b', art: 'pokerai', tip: 'Texas Hold’em mit Spielgeld' },
    trace:      { name: 'Nachzeichnen', c: '#ff9f6b', art: 'trace', direct: 1 },
    's-genshin':    { art: 'genshin', c: '#ffcf66', direct: 1 },
    's-genshinhub': { art: 'hub', c: '#8f7bff', direct: 1 }
  };

  const keyOf = card => card.dataset.game || card.dataset.go;
  // Bilder + Farben an die Karten hängen
  function decorate() {
    document.querySelectorAll('#s-games .g-card').forEach(card => {
      const g = G[keyOf(card)];
      if (!g) return;
      card.style.setProperty('--art', `url(/spiele/${g.art}.svg)`);
      card.style.setProperty('--c', g.c);
    });
  }

  let bypass = false, cur = null, card = null;
  document.addEventListener('click', e => {
    const c = e.target.closest?.('#s-games .g-card');
    if (!c || bypass) return;
    const g = G[keyOf(c)];
    if (!g || g.direct) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openMenu(keyOf(c), c);
  }, true);

  function start() { if (!card) return; bypass = true; try { card.click(); } finally { bypass = false; } }

  function openMenu(key, c) {
    cur = key; card = c;
    const g = G[key], sec = $('s-gamemenu');
    if (!sec) return;
    sec.style.setProperty('--art', `url(/spiele/${g.art}.svg)`);
    sec.style.setProperty('--c', g.c);
    $('gmTitle').textContent = g.name; $('gmHead').textContent = g.name;
    $('gmTip').textContent = c.querySelector('small')?.textContent || g.tip || '';
    $('gmInvite').hidden = !g.partner;
    $('gmHistWrap').hidden = !g.col;
    $('gmStats').hidden = true; $('gmStatH').hidden = true; $('gmList').innerHTML = '<div class="gm-empty">Lädt …</div>';
    if (window.UI) window.UI.show('s-gamemenu');
    if (g.col) load(key);
  }

  async function load(key) {
    const g = G[key], list = $('gmList'), stats = $('gmStats');
    try {
      const rows = await pb.collection(g.col).getList(1, 50, { sort: '-created', filter: g.who.replace(/@/g, me()) });
      if (cur !== key) return;
      const rs = rows.items;
      if (g.stats && rs.length) {
        stats.innerHTML = g.stats(rs).map(([l, v]) => `<div class="gm-stat"><b>${v}</b><span>${l}</span></div>`).join('');
        stats.hidden = false;
      } else stats.hidden = true;
      $('gmStatH').hidden = stats.hidden;
      list.innerHTML = rs.length ? rs.slice(0, 15).map(r => { const [a, b] = g.row(r); return `<div class="gm-row"><span>${a}</span><em>${b || d(r.created || '')}</em></div>`; }).join('') : '<div class="gm-empty">Noch nichts gespielt.</div>';
    } catch (e) {
      if (cur === key) { stats.hidden = true; list.innerHTML = '<div class="gm-empty">Verlauf gerade nicht abrufbar.</div>'; }
    }
  }

  const init = () => { decorate(); $('gmPlay')?.addEventListener('click', start); $('gmInvite')?.addEventListener('click', start); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('wir:show', e => { if (e.detail === 's-games') decorate(); });
})();

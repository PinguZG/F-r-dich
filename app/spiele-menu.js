// Spielesammlung mit flachen SVG-Motiven. Originalkarten bleiben für Navigation und Badges erhalten.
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
    bj:         { name: 'Blackjack', c: '#2fbf8f', art: 'bj', tip: 'Gegen die Bank', col: 'casino_rounds', who: 'user="@"', row: r => [r.status === 'done' || r.payout != null ? `Einsatz ${r.bet}` : 'Läuft', `${(r.payout || 0) - (r.bet || 0) >= 0 ? '+' : ''}${(r.payout || 0) - (r.bet || 0)}`],
                  stats: rs => [['Runden', rs.length], ['Gewonnen', rs.filter(r => (r.payout || 0) > (r.bet || 0)).length], ['Saldo', rs.reduce((a, r) => a + (r.payout || 0) - (r.bet || 0), 0)]] },
    pokerai:    { name: 'Poker gegen KI', c: '#ffb36b', art: 'pokerai', tip: 'Texas Hold’em mit Spielgeld' },
    geheimnisse: { art: 'geheimnisse', c: '#eab867', direct: 1 },
    trace:      { name: 'Nachzeichnen', c: '#ff9f6b', art: 'trace', direct: 1 },
    's-genshin':    { art: 'genshin', c: '#ffcf66', direct: 1 },
    's-genshinhub': { art: 'hub', c: '#8f7bff', direct: 1 }
  };

  const keyOf = card => card.dataset.game || card.dataset.go;
  const paths={
  search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  heart:'M12 21S2 15 2 8.5a5.3 5.3 0 0 1 10-2 5.3 5.3 0 0 1 10 2C22 15 12 21 12 21Z',
  next:'M9 5l7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5',
  shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  duo:'M15 20v-1a6 5 0 0 0-13 0v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q6 3 0 6m1 4q5 1 5 6',
  solo:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21q0-7 8-7t8 7',
  play:'M6 4v16l13-8Z',star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  book:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',check:'M4 13l5 5L20 6'
  }
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'

  const catalog=[
  [16,'Glut & Schatten','Pixel-Abenteuer','ds','e8d8ff','Löst Runenrätsel, kämpft mit Schwert und Bogen und öffnet gemeinsam das nächste Tor.','Spiel öffnen|Zu zweit oder allein üben'],
  [1,'Herzstadt','Brettspiel','d','ffdccc','Kauft Straßen, baut Häuser und entdeckt eure Stadt zu zweit.','Zu zweit|Neue Stadt starten'],
  [4,'Kartenspiel','Fragen für euch','d','ffdae7','Zieht abwechselnd eine Karte und lernt euch noch besser kennen.','Fragen mischen|Ohne Trinkkarten;Erzähl mal|Zeit für eure Geschichten;Ich hab noch nie …|Gemeinsam aufdecken;Trinkkarten|Auch alkoholfrei'],
  [3,'Puzzle','Bilder legen','ds','d1f1e7','Setzt ein Foto Stück für Stück zusammen.','Zusammen puzzeln|Foto auswählen;Allein puzzeln|Eigenes Foto wählen'],
  [2,'Schach','Strategie','ds','e8dfff','Fordere Ida heraus, trainiere gegen die KI oder lerne neue Züge.','Zu zweit|Gegen Ida;Gegen KI|Spielstärke auswählen;Schach lernen|Lektionen und Rätsel'],
  [6,'Kleine Geheimnisse','Rätsel für zwei','d','e6ddfa','Untersucht zusammen den Raum und kombiniert eure Hinweise.','Raum betreten|Gemeinsam ermitteln'],
  [8,'Malen & Raten','Zusammen spielen','d','ffe6c7','Eine Person zeichnet, die andere errät den Begriff.','Zu zweit|Eine Runde zu zweit'],
  [5,'Sudoku','Zahlenrätsel','ds','d9eaff','Füllt das Raster gemeinsam oder versuch dich allein an einer neuen Bestzeit.','Gemeinsam lösen|Koop-Modus;Allein lösen|Schwierigkeit auswählen'],
  [10,'Herzspur','Wettrennen','d','ffd9e2','Zwei Spuren, ein Ziel. Wer gewinnt zwei von drei Rennen?','Zu zweit|Rennen zu zweit'],
  [9,'Tic Tac Toe','Drei in einer Reihe','ds','cef0ed','Setze drei Zeichen in eine Reihe, bevor es dein Gegenüber schafft.','Zu zweit|Gegeneinander;Gegen KI|Allein spielen'],
  [7,'Snake','Rekordjagd','s','e2f1c6','Sammle Äpfel und übertriff deinen Rekord.','Runde starten|Allein spielen'],
  [11,'Nachzeichnen','Kamera & Vorlage','s','dce7fe','Lege eine Vorlage über das Kamerabild und zeichne sie auf Papier nach.','Vorlage auswählen|Foto und Kamera'],
  [13,'Solitär','Karten legen','s','caf0df','Sortiere die Karten nach Farben vom Ass bis zum König.','Karten geben|Neue Runde'],
  [12,'Poker','Texas Hold’em','ds','ffded4','Spielt mit virtuellen Coins. Es gibt keine Einsätze mit echtem Geld.','Zu zweit|An den Tisch;Gegen KI|Allein spielen'],
  [14,'Blackjack','Gegen die Bank','s','ffebc1','Komm mit Spielgeld so nah wie möglich an 21.','An den Tisch|Mit Spielgeld'],
  [15,'Genshin','Hub & Tracker','s','e3e3ff','Eure Figuren, Teams und täglichen Aufgaben an einem Ort.','Genshin Hub|UID, Teams und Checkliste;Genshin-Tracker|Figuren, Täglich und Skirk-Team']
  ].map(([id,name,tip,type,color,info,actions])=>({id,name,tip,type,color,info,actions:actions.split(';').map(a=>a.split('|'))}))
  const game=id=>catalog.find(g=>g.id===Number(id))
  function art(id){
   const ink='#392942',milk='#fffaf1',red='#ff627d',gold='#ffca50',blue='#6e9df6',mint='#48c4ae',lilac='#9883ea'
   const p=(d,f='none',w=3.4,stroke=ink)=>'<path d="'+d+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="'+w+'"/>'
   const c=(x,y,r,f,w=3.4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke-width="'+w+'"/>'
   const box=(x,y,w,h,r,f,sw=3.4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke-width="'+sw+'"/>'
   const g=(v,x=0,y=0,r=0,k=1)=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+k+')">'+v+'</g>'
   const heart=(x,y,k,f=red)=>g(p('M0 10C-3 7-17-2-10-9Q-5-13 0-7Q5-13 10-9C17-2 3 7 0 10Z',f,2.7),x,y,0,k)
   const star=(x,y,k,f=gold)=>g(p('M0-12 Q2-2 10 0 Q2 2 0 12 Q-2 2-10 0 Q-2-2 0-12Z',f,2.6),x,y,0,k)
   const card=(x,y,r,center,f=milk)=>g(box(-23,-32,46,64,7,f)+center,x,y,r)
   const grid=(f)=>box(20,20,80,80,12,f)+p('M47 21V99M73 21V99M21 47H99M21 73H99','none',2.4)
   const pen=g(p('M-6 28V-27Q-6-33 0-33Q6-33 6-27V28L0 40Z',gold)+p('M-6-19H6M-6 26H6M-2 35H2'),0,0)
   let a=''
   switch(id){
   case 1:
   a=c(82,34,16,gold,0)+p('M13 95V65L38 44 60 64V95Z',milk)+p('M9 65L37 39 63 65Z',red)+box(50,47,45,48,3,'#ffb275')+p('M45 49L72 22 101 49Z',red)+box(65,70,15,25,7,milk)+box(26,73,11,11,2,blue)+heart(72,59,.55)+p('M11 95H109')+c(98,86,9,mint)+c(88,90,6,mint)+p('M72 22V10L87 14 72 19Z',gold,2.8);break
   case 2:
   a=p('M28 88Q26 69 44 50L32 54 21 49 25 36 42 23 43 12 56 19Q76 18 80 46L78 88Z',lilac)+p('M29 81Q39 65 54 51Q65 40 56 33', 'none',3.3,ink)+c(41,32,2.6,ink,0)+box(20,84,66,13,5,lilac)+p('M72 86Q84 73 81 62H96Q93 73 104 86Z',milk)+c(88,52,12,milk)+box(69,84,38,13,5,milk)+star(91,24,.8);break
   case 3:
   a=g(p('M-39-38H-10C-20-62 20-62 10-38H38V-9C15-20 15 20 38 10V38H10C21 14-21 14-10 38H-39V9C-62 20-62-20-39-9Z',mint)+p('M0-38H38V-9C15-20 15 20 38 10V38H10C21 14-21 14-10 38H-39V0H-9C-19-23 19-23 10 0H0V-10C24 0 24-30 0-22Z',gold,0)+p('M0-38V-21C23-32 23 9 0-1V9C-23-1-23 29 0 21V38H-10C-21 14 21 14 10 38H38V10C15 20 15-20 38-9V-38Z',red),63,65,10);break
   case 4:
   a=card(42,59,-19,heart(0,0,1.1,milk),red)+card(74,61,13,p('M-15-9Q-15-15-8-15H8Q15-15 15-8V3Q15 9 8 9H1L-7 16V9Q-15 9-15 3Z',red,2.8)+[-8,0,8].map(x=>c(x,-3,2,milk,0)).join(''))+heart(65,19,.75);break
   case 5:
   a=grid(milk)+box(48,48,24,24,1,blue,0)+p('M30 30L34 27V40M56 54H65L58 67M81 86H91M88 93V79L80 86M80 28H90L84 34Q94 39 82 41', 'none',3)+g(pen,88,77,34,.91);break
   case 6:
   a=g(box(-34,-40,68,84,9,lilac)+box(-33,28,66,16,7,milk)+p('M-18-39V27M-24 36H24')+star(5,-9,1.45)+star(21,-26,.55,milk),55,59,-10)+g(c(0,-14,11,gold)+c(0,-14,4,milk,2)+p('M0-3V23H10V16H5V12H12V6H6V-3Z',gold,3),87,79,36);break
   case 7:
   a=p('M26 50Q11 75 37 78H76Q93 80 98 68Q113 98 77 98H40Q1 98 13 54Z',mint)+p('M42 77Q64 73 57 59L40 50 54 38Q91 47 77 78Z',mint)+box(18,23,52,38,18,'#8ed777')+c(32,40,3,ink,0)+c(53,40,3,ink,0)+p('M36 49Q41 54 47 49M43 52V62L39 66M43 62L47 66', 'none',2.7)+p('M93 40C71 31 79 65 92 62C106 66 116 32 93 40Z',red)+p('M93 39Q79 22 102 26Q103 36 93 39Z',mint,2.6);break
   case 8:
   a=p('M24 86C-8 43 40 6 76 25C98 37 88 60 68 56Q48 53 59 76C70 104 38 105 24 86Z',milk)+[red,gold,mint,blue].map((v,i)=>c([30,31,48,67][i],[69,47,35,39][i],7,v,2.4)).join('')+g(p('M-6-12L-4 34Q0 43 4 34L6-12Z',red)+box(-7,-15,14,12,2,gold,2.7)+p('M-6-15Q-18-24 3-41Q3-32 9-26Q12-18 6-15Z',lilac),84,65,26);break
   case 9:
   a=g(grid(milk)+[[-27,-27],[0,0],[27,27]].map(([x,y])=>g(p('M-6-6L6 6M-6 6L6-6','none',5,red),x+60,y+60)).join('')+c(87,33,8,'none',4)+c(33,60,8,'none',4)+c(60,87,8,'none',4),-6,7,-6);break
   case 10:
   a=heart(60,62,4.05,red).replace('width="2.7"','width=".9"')+heart(60,62,2.15,milk).replace('width="2.7"','width="1.5"')+g(box(-11,-17,22,34,7,blue,3)+box(-7,-9,14,14,3,milk,2.6)+p('M-6 11H6'),35,75,-43)+star(95,21,.8);break
   case 11:
   a=box(24,25,28,20,5,blue)+box(15,35,86,55,10,blue)+c(56,62,21,milk)+c(56,62,13,lilac)+c(52,58,4,milk,0)+box(79,43,13,7,3,milk,2)+g(pen,91,77,35,.95)+star(81,22,.75);break
   case 12:
   a=card(44,55,-16,heart(0,0,1.2),milk)+card(72,52,13,p('M0-15L12 0 0 15-12 0Z',red))+g(c(0,0,22,red)+c(0,0,13,milk)+p('M0-21V-14M0 14V21M-21 0H-14M14 0H21','none',5,milk)+star(0,0,.7),78,81,18);break
   case 13:
   a=card(40,49,-18,'',mint)+card(57,55,0,'',mint)+card(76,62,17,heart(0,0,1.2)+heart(-14,-22,.38))+star(28,85,.8);break
   case 14:
   a=card(41,56,-14,p('M-10 13L0-13 10 13M-7 6H7','none',5,red))+card(76,53,14,p('M-5-12H9M4-12V5Q4 19-9 9','none',5))+c(70,87,17,gold)+star(70,87,.9,milk);break
   case 16:
   a=star(59,22,.95)+[milk,ink].map((f,i)=>g(box(7,29,30,31,6,f)+box(0,0,44,40,12,f)+box(6,14,32,20,7,'#ffcbad')+p('M15 21v5M29 21v5')+box(5,38,34,8,2,i?red:blue),i?60:14,i?39:31)).join('');break
   case 15:
   a=p('M13 53Q38 47 60 65Q83 47 107 53V95Q76 90 60 102Q44 90 13 95Z',lilac)+p('M20 46Q42 47 60 61Q78 47 100 46V86Q76 84 60 97Q43 84 20 86Z',milk)+p('M60 62V96M29 65L46 70M29 75L46 80M74 70L91 65M74 80L91 75','none',2.7)+star(59,34,2,blue).replace('width="2.6"','width="1.6"')+star(89,25,.75)+star(31,35,.57);break
   }
   return '<svg class="art" aria-hidden="true" viewBox="0 0 120 120" stroke="'+ink+'" stroke-linecap="round" stroke-linejoin="round">'+a+'</svg>'
  }

  const hub = $('gmHub'), detail = $('gmDetail');
  const sources = new Map([...$('gmSources').querySelectorAll('.g-card')].map(b => [keyOf(b),b]));
  const targets = {16:['ember'],
    1:['mono'],2:['chess','chessai','chesslearn'],3:['puzzle','puzzle'],
    4:['fragen','fragen','fragen','fragen'],5:['sudoku','sudoku'],6:['geheimnisse'],
    7:['snake'],8:['party'],9:['ttt','ttt'],10:['trail'],11:['trace'],
    12:['pokerduo','pokerai'],13:['solitaire'],14:['bj'],15:['s-genshinhub','s-genshin']
  };
  const names = {a:'Alle',d:'Zu zweit',s:'Solo',f:'Favoriten'};
  let filter='a', cur=null, selected=null, likes=new Set(), last=0;
  const favKey=()=> 'wir-spiele-favoriten-'+me();
  const partner=()=>window.WIR_LOOK?.partner?.()?.name || (/ida/i.test(pb.authStore.record?.name||'')?'Daniel':'Ida');
  const display=s=>s.replaceAll('Ida',partner());
  const liked=g=>'<button class="like '+(likes.has(g.id)?'loved':'')+'" data-like="'+g.id+'" aria-label="'+g.name+' als Favorit" aria-pressed="'+likes.has(g.id)+'">'+icon('heart')+'</button>';
  hub.innerHTML='<div class="gm-top"><h2>Spielesammlung</h2><button class="round" id="gmRandom" aria-label="Zufallsspiel">'+icon('shuffle')+'</button><button class="round" id="gmFind" aria-label="Spiele suchen">'+icon('search')+'</button></div>'+
    '<input type="search" id="gmQuery" placeholder="Spiel oder Modus suchen …" aria-label="Spiel oder Modus suchen" hidden>'+
    '<div id="gmContinue"></div><small id="gmCount" aria-live="polite"></small>'+
    '<div class="tools">'+Object.entries(names).map(([k,label])=>'<button data-filter="'+k+'" aria-label="'+label+'">'+(k==='a'?'':icon({d:'duo',s:'solo',f:'heart'}[k]))+(k==='f'?'':label)+'</button>').join('')+'</div><div id="gmTiles"></div>';
  function matches(){
    const q=$('gmQuery').value.trim().toLowerCase();
    return catalog.filter(g=>(filter==='a'||g.type.includes(filter)||filter==='f'&&likes.has(g.id)) &&
      [g.name,g.tip,...g.actions.flat()].join(' ').toLowerCase().includes(q));
  }
  function render(){
    const list=matches();
    hub.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.filter)));
    $('gmCount').textContent=list.length+' von '+catalog.length;
    $('gmRandom').disabled=!list.length;
    $('gmTiles').innerHTML=list.map(g=>'<article class="tile" style="--gm-tone:#'+g.color+'"><button class="open" data-open="'+g.id+'">'+art(g.id)+'<b>'+g.name+'</b><small>'+g.tip+'</small></button>'+liked(g)+'</article>').join('') ||
      '<button class="gm-empty" data-filter="a">'+(filter==='f'?'Noch keine passenden Favoriten.':'Keine Treffer.')+' Alle anzeigen</button>';
    refresh();
  }
  // Nur echte Spielstände übernehmen, offene Züge zuerst.
  function active(g){
    return [...new Set(targets[g.id])].map((k,i)=>{
      const b=sources.get(k)?.querySelector('.g-badge');
      if(!b || b.hidden || !b.textContent.trim()) return null;
      return {g,i,text:b.textContent,hot:b.classList.contains('hot')||b.textContent.includes('dran')};
    }).filter(Boolean).sort((a,b)=>Number(b.hot)-Number(a.hot));
  }
  function refresh(){
    const states=catalog.flatMap(active).sort((a,b)=>Number(b.hot)-Number(a.hot));
    const first=states[0];
    const box=$('gmContinue');
    box.replaceChildren();
    if(first && $('gmQuery').hidden){
      const {g,i,text}=first;
      box.innerHTML='<button class="resume" data-resume="'+g.id+'" data-index="'+i+'">'+art(g.id)+'<span><b></b><small></small></span>'+icon('next')+'</button>';
      box.querySelector('b').textContent=G[targets[g.id][i]]?.name||g.name;
      box.querySelector('small').textContent=text;
    }
    hub.querySelectorAll('[data-open]').forEach(b=>{
      const g=game(b.dataset.open), state=states.find(o=>o.g===g);
      b.querySelector('small').textContent=state?.text||g.tip;
      b.classList.toggle('turn',!!state?.hot);
    });
  }
  function openMenu(g){
    selected=g;
    cur=targets[g.id][0];
    detail.style.setProperty('--gm-tone','#'+g.color);
    $('gmHead').textContent='Spiele';
    $('gmTitle').textContent=g.name;
    $('gmTip').textContent=display(g.info);
    detail.querySelector('.gm-art').innerHTML=art(g.id)+liked(g);
    const modes=detail.querySelector('.gm-actions');
    modes.replaceChildren();
    const add=(i,title,tip,resume)=>{
      const b=document.createElement('button');
      b.className='option';
      if(!modes.children.length)b.id='gmPlay';
      else if(modes.children.length===1)b.id='gmInvite';
      const glyph=resume?'play':title.includes('lernen')?'book':/zu zweit|zusammen|gemeinsam/i.test(title)?'duo':/KI|Allein/.test(title)?'solo':'play';
      b.innerHTML='<span class="ico">'+icon(glyph)+'</span><span><b></b><small></small></span>'+icon('next');
      b.querySelector('b').textContent=title;
      b.querySelector('small').textContent=display(tip);
      b.onclick=()=>launch(g,i,resume);
      modes.append(b);
    };
    const ongoing=active(g);
    ongoing.forEach(o=>add(o.i,'Weiterspielen',(G[targets[g.id][o.i]]?.name||g.name)+' · '+o.text,true));
    g.actions.forEach(([title,tip],i)=>{
      if(ongoing.some(o=>o.i===i)&&![3,5,8].includes(g.id))return;
      add(i,title,tip,false);
    });
    if(g.id===3&&!ongoing.length)add(0,'Meine Puzzle','Übersicht öffnen',true);
    $('gmChoose').textContent=g.id===15?'Bereiche':modes.children.length>1?'Modus wählen':'Los geht’s';
    $('gmHistWrap').hidden=!G[cur]?.col;
    $('gmStats').hidden=$('gmStatH').hidden=true;
    $('gmList').textContent='Lädt …';
    let tabs=$('gmHistoryModes');
    if(!tabs){
      tabs=document.createElement('div');
      tabs.id='gmHistoryModes';
      tabs.className='level-chips';
      $('gmHistWrap').prepend(tabs);
    }
    tabs.replaceChildren();
    if(g.id===2){
      for(const key of ['chess','chessai']){
        const b=document.createElement('button');
        b.className='chip-btn'+(key===cur?' on':'');
        b.textContent=key==='chess'?'Zu zweit':'Gegen KI';
        b.onclick=()=>{
          cur=key;
          for(const tab of tabs.children)tab.classList.toggle('on',tab===b);
          $('gmStats').hidden=$('gmStatH').hidden=true;
          $('gmList').textContent='Lädt …';
          load(key);
        };
        tabs.append(b);
      }
    }
    if(G[cur]?.col)load(cur);
    window.UI.show('s-gamemenu');
    $('s-gamemenu').scrollTop=0;
  }
  function launch(g,i,resume){
    if(g.id===16)return window.WIR_EMBER();
    sources.get(targets[g.id][i]).click();
    if(g.id===9)document.querySelector('[data-tseg="'+(i?'ai':'pvp')+'"]').click();
    if(g.id===5)document.querySelector('#sdModes [data-mode="'+((resume?$('gbSudoku').textContent==='Zu zweit':!i)?'coop':'solo')+'"]').click();
    if(g.id===3&&!resume)window.WIR_PUZZLE.create(i?'solo':'together');
    if(g.id===4)window.WIR_FRAGEN(['mix','E','N','D'][i]);
  }
  function toggle(id){
    if(likes.has(id))likes.delete(id);else likes.add(id);
    try{localStorage.setItem(favKey(),JSON.stringify([...likes]));}catch(_){}
    render();
    if(selected?.id===id)detail.querySelector('.like').outerHTML=liked(selected);
  }
  for(const area of [hub,detail])area.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const a=b.dataset;
    if(a.like)toggle(+a.like);
    if(a.open)openMenu(game(a.open));
    if(a.resume)launch(game(a.resume),+a.index,true);
    if(a.filter){filter=a.filter;if(b.classList.contains('gm-empty'))$('gmQuery').value='';render();}
    if(b.id==='gmFind'){
      const input=$('gmQuery');
      input.hidden=!input.hidden;
      input.value='';
      b.innerHTML=icon(input.hidden?'search':'close');
      if(!input.hidden)input.focus();
      render();
    }
    if(b.id==='gmRandom'){
      const list=matches(), pool=list.length>1?list.filter(g=>g.id!==last):list;
      const g=pool[Math.floor(Math.random()*pool.length)];
      if(g){last=g.id;openMenu(g);}
    }
  });
  $('gmQuery').oninput=render;
  new MutationObserver(refresh).observe($('gmSources'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
  document.addEventListener('wir:show',e=>{
    if(e.detail!=='s-games')return;
    try{likes=new Set(JSON.parse(localStorage.getItem(favKey())||'[]'));}catch(_){likes=new Set();}
    render();
  });
  render();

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

})();

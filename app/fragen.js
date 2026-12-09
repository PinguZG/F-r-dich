// Kartenspiel »Fragen«: 150 durchgemischte Karten (Wer würde eher, Ich hab noch nie, Rate mal, Anstarren, Herzfragen) für Ida & Daniel.
// Rein im Gerät, kein Server. {A} = wer dran ist, {B} = der andere. Karte antippen = umdrehen, Wischen/Weiter = nächste Karte.
(() => {
  const $ = id => document.getElementById(id);
  const CATS = {
    W: { n: 'Wer würde eher…', c: '#ffb74d', p: 'Zeigt auf drei gleichzeitig auf den, der es eher täte.' },
    N: { n: 'Ich hab noch nie…', c: '#4dd0e1', p: 'Wer es doch getan hat, erzählt die Geschichte dazu.' },
    R: { n: 'Rate mal', c: '#f06292', p: null },
    A: { n: 'Anstarren', c: '#ba68c8', p: null },
    T: { n: 'Herzfragen', c: '#ef5350', p: 'Beide antworten, einer nach dem anderen.' }
  };
  const Q = [
  ["W","beim Kino einschlafen?"],["W","sich auf einer Wanderung verlaufen?"],["W","den Jahrestag vergessen?"],["W","für ein Date alles stehen und liegen lassen?"],["W","beim Film weinen?"],["W","heimlich Snacks essen, die für beide gedacht waren?"],["W","zu spät zum Date kommen?"],["W","einen Streit zuerst beenden?"],["W","mitten in der Nacht wecken, nur um zu kuscheln?"],["W","ein Geschenk schon Wochen vorher verraten?"],
  ["W","bei einem Horrorfilm zuerst wegschauen?"],["W","sich im Urlaub spontan einen Roller mieten?"],["W","sich ein Tattoo für den anderen stechen lassen?"],["W","beim Karaoke zum Mikro greifen?"],["W","beim Kochen etwas anbrennen lassen?"],["W","den Wecker fünfmal snoozen?"],["W","im Zug mit Fremden ins Gespräch kommen?"],["W","beim Brettspiel schummeln?"],["W","einen Heiratsantrag planen?"],["W","mitten im Satz einschlafen?"],
  ["W","das Handy beim Date nicht weglegen?"],["W","im Lotto gewinnen und es sofort rumerzählen?"],["W","das letzte Stück Pizza nehmen, ohne zu fragen?"],["W","beim Streit schmollen statt reden?"],["W","einen Liebesbrief schreiben?"],["W","sich bei einem Fehler zuerst entschuldigen?"],["W","heimlich ein Haustier mitbringen?"],["W","spontan auswandern?"],["W","alte peinliche Fotos von sich verstecken?"],["W","auf einer Party stundenlang quatschen und die Zeit vergessen?"],
  ["W","mehr Geld für Klamotten ausgeben?"],["W","sich vor einer Spinne retten lassen?"],["W","beim Minigolf unbedingt gewinnen wollen?"],["W","nachts als Erstes Hunger bekommen?"],["W","einen ganzen Tag ohne Handy aushalten?"],["W","ein Überraschungsdate vorbereiten?"],["W","sich einen peinlichen Kosenamen ausdenken?"],["W","ein Jahr lang im Camper leben?"],["W","beim ersten Treffen schon gewusst haben, dass es etwas Ernstes wird?"],["W","den Abwasch ewig aufschieben?"],
  ["N","…im Kino geknutscht."],["N","…heimlich das Handy von jemandem durchgeschaut."],["N","…jemanden online gestalkt."],["N","…einen Liebesbrief geschrieben."],["N","…in der Öffentlichkeit getanzt."],["N","…einen Crush auf einen Promi gehabt."],["N","…nackt gebadet."],["N","…bei einem Date gelogen, um cooler zu wirken."],["N","…mich bei einem Date richtig blamiert."],["N","…vor Verliebtheit nicht schlafen können."],
  ["N","…heimlich Fotos von jemandem gemacht."],["N","…bei einer Hochzeit geweint."],["N","…einen Song für jemanden ausgesucht."],["N","…absichtlich einen Streit angefangen."],["N","…einen Knutschfleck gehabt."],["N","…mir ein Lied nur wegen einer Person immer wieder angehört."],["N","…Gedichte geschrieben."],["N","…die Schule oder Arbeit geschwänzt."],["N","…richtigen Liebeskummer gehabt."],["N","…jemanden versetzt."],
  ["N","…in einem fremden Bett aufgewacht und erst mal überlegen müssen, wo ich bin."],["N","…mir Gedanken über eine Hochzeit gemacht."],["N","…ein Geschenk so gut versteckt, dass ich es nicht wiederfand."],["N","…nach einem Treffen mehr als zehnmal aufs Handy geschaut."],["N","…mir einen Namen für ein späteres Kind überlegt."],
  ["R","Was ist {B}s Lieblingsessen?"],["R","Was war {B}s erster Gedanke, als ihr euch kennengelernt habt?"],["R","Welcher Film bringt {B} garantiert zum Weinen?"],["R","Was ist {B}s größte Angst?"],["R","Welchen Ort würde {B} sofort bereisen?"],["R","Was ist {B}s peinlichster Moment aus der Schulzeit?"],["R","Welche Eigenschaft an dir mag {B} am meisten?"],["R","Wie viele Kinder wünscht sich {B} irgendwann?"],["R","Welches Lied würde {B} auf eine einsame Insel mitnehmen?"],["R","Was nervt {B} an dir manchmal?"],
  ["R","Was ist {B}s Lieblingsfarbe?"],["R","Was würde {B} mit einer Million zuerst machen?"],["R","Welche Superkraft würde {B} wählen?"],["R","Was ist {B}s liebster Wochentag und warum?"],["R","Was war {B}s Kindheitstraumberuf?"],["R","Was bestellt {B} im Restaurant am wahrscheinlichsten?"],["R","Worauf freut sich {B} gerade am meisten?"],["R","Was ist {B}s größte Macke?"],["R","Wie sieht für {B} der perfekte Sonntag aus?"],["R","Welches Tier wäre {B}?"],
  ["R","Was war {B}s schönster Moment mit dir?"],["R","Welche Serie könnte {B} ewig schauen?"],["R","Was war das beste Geschenk, das {B} je bekommen hat?"],["R","Wovon träumt {B} heimlich?"],["R","Wann geht {B} an einem freien Tag ins Bett?"],["R","Welchen Spitznamen mochte {B} als Kind (oder hasste ihn)?"],["R","Was ist {B}s Lieblingsort in eurer Stadt?"],["R","Welche Jahreszeit mag {B} am liebsten?"],["R","Was ist das Erste, was {B} morgens macht?"],["R","Was würde {B} an sich selbst gern ändern?"],
  ["R","Was ist {B}s Lieblingsgetränk?"],["R","Welches Hobby würde {B} gern anfangen?"],["R","Worüber kann sich {B} stundenlang aufregen?"],["R","Was hat {B} an dir als Erstes gefallen?"],["R","Welche Reise soll es als Nächstes sein, wenn es nach {B} geht?"],["R","Wie würde {B} sein Traumhaus beschreiben?"],["R","Mit welchem einen Wort beschreibt {B} sich selbst am besten?"],["R","Wie lange braucht {B} im Bad?"],["R","Welchen Urlaub vergisst {B} nie?"],["R","Was ist {B}s Lieblingsmoment des Tages?"],
  ["A","Schaut euch 60 Sekunden in die Augen, ohne zu lachen. Wer zuerst lacht, verliert."],["A","Starrt euch an und sagt abwechselnd, was ihr am anderen mögt – ohne wegzuschauen."],["A","{A} schaut {B} 30 Sekunden an. {B} darf keine Miene verziehen."],["A","Eine Minute Blickkontakt, kein Wort. Danach: Was habt ihr gedacht?"],["A","{A} zeigt nur mit dem Blick, was gerade gefühlt wird. {B} rät."],["A","Wer zuerst blinzelt, erfüllt dem anderen einen kleinen Wunsch."],["A","Schaut euch an und erzählt, wie ihr euch beim ersten Mal gesehen habt."],["A","{A} macht die peinlichste Grimasse der Welt, {B} muss ernst bleiben."],["A","Haltet Händchen und schaut euch 45 Sekunden an. Was fällt euch auf?"],["A","Flüstert euch abwechselnd Komplimente zu, Stirn an Stirn."],
  ["A","{A} schließt die Augen und beschreibt {B}s Gesicht aus dem Gedächtnis. Dann wird kontrolliert."],["A","{A} sagt ohne Worte „Ich vermisse dich“. {B} rät, was gemeint war."],["A","Starrt euch an und zählt gemeinsam rückwärts von 20, ohne zu lachen."],["A","{A} sucht ein Detail an {B}s Gesicht, das {A} liebt, und sagt es."],["A","Zwei Minuten Blickkontakt, dann sagt gleichzeitig ein Wort, das ihr gerade fühlt."],["A","Wer zuerst wegschaut, gibt dem anderen einen Kuss."],["A","{A} macht ein Pokerface, {B} versucht {A} zum Lachen zu bringen – ohne Berührung."],["A","Sagt abwechselnd „Ich liebe an dir …“ ohne Pause, bis einer stockt."],["A","{B} spiegelt 30 Sekunden jede Bewegung von {A}."],["A","Schaut euch an und stellt euch vor, wie ihr in 10 Jahren ausseht. Erzählt es."],
  ["T","Wann hast du zum ersten Mal gespürt, dass du den anderen liebst?"],["T","Was ist dein größter Traum für uns?"],["T","Wovor hast du in unserer Beziehung manchmal Angst?"],["T","Welchen Moment mit uns würdest du gern noch einmal erleben?"],["T","Was brauchst du, wenn du einen schlechten Tag hast?"],["T","Was hat sich durch den anderen in deinem Leben verändert?"],["T","Welche kleine Geste des anderen bedeutet dir am meisten?"],["T","Wo möchtest du mit dem anderen alt werden?"],["T","Was hast du dem anderen noch nie gesagt, würdest es aber gern?"],["T","Wofür bist du dem anderen am dankbarsten?"],
  ["T","Was war dein erster Eindruck vom anderen – ehrlich?"],["T","Welche Tradition wollt ihr ab jetzt jedes Jahr haben?"],["T","Was wünschst du dir mehr von uns?"],["T","Was bringt dich beim anderen am meisten zum Lachen?"],["T","Wann hast du dich beim anderen am sichersten gefühlt?"],["T","Welches Abenteuer sollt ihr unbedingt zusammen erleben?"],["T","Was würdest du deinem früheren Ich über uns sagen?"],["T","Was ist dein liebster ruhiger Moment mit dem anderen?"],["T","Welche Eigenschaft würdest du gern vom anderen lernen?"],["T","Was bedeutet für dich Zuhause?"],
  ["T","Welche Frage hast du dich bisher nie getraut zu stellen?"],["T","Wie sieht euer perfekter Alltag in 5 Jahren aus?"],["T","Was ist das Mutigste, das du für den anderen tun würdest?"],["T","Woran erkennst du, dass es dem anderen nicht gut geht?"],["T","Beschreibe in einem Satz, was ihr zwei seid."]
  ];
  const NAMES = ['Ida', 'Daniel'];
  const on = new Set(Object.keys(CATS));
  let deck = [], i = 0, flipped = false, busy = false, built = false;

  const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const isActive = () => $('s-fragen').classList.contains('active');

  function build() {
    deck = shuffle(Q.map((q, k) => ({ k: k + 1, c: q[0], t: q[1] })).filter(x => on.has(x.c)));
    const f = Math.random() < .5 ? 0 : 1;
    deck.forEach((d, n) => { d.who = (n + f) % 2; });
    i = 0; built = true; render();
  }
  const SKELETON = '<div class="face back"><div class="fq-heart">💞</div><div class="fq-tx">Ida &amp; Daniel</div></div>'
    + '<div class="face front"><div class="fq-cat"></div><div class="fq-who"></div><div class="fq-q"></div><div class="fq-hint"></div><div class="fq-num"></div></div>';
  function render() {
    const card = $('fqCard');
    card.className = 'fq-card'; flipped = false;
    if (!deck.length || i >= deck.length) {
      card.innerHTML = '<div class="face back"><div class="fq-heart">' + (deck.length ? '🎉' : '💜') + '</div><div class="fq-tx">' + (deck.length ? 'Stapel durch!' : 'Wähl eine Kategorie') + '</div></div>';
    } else {
      const d = deck[i], cat = CATS[d.c], A = NAMES[d.who], B = NAMES[1 - d.who];
      card.innerHTML = SKELETON;
      const fr = card.querySelector('.front');
      fr.style.setProperty('--cc', cat.c);
      let txt = d.t.replaceAll('{A}', A).replaceAll('{B}', B), who = 'Beide';
      if (d.c === 'W') txt = 'Wer würde eher ' + txt;
      else if (d.c === 'N') txt = 'Ich hab noch nie ' + txt;
      else if (d.c === 'R') who = A + ' rät';
      else if (d.c === 'A') who = 'Los geht’s';
      fr.querySelector('.fq-cat').textContent = cat.n;
      fr.querySelector('.fq-who').textContent = who;
      fr.querySelector('.fq-q').textContent = txt;
      fr.querySelector('.fq-hint').textContent = cat.p || (d.c === 'R' ? B + ' sagt danach, ob es stimmt.' : 'Zeit lassen – kein Handy.');
      fr.querySelector('.fq-num').textContent = 'Karte ' + d.k + ' von ' + Q.length;
    }
    const n = deck.length;
    $('fqCnt').textContent = n ? Math.min(i + 1, n) + ' / ' + n : '';
    $('fqProg').style.width = n ? (Math.min(i, n) / n * 100) + '%' : '0';
  }
  function flip() {
    if (busy || !deck.length || i >= deck.length) return;
    flipped = !flipped; $('fqCard').classList.toggle('flip', flipped);
  }
  function go(dir) {
    if (busy || !deck.length) return;
    const ni = i + dir;
    if (ni < 0 || (dir > 0 && i >= deck.length)) return;
    busy = true; $('fqCard').classList.add('out');
    setTimeout(() => { i = ni; render(); busy = false; }, 280);
  }

  function init() {
    $('fqCard').addEventListener('click', flip);
    $('fqNext').onclick = () => go(1);
    $('fqPrev').onclick = () => go(-1);
    $('fqShuf').onclick = build;
    const chips = $('fqChips');
    Object.entries(CATS).forEach(([k, v]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'fq-chip on'; b.style.setProperty('--c', v.c); b.textContent = v.n;
      b.onclick = () => {
        if (on.has(k)) { if (on.size === 1) return; on.delete(k); } else on.add(k);
        b.classList.toggle('on', on.has(k)); build();
      };
      chips.appendChild(b);
    });
    let sx = null;
    const st = $('s-fragen');
    st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    st.addEventListener('touchend', e => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (dx < -60) go(1); else if (dx > 60) go(-1);
    });
    document.addEventListener('keydown', e => {
      if (!isActive()) return;
      if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
    });
  }
  init();
  document.addEventListener('wir:show', e => { if (e.detail === 's-fragen' && !built) build(); });
})();

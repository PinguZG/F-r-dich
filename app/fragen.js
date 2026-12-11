// Kartenspiel »Fragen«: durchgemischte Karten für Ida & Daniel, um ins Gespräch zu kommen und Neues voneinander zu erfahren.
// Rein im Gerät, kein Server. {A} = wer dran ist, {B} = der andere. Karte antippen = umdrehen, Wischen/Weiter = nächste Karte.
(() => {
  const $ = id => document.getElementById(id);
  const CATS = {
    W: { n: 'Wer würde eher…', c: '#ffb74d', who: 'Beide', p: 'Auf drei gleichzeitig zeigen – und dann erklären, warum.' },
    N: { n: 'Ich hab noch nie…', c: '#4dd0e1', who: 'Beide', p: 'Wer es doch getan hat, erzählt kurz die Geschichte dazu.' },
    R: { n: 'Rate mal', c: '#f06292', who: '{A} rät', p: 'Erst raten, dann sagt {B}, was stimmt. Was war überraschend?' },
    E: { n: 'Erzähl mal', c: '#ba68c8', who: '{A} erzählt', p: '{B} hört zu und darf nachfragen.' },
    T: { n: 'Tiefgang', c: '#7986cb', who: 'Beide', p: 'Beide antworten. Nachfragen ausdrücklich erwünscht.' },
    Z: { n: 'Wir zwei', c: '#ef5350', who: 'Beide', p: 'Beide antworten, ehrlich und ohne Eile.' },
    V: { n: '🌙 Deeptalk', c: '#9575cd', who: '{A} antwortet', p: '{A} antwortet ehrlich, {B} hört zu und fragt nach. Feste Reihenfolge, immer abwechselnd.' },
    D: { n: '🍻 Trinkkarten', c: '#26a69a', who: '{A} ist dran', p: 'Wer verliert, trinkt einen Schluck – alkoholfrei geht genauso.' }
  };
  const Q = [
    ['W', 'eine Reise ohne Plan antreten?'], ['W', 'noch einmal ganz von vorn anfangen?'], ['W', 'einen sicheren Job gegen einen Traum eintauschen?'], ['W', 'zugeben, wenn er oder sie falsch lag?'], ['W', 'einem Fremden in Not helfen, auch wenn es unbequem ist?'],
    ['W', 'einen Streit ansprechen, statt ihn auszusitzen?'], ['W', 'ein Geheimnis länger für sich behalten?'], ['W', 'ein Leben auf dem Land führen wollen?'], ['W', 'in einer Krise ruhig bleiben?'], ['W', 'sich auf ein Abenteuer einlassen, vor dem er oder sie Angst hat?'],
    ['W', 'aus Neugier einen völlig fremden Beruf ausprobieren?'], ['W', 'ein Buch schreiben?'], ['W', 'sich ehrenamtlich engagieren?'], ['W', 'Geld lieber für Erlebnisse als für Dinge ausgeben?'], ['W', 'jahrelang im Ausland leben wollen?'],
    ['W', 'Pläne spontan über den Haufen werfen?'], ['W', 'nach einem schlechten Tag lieber allein sein wollen?'], ['W', 'alte Freundschaften aktiv pflegen?'], ['W', 'sich Hilfe holen, wenn es ihm oder ihr nicht gut geht?'], ['W', 'mit 80 noch etwas ganz Neues lernen?'],
    ['W', 'einen Marathon laufen?'], ['W', 'über Gefühle zuerst sprechen?'], ['W', 'Dinge aufheben, die er oder sie eigentlich nicht mehr braucht?'], ['W', 'eine Entscheidung lange durchdenken, bevor er oder sie handelt?'], ['W', 'sich von einer anderen Meinung überzeugen lassen?'],
    ['N', '…ein Instrument gelernt.'], ['N', '…allein verreist.'], ['N', '…einen Menschen komplett aus meinem Leben gestrichen.'], ['N', '…gekündigt, ohne einen Plan B zu haben.'], ['N', '…mich bei jemandem nach Jahren entschuldigt.'],
    ['N', '…ein Tagebuch geführt.'], ['N', '…einen Berg bestiegen.'], ['N', '…in einem anderen Land gelebt.'], ['N', '…bei einer Prüfung geschummelt.'], ['N', '…einen Brief an mein früheres Ich geschrieben.'],
    ['N', '…um Hilfe gebeten, obwohl es mir schwerfiel.'], ['N', '…bewusst einen Sonnenaufgang angeschaut.'], ['N', '…mich für etwas geschämt, das ich später stolz erzählt habe.'], ['N', '…einen Traum aufgegeben, den ich heute vermisse.'], ['N', '…eine Nacht durchgemacht, nur um zu reden.'],
    ['R', 'Was würde {B} tun, wenn Geld keine Rolle spielte?'], ['R', 'Worauf ist {B} im Leben am meisten stolz?'], ['R', 'Was hat {B} als Kind am meisten geprägt?'], ['R', 'Welche Entscheidung bereut {B} am meisten?'], ['R', 'Wovor hat {B} wirklich Angst?'],
    ['R', 'Was gibt {B} an einem schlechten Tag Kraft?'], ['R', 'Welches Buch, welcher Film oder welche Serie hat {B} verändert?'], ['R', 'Welchen Menschen bewundert {B} am meisten?'], ['R', 'Was war {B}s schwierigste Zeit?'], ['R', 'Was wünscht sich {B} von sich selbst in fünf Jahren?'],
    ['R', 'Was ist {B}s liebster Ort auf der Welt und warum?'], ['R', 'Welche Eigenschaft an sich mag {B} am wenigsten?'], ['R', 'Was ist das größte Missverständnis über {B}?'], ['R', 'Welcher gemeinsame Moment mit dir war für {B} besonders?'], ['R', 'Wofür ist {B} dir am dankbarsten?'],
    ['R', 'Welches Lied beschreibt {B}s Leben gerade?'], ['R', 'Welches Thema würde {B} gern besser verstehen?'], ['R', 'Was macht {B} glücklich, was andere kaum bemerken?'], ['R', 'Welchen Rat würde {B} der 16-jährigen Version von sich geben?'], ['R', 'Wie sieht {B}s perfekter freier Tag aus?'],
    ['R', 'Was würde {B} nie wieder tun?'], ['R', 'Welcher Traum ist für {B} noch offen?'], ['R', 'Worin ist {B} besser, als {B} selbst glaubt?'], ['R', 'Was beschäftigt {B} gerade am meisten?'], ['R', 'Welche Werte sind {B} am wichtigsten?'],
    ['R', 'An welchen peinlichen Moment erinnert sich {B} heute noch?'], ['R', 'Was würde {B} gern öfter tun?'], ['R', 'Welche Erinnerung würde {B} nie hergeben?'], ['R', 'Was wäre {B}s Traumjob?'], ['R', 'Was findet {B} an dir noch rätselhaft?'],
    ['E', 'Erzähl von dem Moment, in dem du zuletzt richtig stolz auf dich warst.'], ['E', 'Erzähl von einem Menschen, der dein Leben geprägt hat.'], ['E', 'Erzähl von deiner frühesten Kindheitserinnerung.'], ['E', 'Erzähl von einem Ort, an dem du dich als Kind sicher gefühlt hast.'], ['E', 'Erzähl von einem Fehler, aus dem du viel gelernt hast.'],
    ['E', 'Erzähl von einem Tag, den du nie vergessen wirst.'], ['E', 'Erzähl, was du als Kind unbedingt werden wolltest – und was daraus wurde.'], ['E', 'Erzähl von einer Zeit, in der du dich fehl am Platz gefühlt hast.'], ['E', 'Erzähl von einer Entscheidung, die dein Leben verändert hat.'], ['E', 'Erzähl von deiner Familie: Was hat sie dir mitgegeben, was gut war und was weniger?'],
    ['E', 'Erzähl von einer Freundschaft, die dir viel bedeutet.'], ['E', 'Erzähl von etwas, das du gerade lernst oder lernen möchtest.'], ['E', 'Erzähl von einem Moment, in dem du Mut gebraucht hast.'], ['E', 'Erzähl von einer Kleinigkeit, die dich im Alltag glücklich macht.'], ['E', 'Erzähl von einer Reise, die dich beeindruckt hat.'],
    ['E', 'Erzähl von einem Menschen, den du vermisst.'], ['E', 'Erzähl von etwas, das du früher geglaubt hast und heute anders siehst.'], ['E', 'Erzähl von einem Interesse, über das du nie genug redest.'], ['E', 'Erzähl von einem Streit, der sich am Ende gelohnt hat.'], ['E', 'Erzähl von deiner Schulzeit: Wer warst du damals?'],
    ['E', 'Erzähl von einem Geruch, Lied oder Ort, der dich sofort zurückversetzt.'], ['E', 'Erzähl von etwas Peinlichem, über das du heute lachen kannst.'], ['E', 'Erzähl von einem Wunsch, den du nie ausgesprochen hast.'], ['E', 'Erzähl von deinem ersten Eindruck von {B} und wie er sich verändert hat.'], ['E', 'Erzähl von etwas, das du gern noch mit {B} erleben würdest.'],
    ['E', 'Erzähl von einem Moment, in dem du dich von {B} richtig gesehen gefühlt hast.'], ['E', 'Erzähl von etwas, das dich an dir selbst überrascht hat.'], ['E', 'Erzähl von einem Vorbild und was du dir von ihm abgeschaut hast.'], ['E', 'Erzähl von etwas, das du dir lange nicht verzeihen konntest – und wie es heute ist.'], ['E', 'Erzähl von einem Traum, der dich nicht loslässt.'],
    ['T', 'Was bedeutet für dich ein gutes Leben?'], ['T', 'Wovor hast du am meisten Angst, wenn du an die Zukunft denkst?'], ['T', 'Was würdest du tun, wenn du wüsstest, dass du nicht scheitern kannst?'], ['T', 'Wann hast du dich zuletzt wirklich verstanden gefühlt?'], ['T', 'Gibt es etwas, das du schon lange erzählen wolltest und bisher nie getan hast?'],
    ['T', 'Was brauchst du, um dich sicher zu fühlen?'], ['T', 'Wie gehst du mit Enttäuschung um?'], ['T', 'Was bedeutet Erfolg für dich – und hat sich das verändert?'], ['T', 'Welche Rolle spielen Glaube, Sinn oder Spiritualität in deinem Leben?'], ['T', 'Was ist die wichtigste Lektion, die du bisher gelernt hast?'],
    ['T', 'Welche Eigenschaft hat dir am meisten geholfen und welche im Weg gestanden?'], ['T', 'Wie möchtest du in Erinnerung bleiben?'], ['T', 'Was würdest du an deiner Kindheit ändern, wenn du könntest?'], ['T', 'Wann fühlst du dich am meisten wie du selbst?'], ['T', 'Was macht dir Mut, wenn alles unsicher ist?'],
    ['T', 'Wie gehst du mit Einsamkeit um?'], ['T', 'Was würdest du gern loslassen?'], ['T', 'Welche Meinung hast du, die viele nicht teilen?'], ['T', 'Wodurch hast du dich zuletzt verändert?'], ['T', 'Was bedeutet Freiheit für dich?'],
    ['T', 'Wofür würdest du viel aufgeben?'], ['T', 'Was ist dir wichtiger: Sicherheit oder Abenteuer? Und warum?'], ['T', 'Welche Frage würdest du gern einem Menschen aus deiner Vergangenheit stellen?'], ['T', 'Was hast du in den letzten Jahren über dich selbst herausgefunden?'], ['T', 'Wie wichtig ist dir die Anerkennung anderer?'],
    ['T', 'Wann hast du zuletzt aus echter Überzeugung Nein gesagt?'], ['T', 'Was würdest du im Umgang mit Konflikten gern besser können?'], ['T', 'Wie stellst du dir dein Leben mit 70 vor?'], ['T', 'Was beschäftigt dich gerade, worüber du kaum sprichst?'], ['T', 'Wenn du eine Sache auf der Welt ändern könntest, welche?'],
    ['Z', 'Was hat sich durch uns in deinem Leben verändert?'], ['Z', 'Was schätzt du an unserer Art, uns nach einem Streit zu versöhnen?'], ['Z', 'Wann hast du dich uns zuletzt besonders verbunden gefühlt?'], ['Z', 'Was wünschst du dir mehr von uns beiden?'], ['Z', 'Was sollten wir unbedingt zusammen erleben?'],
    ['Z', 'Wie viel Zeit allein brauchst du, und wie sage ich dir am besten, wenn ich sie dir geben soll?'], ['Z', 'Wie zeigst du Liebe, und wie fühlst du sie am stärksten?'], ['Z', 'Wann hast du gemerkt, dass es mit uns ernst wird?'], ['Z', 'Gibt es etwas, das ich besser verstehen sollte?'], ['Z', 'Welche Tradition wollen wir uns aufbauen?'],
    ['Z', 'Wie wollen wir in fünf Jahren leben – wo und wie?'], ['Z', 'Was ist dir in unserer Beziehung unverhandelbar?'], ['Z', 'Wobei wünschst du dir mehr Unterstützung von mir?'], ['Z', 'Worüber sollten wir öfter reden?'], ['Z', 'Welche Angewohnheit von mir bringt dich zum Schmunzeln?'],
    ['Z', 'Was hat dich an mir anfangs überrascht?'], ['Z', 'Wie wollen wir mit Geld und gemeinsamen Zielen umgehen?'], ['Z', 'Was an uns sollte genau so bleiben?'], ['Z', 'Was hilft dir, wenn du schlecht drauf bist – und was nicht?'], ['Z', 'Wofür bist du mir dankbar?'],
    ['D', 'Klatschen: {A} startet mit 1 Klatscher, abwechselnd kommt immer einer dazu (2, 3, 4 …). Wer sich verzählt oder aus dem Takt kommt, trinkt.'],
    ['D', 'Klatsch-Duell: {A} klatscht einen kurzen Rhythmus vor, {B} macht ihn nach. Dann wird der Rhythmus abwechselnd länger. Wer patzt, trinkt.'],
    ['D', 'Kategorien: {A} nennt eine Kategorie (zum Beispiel Automarken). Abwechselnd etwas dazu nennen. Wer nichts mehr weiß, trinkt.'],
    ['D', 'Schere, Stein, Papier: Best of 3. Wer verliert, trinkt.'],
    ['D', 'Wahrheit oder Trinken: {B} stellt {A} eine Frage. {A} antwortet ehrlich oder trinkt.'],
    ['D', 'Reimspiel: {A} nennt ein Wort, abwechselnd darauf reimen. Wer nichts mehr findet, trinkt.'],
    ['D', 'Tier-ABC: Abwechselnd ein Tier mit A, B, C … Wer hängt, trinkt.'],
    ['D', 'Sieben: Abwechselnd hochzählen. Bei jeder 7 und jedem Vielfachen davon wird geklatscht statt gezählt. Wer sich irrt, trinkt.'],
    ['D', 'Münzwurf: {B} tippt dreimal hintereinander Kopf oder Zahl. Für jeden falschen Tipp ein Schluck.'],
    ['D', 'Nie Ja, nie Nein: Bis zur nächsten Karte darf keiner „ja“ oder „nein“ sagen. Wer es doch sagt, trinkt.'],
    ['D', 'Namenlos: Bis zur nächsten Karte darf keiner den Namen des anderen sagen. Verstoß: trinken.'],
    ['D', 'Linke Hand: Bis zur nächsten Karte wird nur mit links getrunken. Verstoß: noch ein Schluck.'],
    ['D', 'Pantomime: {A} spielt einen Filmtitel vor, {B} hat 30 Sekunden zum Raten. Nicht erraten: {B} trinkt.'],
    ['D', 'Wer kennt mich besser: {A} stellt {B} eine Frage über sich selbst. Falsche Antwort: {B} trinkt.'],
    ['D', 'Wasserfall: Beide trinken gleichzeitig. {A} darf jederzeit aufhören, {B} hört erst danach auf.'],
    ['D', 'Zwei Wahrheiten, eine Lüge: {A} erzählt drei Dinge über sich. {B} rät die Lüge. Falsch geraten: {B} trinkt, richtig: {A}.'],
    ['D', 'Ich packe meinen Koffer: Abwechselnd etwas dazupacken und alles bisher Genannte wiederholen. Wer sich verhaspelt, trinkt.'],
    ['D', 'Zungenbrecher: {A} sagt dreimal schnell „Fischers Fritz fischt frische Fische“. Verhaspelt: trinken. Danach ist {B} dran.'],
    ['D', '21: Abwechselnd 1 bis 3 Zahlen weiterzählen. Wer „21“ sagen muss, trinkt.'],
    ['D', 'Handy weg: Wer bis zur nächsten Karte aufs Handy schaut, trinkt.'],
    ['D', 'Gefühlte Minute: Beide schließen die Augen. {A} sagt „Los“. Wer glaubt, dass 30 Sekunden um sind, hebt die Hand. Wer weiter danebenliegt, trinkt.'],
    ['D', 'Stimmt das?: {A} sagt etwas, das {B} angeblich nie macht. Stimmt es nicht, trinkt {A}.'],
    ['D', 'Daumen: Irgendwann in den nächsten Minuten legt {A} unauffällig den Daumen auf den Tisch. {B} muss es merken und nachmachen. Zu spät: trinken.'],
    ['D', 'Wörterkette: {A} nennt ein Wort, der Nächste braucht ein Wort mit dem letzten Buchstaben. Wer keins findet, trinkt.']
  ];
    // Deeptalk: feste Reihenfolge (nicht gemischt). Karte 1 = Ida antwortet, 2 = Daniel antwortet …; ungerade Karten (auch Daniels Wunschfragen 3, 5, 7, 9) beantwortet Ida.
  const DT = [
    'Wann hast du dich in letzter Zeit von mir am meisten gesehen gefühlt?',
    'Was ist ein Moment mit mir, an den du dich am liebsten erinnerst?',
    'Was stört dich am meisten an deinem Partner? Mindestens ein Punkt.',
    'Was wünschst du dir, dass ich öfter von mir aus tue, ohne dass du fragen musst?',
    'Was liebst du am meisten an deinem Partner?',
    'Welche Angst in unserer Beziehung sprichst du selten aus?',
    'Wann fühlst du dich am meisten allein?',
    'Wie fühlst du dich, wenn wir uns streiten – und was brauchst du danach?',
    'Welche Dinge in der Beziehung würdest du ändern, wenn du könntest?',
    'Was hat dich an mir geprägt oder verändert, seit wir zusammen sind?',
    'Wobei fühlst du dich von mir wirklich unterstützt – und wobei zu wenig?',
    'Gibt es etwas, das du mir schon lange sagen wolltest?',
    'Wie sieht für dich ein perfekter gemeinsamer Tag in zehn Jahren aus?',
    'Was musst du von mir hören, damit du dich geliebt fühlst?',
    'Worauf bist du an uns als Paar am meisten stolz?',
    'Welche Eigenschaft von dir macht es mir manchmal schwer – und wie kann ich damit besser umgehen?',
    'Was bedeutet Vertrauen für dich, und wann hast du es bei mir am stärksten gespürt?',
    'Was würdest du gern öfter gemeinsam erleben, wofür wir uns zu selten Zeit nehmen?',
    'Wovor hast du im Moment am meisten Sorge, wenn du an die Zukunft denkst?',
    'Wann hast du dich zuletzt von mir missverstanden gefühlt?',
    'Wie wichtig sind dir Nähe und Zeit für dich allein – und wo müssen wir uns besser abstimmen?',
    'Was ist etwas, das du an dir selbst in unserer Beziehung gern verändern würdest?',
    'Was ist dein größter Wunsch für uns beide?',
    'Wenn wir in einem Jahr zurückblicken: Was soll bis dahin anders oder besser sein?'
  ];
  const NAMES = ['Ida', 'Daniel'];
  const on = new Set(Object.keys(CATS).filter(k => k !== 'D' && k !== 'V')); // Trinkkarten zunächst aus
  let deck = [], i = 0, flipped = false, busy = false, built = false;

  const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const isActive = () => $('s-fragen').classList.contains('active');
  const SKELETON = '<div class="face back"><div class="fq-heart">💞</div><div class="fq-tx">Ida &amp; Daniel</div></div>'
    + '<div class="face front"><div class="fq-cat"></div><div class="fq-who"></div><div class="fq-q"></div><div class="fq-hint"></div><div class="fq-num"></div></div>';

  function build() {
    if (on.has('V')) {
      deck = DT.map((t, n) => ({ k: n + 1, c: 'V', t, who: n % 2 })); // fest: Ida fängt an, dann abwechselnd
    } else {
      deck = shuffle(Q.map((q, k) => ({ k: k + 1, c: q[0], t: q[1] })).filter(x => on.has(x.c)));
      const f = Math.random() < .5 ? 0 : 1;
      deck.forEach((d, n) => { d.who = (n + f) % 2; });
    }
    i = 0; built = true; render();
  }
  function render() {
    const card = $('fqCard');
    card.className = 'fq-card'; flipped = false;
    if (!deck.length || i >= deck.length) {
      card.innerHTML = '<div class="face back"><div class="fq-heart">' + (deck.length ? '🎉' : '💜') + '</div><div class="fq-tx">' + (deck.length ? 'Stapel durch!' : 'Wähl eine Kategorie') + '</div></div>';
    } else {
      const d = deck[i], cat = CATS[d.c], A = NAMES[d.who], B = NAMES[1 - d.who];
      const sub = s => s.replaceAll('{A}', A).replaceAll('{B}', B);
      card.innerHTML = SKELETON;
      const fr = card.querySelector('.front');
      fr.style.setProperty('--cc', cat.c);
      fr.querySelector('.fq-cat').textContent = cat.n;
      fr.querySelector('.fq-who').textContent = sub(cat.who);
      fr.querySelector('.fq-q').textContent = (d.c === 'W' ? 'Wer würde eher ' : d.c === 'N' ? 'Ich hab noch nie ' : '') + sub(d.t);
      fr.querySelector('.fq-hint').textContent = sub(cat.p);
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
      b.dataset.k = k; b.type = 'button'; b.className = 'fq-chip' + (on.has(k) ? ' on' : ''); b.style.setProperty('--c', v.c); b.textContent = v.n;
      b.onclick = () => {
        if (k === 'V') { on.clear(); on.add('V'); }
        else if (on.has(k)) { if (on.size === 1) return; on.delete(k); }
        else { on.delete('V'); on.add(k); }
        chips.querySelectorAll('.fq-chip').forEach(c => c.classList.toggle('on', on.has(c.dataset.k)));
        build();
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

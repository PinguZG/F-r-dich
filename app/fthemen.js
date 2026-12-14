// Tägliche Frage + Fragen-Arten mit Unterthemen im Spiele-Tab.
// Läuft neben den anderen Skripten, ändert keine bestehenden Elemente und fügt nur neue Bereiche ein.
// Antworten liegen in daily_answers (pb_migrations/1794300000_wir_fragen.js). Fehlt die Collection noch,
// zeigen die Karten einen Hinweis und alles andere funktioniert weiter.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const DEMO = false;
  const myId = () => DEMO ? 'me' : (pb.authStore.record || pb.authStore.model)?.id;
  const DAY = 86400000;

  // ======================================================================
  // Inhalte. qid = Position in der abgeflachten Liste – nur hinten anhängen, nie umsortieren!
  // Satz: [Kategorie, Art, Emoji, Titel, Fragen]   Frage: "Text"  oder  ["Text", "Option A", "Option B"]
  // ======================================================================
  const CATS = {
    kennen:  { name: 'Einander kennenlernen', emoji: '🎁', tint: '#2f86e0', dark: '#5aa8ff' },
    reisen:  { name: 'Reisen',                emoji: '✈️', tint: '#12a3b3', dark: '#3ed6e6' },
    essen:   { name: 'Essen & Trinken',       emoji: '🍔', tint: '#e08a1e', dark: '#ffa94a' },
    liebe:   { name: 'Beziehung',             emoji: '💞', tint: '#e8407a', dark: '#ff6b9d' },
    zukunft: { name: 'Zukunft & Träume',      emoji: '🔮', tint: '#8a52e8', dark: '#b58bff' },
    spass:   { name: 'Spaß & Hobbys',         emoji: '⚽', tint: '#2f9e6a', dark: '#4cc78a' },
    zuhause: { name: 'Familie & Zuhause',     emoji: '🏠', tint: '#3a6fe0', dark: '#7a9dff' },
    werte:   { name: 'Werte & Gefühle',       emoji: '⚖️', tint: '#c9453a', dark: '#ff7d6e' },
  };
  const TYPES = {
    G: { name: 'Gespräch',             emoji: '💬', tint: '#8a52e8', dark: '#b58bff' },
    W: { name: 'Wer würde eher?',      emoji: '🤔', tint: '#e08a1e', dark: '#ffa94a' },
    D: { name: 'Das oder das',         emoji: '🎯', tint: '#2f9e6a', dark: '#4cc78a' },
    L: { name: 'Was magst du lieber?', emoji: '💙', tint: '#2f86e0', dark: '#5aa8ff' },
    J: { name: 'Ja oder Nein',         emoji: '🙈', tint: '#e8407a', dark: '#ff6b9d' },
  };
  const SETS = [
    ['kennen', 'G', '🎁', 'Erste Eindrücke', ['Was war dein erster Eindruck von mir?', 'Was hat dich an unserem ersten Date am meisten überrascht?', 'Welches Lied erinnert dich an uns?', 'Woran denkst du, wenn du an unseren Anfang denkst?']],
    ['kennen', 'W', '😏', 'Kleine Macken', ['Wer vergisst öfter etwas?', 'Wer ist morgens schlechter gelaunt?', 'Wer braucht länger zum Fertigmachen?', 'Wer sagt öfter „Ich hab’s dir ja gesagt“?']],
    ['kennen', 'J', '🙈', 'Kleine Geständnisse', ['Hast du mich schon mal heimlich gestalkt?', 'Hast du schon mal so getan, als würde dir mein Essen schmecken?', 'Hast du schon mal gelogen, um eine Überraschung zu retten?', 'Hast du schon mal unsere Fotos stundenlang durchgeschaut?']],
    ['reisen', 'G', '✈️', 'Reiseträume', ['Welcher Ort auf der Welt soll unser nächstes Ziel sein?', 'Was ist deine schönste Reiseerinnerung mit mir?', 'Wo würden wir ein Jahr zusammen leben, wenn alles möglich wäre?', 'Was darf bei jeder Reise nie im Koffer fehlen?']],
    ['reisen', 'D', '🏝️', 'Urlaubstyp', [['Wie reisen wir am liebsten?', 'Strand & Meer', 'Berge & Natur'], ['Wie planen wir?', 'Alles genau planen', 'Einfach losfahren'], ['Wo schlafen wir?', 'Schickes Hotel', 'Kleine Hütte'], ['Wohin geht’s?', 'Große Stadt', 'Ruhige Insel']]],
    ['reisen', 'L', '🧳', 'Unterwegs', [['Was magst du lieber?', 'Zug fahren', 'Auto fahren'], ['Was magst du lieber?', 'Früh aufbrechen', 'Ausschlafen'], ['Was magst du lieber?', 'Sightseeing', 'Entspannen'], ['Was magst du lieber?', 'Fernreise', 'Wochenendtrip']]],
    ['essen', 'L', '🍕', 'Süß oder herzhaft', [['Was magst du lieber?', 'Pizza', 'Pasta'], ['Was magst du lieber?', 'Eis', 'Kuchen'], ['Was magst du lieber?', 'Kaffee', 'Tee'], ['Was magst du lieber?', 'Frühstück', 'Abendessen']]],
    ['essen', 'G', '🍳', 'Küche & Genuss', ['Was soll ich unbedingt mal für dich kochen?', 'Welches Restaurant wollen wir als Nächstes ausprobieren?', 'Welches Gericht erinnert dich an einen schönen Moment mit mir?', 'Was würdest du nie wieder essen?']],
    ['essen', 'W', '👨‍🍳', 'Wer kocht besser?', ['Wer kocht besser?', 'Wer verbrennt öfter das Essen?', 'Wer isst schneller?', 'Wer klaut öfter vom Teller des anderen?']],
    ['liebe', 'G', '💞', 'Liebe & Nähe', ['Wann hast du dich zuletzt richtig von mir geliebt gefühlt?', 'Welche kleine Geste bedeutet dir am meisten?', 'Was wünschst du dir mehr von mir?', 'Wofür bist du uns beiden dankbar?']],
    ['liebe', 'W', '🥰', 'Zuneigung zeigen', ['Wer sagt öfter „Ich liebe dich“?', 'Wer ist der größere Romantiker?', 'Wer kuschelt mehr?', 'Wer schreibt öfter zuerst?']],
    ['liebe', 'J', '💌', 'Romantik-Check', ['Würdest du mir einen Liebesbrief schreiben?', 'Würdest du für mich ein Lied singen?', 'Denkst du mindestens einmal am Tag an mich und lächelst?', 'Würdest du mit mir spontan wegfahren?']],
    ['zukunft', 'G', '🔮', 'Fünf Jahre weiter', ['Wo siehst du uns in fünf Jahren?', 'Welchen gemeinsamen Traum wollen wir uns erfüllen?', 'Welche Tradition wollen wir zusammen starten?', 'Was möchtest du unbedingt noch mit mir erleben?']],
    ['zukunft', 'D', '🏡', 'Unser Traumzuhause', [['Wo wohnen wir?', 'Stadt', 'Land'], ['Was für ein Zuhause?', 'Haus mit Garten', 'Wohnung mit Dachterrasse'], ['Wie leben wir?', 'Minimalistisch', 'Gemütlich vollgestellt'], ['Was kommt dazu?', 'Hund', 'Katze']]],
    ['zukunft', 'J', '🌟', 'Große Pläne', ['Möchtest du irgendwann mit mir zusammenziehen?', 'Möchtest du irgendwann Kinder?', 'Würdest du für uns in eine andere Stadt ziehen?', 'Glaubst du, dass wir alt zusammen werden?']],
    ['spass', 'D', '🎮', 'Freizeit', [['Abends am liebsten?', 'Serien schauen', 'Spiele spielen'], ['Am Wochenende?', 'Draußen unterwegs', 'Zuhause chillen'], ['Sport?', 'Zusammen trainieren', 'Jeder für sich'], ['Party?', 'Große Feier', 'Zu zweit zuhause']]],
    ['spass', 'W', '🤪', 'Wer ist verrückter?', ['Wer tanzt peinlicher?', 'Wer ist spontaner?', 'Wer lacht lauter?', 'Wer würde eher auf der Bühne landen?']],
    ['spass', 'G', '⚽', 'Hobbys', ['Welches Hobby sollen wir zusammen ausprobieren?', 'Welchen Film könntest du mit mir hundertmal schauen?', 'Bei was lachen wir beide am meisten?', 'Welche verrückte Sache wollen wir einmal zusammen machen?']],
    ['zuhause', 'G', '🏠', 'Familie', ['Welche Rolle spielt Familie in deinem Leben?', 'Welche Familientradition magst du am liebsten?', 'Was hat dich an deiner Kindheit am meisten geprägt?', 'Was soll bei uns zuhause nie fehlen?']],
    ['zuhause', 'L', '🛋️', 'Gemütlich zuhause', [['Was magst du lieber?', 'Sofa-Abend', 'Spieleabend'], ['Was magst du lieber?', 'Kerzenlicht', 'Lichterkette'], ['Was magst du lieber?', 'Duschen', 'Baden'], ['Was magst du lieber?', 'Frühaufsteher sein', 'Langschläfer sein']]],
    ['zuhause', 'W', '🧹', 'Haushalt', ['Wer räumt öfter auf?', 'Wer ist ordentlicher?', 'Wer vergisst öfter den Müll?', 'Wer putzt gründlicher?']],
    ['werte', 'G', '⚖️', 'Was uns wichtig ist', ['Was ist dir in einer Beziehung am wichtigsten?', 'Was gibt dir Kraft, wenn es dir schlecht geht?', 'Wie gehen wir am besten mit Streit um?', 'Was bedeutet Vertrauen für dich?']],
    ['werte', 'J', '🤝', 'Vertrauen', ['Kannst du mir alles erzählen?', 'Würdest du mir ein Geheimnis anvertrauen, das niemand kennt?', 'Fühlst du dich bei mir sicher?', 'Entschuldigst du dich zuerst, wenn wir gestritten haben?']],
    ['werte', 'L', '💭', 'Ruhe oder Action', [['Was magst du lieber?', 'Ruhe', 'Abenteuer'], ['Was magst du lieber?', 'Reden', 'Zuhören'], ['Was magst du lieber?', 'Planen', 'Spontan sein'], ['Was magst du lieber?', 'Überraschungen geben', 'Überraschungen bekommen']]],
  ];
  const QS = [];
  SETS.forEach((s, si) => s[4].forEach(q => QS.push({ qid: QS.length, si, type: s[1], text: Array.isArray(q) ? q[0] : q, opts: Array.isArray(q) ? [q[1], q[2]] : null })));
  const setQids = si => QS.filter(q => q.si === si).map(q => q.qid);
  const dark = () => /^(gluehwein|mondnacht|glut|rosenacht|aurora)$/.test(document.documentElement.dataset.theme) || document.documentElement.style.colorScheme === 'dark';
  const tint = o => dark() ? o.dark : o.tint;

  // ======================================================================
  // Zeit (Berlin) + Daten
  // ======================================================================
  const wall = ms => (window.UI && UI.berlinWall) ? UI.berlinWall(ms) : ms + 3600000;
  const dayKey = ms => new Date(wall(ms)).toISOString().slice(0, 10);
  const dayNum = ms => Math.floor(wall(ms) / DAY);
  const todayQid = () => dayNum(Date.now()) % QS.length;
  const partner = () => window.WIR_LOOK?.partner?.() || null;
  const partnerId = () => partner()?.id || (DEMO ? 'partner' : '');
  const me = () => pb.authStore.record || pb.authStore.model;
  const pname = () => partner()?.name || 'Schatz';
  const pad = n => String(n).padStart(2, '0');

  let answers = [], missing = false;
  const mine = () => answers.filter(a => a.user === myId());
  const theirs = () => answers.filter(a => a.user !== myId());
  const ans = (qid, byMe) => (byMe ? mine() : theirs()).find(a => a.qid === qid);

  function streak() {
    const days = new Set(mine().map(a => a.day));
    const key = x => new Date(x * DAY).toISOString().slice(0, 10);
    let n = 0, d = dayNum(Date.now());
    if (!days.has(key(d))) d--;
    while (days.has(key(d))) { n++; d--; }
    return n;
  }
  // todo = ich bin dran · wait = ich fertig, andere noch nicht · done = beide fertig
  function setState(si) {
    const ids = setQids(si);
    const i = ids.every(q => ans(q, true)), p = ids.every(q => ans(q, false));
    return { mineDone: i, theirDone: p, st: !i ? 'todo' : p ? 'done' : 'wait', n: ids.filter(q => ans(q, true)).length, total: ids.length };
  }
  const catProgress = k => {
    const ids = QS.filter(q => SETS[q.si][0] === k).map(q => q.qid);
    const done = ids.filter(i => ans(i, true)).length;
    return { done, total: ids.length, pct: Math.round(done / ids.length * 100), ids };
  };

  async function loadAnswers() {
    if (DEMO) return;
    try { answers = await pb.collection('daily_answers').getFullList({ sort: 'created' }); missing = false; }
    catch (err) { missing = err?.status === 404 || err?.status === 400; if (!missing) console.error(err); }
    renderAll();
  }

  // ======================================================================
  // Spiele-Tab: Filter · Arten · Tägliche Aktivität · Themen · (vorhandene Spiele)
  // ======================================================================
  const games = $('s-games');
  const avatar = (user, done) => {
    const a = el('span', 'avatar sm q-av' + (done ? ' done' : ''));
    try { window.WIR_LOOK?.paintAvatar?.(a, user, ''); } catch (_) {}
    return a;
  };
  const chev = () => el('i', 'ft-chev', '›');

  const head = (title, extra) => { const h = el('div', 'ft-head'); h.append(el('h3', '', title)); if (extra) h.append(extra); return h; };
  const secChips = el('div', 'chip-row');
  [['todo', '🕒', 'Du bist dran'], ['wait', '✅', 'Beantwortet'], ['done', '💞', 'Abgeschlossen']].forEach(([k, ic, t]) => {
    const b = el('button', 'fchip'); b.type = 'button';
    b.append(el('span', 'fchip-ic', ic), document.createTextNode(t));
    b.addEventListener('click', () => openList({ title: t, emoji: ic, status: k }));
    secChips.append(b);
  });

  const secTypes = el('section', 'ft-sec'); secTypes.append(head('Kategorien'));
  const typeRow = el('div', 'type-row'); secTypes.append(typeRow);

  const secDaily = el('section', 'ft-sec');
  const streakChip = el('span', 'streak-chip'); streakChip.append(el('b', '', '0'), document.createTextNode(' 🔥'));
  const nextIn = el('small', 'next-in');
  const dailySub = el('div', 'ft-sub'); dailySub.append(el('span', 'sub-ico', '⏱'), nextIn);
  const dailyCard = el('button', 'ft-act q-card'); dailyCard.type = 'button';
  secDaily.append(head('Tägliche Aktivität', streakChip), dailySub, dailyCard);

  if (games) games.prepend(secChips, secTypes, secDaily);

  function renderTypes() {
    typeRow.replaceChildren();
    for (const [k, t] of Object.entries(TYPES)) {
      const b = el('button', 'type-card'); b.type = 'button';
      b.style.setProperty('--tint', tint(t));
      b.append(el('span', 'type-em', t.emoji), el('b', '', t.name));
      b.addEventListener('click', () => openList({ title: t.name, emoji: t.emoji, type: k }));
      typeRow.append(b);
    }
  }
  function renderDaily() {
    const qid = todayQid(), q = QS[qid], c = CATS[SETS[q.si][0]];
    const iDone = !!ans(qid, true), pDone = !!ans(qid, false);
    dailyCard.style.setProperty('--tint', tint(c));
    dailyCard.replaceChildren();
    const top = el('div', 'q-top'), txt = el('div');
    txt.append(el('div', 'ft-label', TYPES[q.type].name), el('div', 'ft-title', q.text));
    top.append(txt, el('span', 'ft-emoji', c.emoji));
    const foot = el('div', 'ft-foot'), avs = el('div', 'q-avs');
    avs.append(avatar(partner(), pDone), avatar(me(), iDone));
    const cta = el('span', 'ft-cta', missing ? 'BALD DA' : iDone ? (pDone ? 'ANSEHEN' : 'GESENDET ✓') : 'ANTWORTEN');
    if (!missing && !iDone) cta.append(chev());
    foot.append(avs, cta);
    dailyCard.append(top, foot);
    streakChip.firstChild.textContent = String(streak());
  }
  function tickCountdown() {
    const s = Math.floor((DAY - (wall(Date.now()) % DAY)) / 1000);
    nextIn.textContent = `NÄCHSTE IN ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`;
  }

  // ======================================================================
  // Listen-Ansicht (Unterthemen einer Kategorie / Art / Status)
  // ======================================================================
  const over = el('div', 'q-over'); over.hidden = true;
  const overHead = el('div', 'sub-head q-over-head');
  const overBack = el('button', 'back-btn', '←'); overBack.type = 'button'; overBack.setAttribute('aria-label', 'Zurück');
  const overTitle = el('h2'); overHead.append(overBack, overTitle);
  const overBody = el('div', 'q-over-body');
  over.append(overHead, overBody); document.body.append(over);
  let curList = null;
  overBack.addEventListener('click', () => { over.hidden = true; curList = null; });

  function openList(f) {
    curList = f; overTitle.textContent = `${f.emoji || ''} ${f.title}`.trim();
    over.hidden = false; overBody.scrollTop = 0; renderList();
  }
  function renderList() {
    if (!curList) return;
    const f = curList;
    overBody.replaceChildren();
    const idx = SETS.map((_, i) => i).filter(i => (!f.cat || SETS[i][0] === f.cat) && (!f.type || SETS[i][1] === f.type) && (!f.status || setState(i).st === f.status));
    if (!idx.length) { overBody.append(el('p', 'q-empty', f.status === 'todo' ? 'Alles beantwortet – stark! 💗' : 'Hier ist noch nichts 💭')); return; }
    for (const i of idx) overBody.append(setCard(i));
  }
  function setCard(si) {
    const s = SETS[si], st = setState(si), c = CATS[s[0]];
    const card = el('button', 'ft-act q-card'); card.type = 'button';
    card.style.setProperty('--tint', tint(c));
    const top = el('div', 'q-top'), txt = el('div');
    txt.append(el('div', 'ft-label', TYPES[s[1]].name), el('div', 'ft-title', s[3]));
    top.append(txt, el('span', 'ft-emoji', s[2]));
    const foot = el('div', 'ft-foot'), avs = el('div', 'q-avs');
    avs.append(avatar(partner(), st.theirDone), avatar(me(), st.mineDone));
    const label = st.st === 'todo' ? (st.n ? `${st.n}/${st.total}` : 'ANTWORTEN') : st.st === 'wait' ? 'GESENDET ✓' : 'ANSEHEN';
    const cta = el('span', 'ft-cta', label); if (st.st === 'todo') cta.append(chev());
    foot.append(avs, cta);
    card.append(top, foot);
    card.addEventListener('click', () => openRun(setQids(si), s[3], s[2], tint(c)));
    return card;
  }

  // ======================================================================
  // Antwort-Sheet: Frage für Frage, am Ende Vergleich
  // ======================================================================
  const sheet = el('div', 'sheet-wrap'); sheet.id = 'qSheet'; sheet.hidden = true;
  sheet.innerHTML = '<div class="sheet-backdrop" data-close></div><div class="sheet q-sheet"><div class="sheet-grip"></div><button class="sheet-x" data-close type="button" aria-label="Schließen">✕</button><div class="q-body"></div></div>';
  document.body.append(sheet);
  const body = sheet.querySelector('.q-body');
  let run = null;

  const who = (a, byMe) => {
    if (QS[a.qid].type === 'W') return a.answer === myId() ? (byMe ? 'Ich' : 'Du') : (byMe ? pname() : 'Ich');
    return a.answer;
  };
  function openRun(ids, title, emoji, tintC) { run = { ids, title, emoji }; body.style.setProperty('--tint', tintC || tint(CATS[SETS[QS[ids[0]].si][0]])); renderRun(); window.UI?.sheet('qSheet'); }

  async function submit(qid, value, btnEl, st) {
    try {
      const rec = await pb.collection('daily_answers').create({ qid, user: myId(), answer: value, day: dayKey(Date.now()) });
      answers.push(rec); renderAll(); renderRun();
    } catch (err) {
      if (st) st.textContent = 'Senden fehlgeschlagen: ' + (window.UI?.errText?.(err) || err.message);
      if (btnEl) btnEl.disabled = false;
    }
  }
  function renderRun() {
    if (!run) return;
    const ids = run.ids, next = ids.find(q => !ans(q, true));
    body.replaceChildren();
    if (run.title) body.append(el('div', 'ft-label', `${run.emoji || ''} ${run.title}`.trim()));
    if (missing) { body.append(el('p', 'q-note', 'Die Fragen werden gerade eingerichtet – bitte in ein paar Minuten noch mal schauen 💗')); return; }
    if (next === undefined) {
      body.append(el('h2', 'q-title', ids.length > 1 ? 'Eure Antworten' : QS[ids[0]].text));
      for (const qid of ids) {
        const q = QS[qid], a = ans(qid, true), b = ans(qid, false);
        const blk = el('div', 'q-ans');
        if (ids.length > 1) blk.append(el('p', 'q-qtext', q.text));
        const l1 = el('div', 'q-line'); l1.append(el('small', '', 'Du'), el('span', '', who(a, true)));
        const l2 = el('div', 'q-line'); l2.append(el('small', '', pname()), el('span', b ? '' : 'q-wait', b ? who(b, false) : 'Noch offen … 💭'));
        blk.append(l1, l2);
        if (b && q.type !== 'G' && a.answer === b.answer) blk.append(el('em', 'q-match', 'Gleich gedacht 💞'));
        body.append(blk);
      }
      return;
    }
    const q = QS[next], pos = ids.indexOf(next);
    if (ids.length > 1) body.append(el('div', 'q-step', `Frage ${pos + 1} von ${ids.length}`));
    body.append(el('h2', 'q-title', q.text));
    const st = el('div', 'mem-status');
    if (q.type === 'G') {
      const ta = el('textarea', 'mem-input q-input'); ta.maxLength = 600; ta.rows = 4; ta.placeholder = 'Deine Antwort …';
      const btn = el('button', 'mem-btn', 'Antworten 💗'); btn.type = 'button';
      btn.addEventListener('click', () => {
        const t = ta.value.trim();
        if (!t) { st.textContent = 'Schreib kurz etwas 💭'; return; }
        btn.disabled = true; submit(next, t, btn, st);
      });
      body.append(el('p', 'q-note', `Was ${pname()} geschrieben hat, siehst du, sobald du geantwortet hast.`), ta, btn, st);
    } else {
      const opts = q.type === 'W' ? [['Ich', myId()], [pname(), partnerId()]] : q.type === 'J' ? [['Ja', 'Ja'], ['Nein', 'Nein']] : [[q.opts[0], q.opts[0]], [q.opts[1], q.opts[1]]];
      const row = el('div', 'q-opts');
      for (const [label, val] of opts) {
        const b = el('button', 'q-opt', label); b.type = 'button';
        b.addEventListener('click', () => { row.querySelectorAll('button').forEach(x => x.disabled = true); submit(next, val, b, st); });
        row.append(b);
      }
      body.append(row, st);
    }
  }
  dailyCard.addEventListener('click', () => openRun([todayQid()], '', ''));

  function renderAll() { renderDaily(); renderTypes(); renderList(); }

  // ======================================================================
  // Start
  // ======================================================================
  renderAll();
  tickCountdown(); setInterval(() => { if (!document.hidden) tickCountdown(); }, 1000);
  document.addEventListener('wir:users', renderAll);
  document.addEventListener('wir:started', () => {
    loadAnswers().catch(console.error);
    pb.collection('daily_answers').subscribe('*', () => loadAnswers().catch(console.error)).catch(() => {});
  });
  document.addEventListener('wir:show', e => { over.hidden = true; curList = null;  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pb.authStore.isValid) loadAnswers().catch(() => {}); });

})();
// Überschrift „Schnellzugriff“ über den Kacheln der Startseite (Design-System)
(() => {
  const t = document.querySelector('#s-home .st-right > .st-tiles');
  if (t && !document.getElementById('ftQuickH')) { const h = document.createElement('h3'); h.className = 'ft-h'; h.id = 'ftQuickH'; h.textContent = 'Schnellzugriff'; t.before(h); }
})();

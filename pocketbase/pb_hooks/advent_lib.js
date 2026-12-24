// Adventskalender-Logik (wird von wir_advent.pb.js per require() geladen).
// Freischaltung NUR hier mit Serverzeit (Europe/Berlin): Türchen N ist ab N.12.2026 um 00:00 offen. Die Client-Uhr zählt nicht.
// Ida bekommt Foto/Text nur, wenn das Türchen freigeschaltet UND von ihr geöffnet ist. Daniel sieht alles (nur lesend).
const wl = require(`${__hooks}/wir_lib.js`);
const YEAR = 2026;

function unlockedUpTo() {
  const b = wl.berlin(Date.now());
  if (b.y > YEAR) return 24;
  if (b.y < YEAR || b.m < 11) return 0;
  if (b.d === 24 && b.h < 16) return 23; // Türchen 24 ist das Weihnachtsgeschenk: erst ab 16 Uhr
  return Math.min(24, b.d);
}

// Geschenk-Ansicht: Ida ab 24.12. 16:00, Daniel sofort (Vorschau)
function xmasReady(daniel) {
  const b = wl.berlin(Date.now());
  if (b.y !== YEAR || b.m !== 11) return false;
  return daniel || unlockedUpTo() === 24;
}

// Daniel: genau ein Treffer für Name/E-Mail -> diese ID; sonst E-Mail beginnt mit „daniel“ (wie bei Lernen)
function danielRecord(app) {
  try {
    const hits = app.findRecordsByFilter('users', "name ~ 'daniel' || email ~ 'daniel%'", 'created', 5, 0);
    if (hits.length === 1) return hits[0];
  } catch (_) { /* weiter */ }
  return null;
}
function isDaniel(app, auth) {
  const d = danielRecord(app);
  if (d) return d.id === auth.id;
  return String(auth.getString('email')).toLowerCase().indexOf('daniel') === 0;
}

// Türchen ohne Foto nachträglich zuweisen (z. B. wenn bei der Migration noch keine Fotos da waren / Foto gelöscht)
function ensureAssigned(app) {
  let doors = [];
  try { doors = app.findRecordsByFilter('advent_doors', "memory = ''", 'day', 100, 0); } catch (_) {}
  if (!doors.length) return;
  let ids = [];
  try { ids = app.findRecordsByFilter('photos', "image != ''", '', 5000, 0).map(p => p.id); } catch (_) {}
  if (!ids.length) return;
  const used = {};
  app.findRecordsByFilter('advent_doors', "memory != ''", '', 100, 0).forEach(r => { const m = r.getString('memory'); used[m] = (used[m] || 0) + 1; });
  for (const door of doors) {
    const min = Math.min.apply(null, ids.map(i => used[i] || 0));
    const cand = ids.filter(i => (used[i] || 0) === min);
    const pid = cand[Math.floor(Math.random() * cand.length)];
    used[pid] = (used[pid] || 0) + 1;
    door.set('memory', pid);
    app.save(door);
  }
}

function photoOf(app, door) {
  const mid = door.getString('memory');
  if (!mid) return null;
  try {
    const p = app.findRecordById('photos', mid);
    const f = p.getStringSlice('image')[0];
    if (!f) return null;
    return { id: p.id, collectionId: p.collection().id, collectionName: 'photos', name: f };
  } catch (_) { return null; }
}

function view(app, auth) {
  ensureAssigned(app);
  const daniel = isDaniel(app, auth);
  const up = unlockedUpTo();
  const doors = app.findRecordsByFilter('advent_doors', "id != ''", 'day', 100, 0);
  const out = doors.map(d => {
    const day = d.getInt('day');
    const unlocked = day <= up;
    const opened = d.getString('opened_at');
    const o = { day, unlocked, opened_at: opened };
    if (daniel) {
      o.preview = !unlocked;
      o.photo = photoOf(app, d);
      o.text = d.getString('text');
    } else if (unlocked && opened) {
      o.photo = photoOf(app, d);
      o.text = d.getString('text');
    }
    return o;
  });
  return { daniel, up, xmas: xmasReady(daniel), doors: out };
}

// Ida öffnet Türchen: einmalig opened_at setzen, genau ein Push an Daniel
function open(app, auth, day) {
  day = parseInt(day, 10);
  if (!(day >= 1 && day <= 24)) throw new BadRequestError('Ungültiges Türchen.');
  if (isDaniel(app, auth)) throw new ForbiddenError('Nur Ida öffnet Türchen.');
  if (day > unlockedUpTo()) throw new ForbiddenError('Dieses Türchen ist noch gesperrt.');
  ensureAssigned(app);
  let first = false;
  app.runInTransaction((tx) => {
    const d = tx.findFirstRecordByFilter('advent_doors', 'day = {:d}', { d: day });
    if (!d.getString('opened_at')) {
      d.set('opened_at', new DateTime().string());
      tx.save(d);
      first = true;
    }
  });
  const door = app.findFirstRecordByFilter('advent_doors', 'day = {:d}', { d: day });
  if (first) {
    try {
      const dan = danielRecord(app);
      if (dan) wl.enqueue(app, { user: dan.id, kind: 'advent', title: `🎁 Ida hat Türchen ${day} geöffnet`, body: '', url: '/', key: `advent-open-${day}` });
    } catch (err) { app.logger().error('advent push', 'error', String(err)); }
  }
  return { day, unlocked: true, opened_at: door.getString('opened_at'), photo: photoOf(app, door), text: door.getString('text') };
}

// Daniel schreibt/ändert den Text eines Türchens (live aus der App); alle anderen: gesperrt
function setText(app, auth, day, text) {
  day = parseInt(day, 10);
  if (!(day >= 1 && day <= 24)) throw new BadRequestError('Ungültiges Türchen.');
  if (!isDaniel(app, auth)) throw new ForbiddenError('Nur Daniel darf Texte ändern.');
  text = String(text == null ? '' : text);
  if (text.length > 5000) throw new BadRequestError('Text zu lang.');
  const d = app.findFirstRecordByFilter('advent_doors', 'day = {:d}', { d: day });
  d.set('text', text);
  app.save(d);
  return { day, text };
}

module.exports = { view, open, setText, unlockedUpTo, danielRecord };

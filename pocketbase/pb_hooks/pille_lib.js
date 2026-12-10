// Pillen-Erinnerung für Ida (wird von wir_pille.pb.js per require() geladen). Zeiten: Europe/Berlin, Serverzeit.
const wl = require(`${__hooks}/wir_lib.js`);
const al = require(`${__hooks}/advent_lib.js`);
const START_H = 20;

function ida(app) {
  const d = al.danielRecord(app);
  const all = app.findRecordsByFilter('users', "id != ''", 'created', 10, 0);
  const rest = all.filter(u => !d || u.id !== d.id);
  return rest.length === 1 ? rest[0] : null;
}
function isIda(app, auth) { const i = ida(app); return !!i && i.id === auth.id; }
function today() { return wl.berlin(Date.now()).key; }
function takenDays(app) {
  try { return app.findRecordsByFilter('pille_log', "id != ''", '-day', 800, 0).map(r => r.getString('day')); } catch (_) { return []; }
}
function view(app, auth) {
  return { ida: isIda(app, auth), today: today(), hour: wl.berlin(Date.now()).h, start: START_H, days: takenDays(app) };
}
// Nur Ida, nur heute
function confirm(app, auth) {
  if (!isIda(app, auth)) throw new ForbiddenError('Nur Ida bestätigt.');
  const day = today();
  try { app.findFirstRecordByFilter('pille_log', 'day = {:d}', { d: day }); return view(app, auth); } catch (_) {}
  const r = new Record(app.findCollectionByNameOrId('pille_log'));
  r.set('day', day); r.set('user', auth.id);
  app.save(r);
  return view(app, auth);
}
// Jede Minute: ab 20 Uhr einmal pro Stunde Push, bis bestätigt. Einmalig nachträglich für den 10.12.2026.
function tick(app) {
  const i = ida(app); if (!i) return;
  const b = wl.berlin(Date.now());
  let done = false;
  try { app.findFirstRecordByFilter('pille_log', 'day = {:d}', { d: b.key }); done = true; } catch (_) {}
  if (done) return;
  const msg = { user: i.id, kind: 'pille', title: '💊 Pille?', body: 'Hast du deine Pille genommen? Tippe zum Bestätigen.', url: '/' };
  if (b.key === '2026-12-10') wl.enqueue(app, Object.assign({ key: 'pille-nachtrag-2026-12-10' }, msg));
  if (b.h >= START_H) wl.enqueue(app, Object.assign({ key: `pille:${b.key}:${b.h}` }, msg));
}
module.exports = { view, confirm, tick };

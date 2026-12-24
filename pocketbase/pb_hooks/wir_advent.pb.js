/// <reference path="../pb_data/types.d.ts" />
// Adventskalender (03.12.2026). Logik + Freischaltung (Serverzeit) in advent_lib.js.
// GET  /api/advent       -> Stand aller Türchen (Ida: nur freigeschaltete UND geöffnete mit Foto/Text; Daniel: alles inkl. Vorschau)
// POST /api/advent/open  -> { day } nur Ida, nur freigeschaltet; setzt einmalig opened_at, ein Push an Daniel pro Türchen
routerAdd('GET', '/api/advent', (e) => {
  return e.json(200, require(`${__hooks}/advent_lib.js`).view(e.app, e.auth));
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/advent/open', (e) => {
  const b = e.requestInfo().body || {};
  return e.json(200, require(`${__hooks}/advent_lib.js`).open(e.app, e.auth, b.day));
}, $apis.requireAuth('users'));

// POST /api/advent/text -> { day, text } nur Daniel (Text live in der App ändern)
routerAdd('POST', '/api/advent/text', (e) => {
  const b = e.requestInfo().body || {};
  return e.json(200, require(`${__hooks}/advent_lib.js`).setText(e.app, e.auth, b.day, b.text));
}, $apis.requireAuth('users'));

// Weihnachten 24.12.2026: Push an Ida ab 16:00 (einmalig), Daniel bekommt dieselbe Nachricht sofort als Probe
cronAdd('wir_xmas', '* * * * *', () => {
  const wl = require(`${__hooks}/wir_lib.js`);
  const b = wl.berlin(Date.now());
  if (b.y !== 2026 || b.m !== 11 || b.d !== 24) return;
  const dan = require(`${__hooks}/advent_lib.js`).danielRecord($app);
  if (!dan) return;
  const msg = { kind: 'advent', title: '🎄 Frohe Weihnachten', body: 'In der App wartet ein Geschenk auf dich 🎁', url: '/' };
  wl.enqueue($app, Object.assign({ user: dan.id, key: 'xmas-2026-probe' }, msg));
  if (b.h >= 16) wl.enqueue($app, Object.assign({ user: wl.partnerOf($app, dan.id).id, key: 'xmas-2026' }, msg));
});

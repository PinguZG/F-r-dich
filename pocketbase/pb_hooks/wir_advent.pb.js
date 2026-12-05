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

/// <reference path="../pb_data/types.d.ts" />
// Pillen-Erinnerung (10.12.2026). Logik in pille_lib.js.
// GET  /api/pille     -> { ida, today, hour, days[] }  (beide dürfen den Kalender sehen)
// POST /api/pille/ja  -> nur Ida, bestätigt „heute genommen“
routerAdd('GET', '/api/pille', (e) => e.json(200, require(`${__hooks}/pille_lib.js`).view(e.app, e.auth)), $apis.requireAuth('users'));
routerAdd('POST', '/api/pille/ja', (e) => e.json(200, require(`${__hooks}/pille_lib.js`).confirm(e.app, e.auth)), $apis.requireAuth('users'));
cronAdd('wir_pille', '* * * * *', () => {
  try { require(`${__hooks}/pille_lib.js`).tick($app); }
  catch (err) { $app.logger().error('pille tick', 'error', String(err)); }
});

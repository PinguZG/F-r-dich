/// <reference path="../pb_data/types.d.ts" />
// Genshin Hub: UID-Import (Enka), Bild-Zwischenspeicher, Teams + Checkliste. Logik in gi_lib.js.
// Die Collections gi_profile / gi_team / gi_task sind für Clients schreibgeschützt – geändert wird nur hier.

routerAdd('POST', '/api/wir/gi/sync', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).sync(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

routerAdd('GET', '/api/wir/gi/img/{name}', (e) => {
  const bytes = require(`${__hooks}/gi_lib.js`).image(e.app, e.request.pathValue('name'), e.auth.id);
  if (!bytes) return e.json(404, { message: 'Bild nicht verfügbar.' });
  e.response.header().set('X-Content-Type-Options', 'nosniff');
  e.response.header().set('Cache-Control', 'private, max-age=2592000, immutable');
  return e.blob(200, 'image/png', bytes);
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/wir/gi/team', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).saveTeam(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/wir/gi/team/delete', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).deleteTeam(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/wir/gi/task', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).addCustomTask(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/wir/gi/task/set', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).setTask(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

routerAdd('POST', '/api/wir/gi/task/delete', (e) => {
  return e.json(200, require(`${__hooks}/gi_lib.js`).deleteTask(e.app, e.auth.id, e.requestInfo().body || {}));
}, $apis.requireAuth('users'));

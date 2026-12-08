/// <reference path="../pb_data/types.d.ts" />
// Telefon-Status: jede Person stellt ein, ob sie telefonieren kann. Bleibt bis zum Umstellen. Bei jeder ÄNDERUNG bekommt die andere Person einen Push.
// Geschrieben wird nur hier (Collection call_status ist für Clients schreibgeschützt); die Person kommt immer aus dem Login, nie aus dem Request.
routerAdd('POST', '/api/wir/call', (e) => {
  const body = e.requestInfo().body || {};
  if (body.can !== true && body.can !== false) throw new BadRequestError('Ungültiger Status.');
  const wir = require(`${__hooks}/wir_lib.js`), uid = e.auth.id, can = body.can === true, now = Date.now();
  const st = e.app.store(), last = st.get('call_t_' + uid);
  if (last && now - last < 3000) throw new BadRequestError('Bitte kurz warten.');
  st.set('call_t_' + uid, now);
  let rec = null;
  try { rec = e.app.findFirstRecordByFilter('call_status', 'user = {:u}', { u: uid }); } catch (_) {}
  const changed = !rec || rec.getBool('can') !== can;
  if (!rec) { rec = new Record(e.app.findCollectionByNameOrId('call_status')); rec.set('user', uid); }
  if (changed) { rec.set('can', can); rec.set('since', now); e.app.save(rec); }
  if (changed) {
    try {
      const name = e.auth.getString('name') || 'Dein Schatz';
      wir.enqueue(e.app, { user: wir.partnerOf(e.app, uid).id, kind: 'online', url: '/', key: `call:${uid}:${now}`,
        title: can ? `📞 ${name} kann telefonieren` : `📵 ${name} kann gerade nicht telefonieren` });
    } catch (err) { console.log('[call] Push nicht angelegt: ' + err); }
  }
  return e.json(200, { can, since: rec.getInt('since'), changed });
}, $apis.requireAuth('users'));

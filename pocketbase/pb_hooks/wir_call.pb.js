/// <reference path="../pb_data/types.d.ts" />
// Home-Knöpfe „kann telefonieren“ (📞) und „kann schreiben“ (💬). Geschrieben wird nur hier (call_status ist für Clients schreibgeschützt);
// die Person kommt immer aus dem Login. Body: { kind: 'call' | 'chat', mode: 'ping' | 'on' | 'off' }
//   ping = kurzer Tipp: nur Push „kann kurz …“, Status bleibt unverändert
//   on   = gedrückt halten: Status bleibt AN bis zum Ausschalten, Push „kann ab jetzt …“ (nur bei Änderung)
//   off  = Knopf wieder hoch: Status AUS (kein Push)
// Alt (wir-v174): { can: true|false } = Telefon an/aus.
routerAdd('POST', '/api/wir/call', (e) => {
  const body = e.requestInfo().body || {};
  let kind = body.kind, mode = body.mode;
  if (kind === undefined && (body.can === true || body.can === false)) { kind = 'call'; mode = body.can ? 'on' : 'off'; }
  if ((kind !== 'call' && kind !== 'chat') || (mode !== 'ping' && mode !== 'on' && mode !== 'off')) throw new BadRequestError('Ungültige Eingabe.');
  const wir = require(`${__hooks}/wir_lib.js`), uid = e.auth.id, now = Date.now();
  const field = kind === 'call' ? 'can' : 'chat', st = e.app.store();
  const lk = 'call_t_' + uid + kind + mode, last = st.get(lk);
  if (last && now - last < (mode === 'ping' ? 8000 : 1500)) throw new BadRequestError('Bitte kurz warten.');
  st.set(lk, now);
  const name = e.auth.getString('name') || 'Dein Schatz';
  const push = (title) => {
    try { wir.enqueue(e.app, { user: wir.partnerOf(e.app, uid).id, kind: 'online', url: '/', key: `call:${uid}:${kind}:${mode}:${now}`, title }); }
    catch (err) { console.log('[call] Push nicht angelegt: ' + err); }
  };
  let rec = null;
  try { rec = e.app.findFirstRecordByFilter('call_status', 'user = {:u}', { u: uid }); } catch (_) {}
  if (mode === 'ping') {
    push(kind === 'call' ? `📞 ${name} kann kurz telefonieren` : `💬 ${name} kann kurz schreiben`);
    return e.json(200, { kind, mode, can: !!(rec && rec.getBool('can')), chat: !!(rec && rec.getBool('chat')) });
  }
  const on = mode === 'on';
  const changed = !rec || rec.getBool(field) !== on;
  if (!rec) { rec = new Record(e.app.findCollectionByNameOrId('call_status')); rec.set('user', uid); }
  if (changed) { rec.set(field, on); rec.set('since', now); e.app.save(rec); }
  if (changed && on) push(kind === 'call' ? `📞 ${name} kann ab jetzt telefonieren` : `💬 ${name} kann ab jetzt schreiben`);
  return e.json(200, { kind, mode, changed, can: rec.getBool('can'), chat: rec.getBool('chat') });
}, $apis.requireAuth('users'));

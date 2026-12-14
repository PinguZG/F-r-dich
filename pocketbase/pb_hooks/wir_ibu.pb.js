/// <reference path="../pb_data/types.d.ts" />
// Ibu senden (11.12.2026): Absender = angemeldete Person, Empfänger = die andere Person (serverseitig erzwungen),
// höchstens 1 Ibu pro 10 Minuten und Absender, danach Push über push_queue (Dienst wir-push, kind 'ibu').
// Empfänger setzt shown_at/kissed_at; beides gilt nur einmal und nie in der Zukunft.

onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const wir = require(`${__hooks}/wir_lib.js`);
    if (!e.auth) throw new ForbiddenError('Bitte anmelden.');
    const uid = e.auth.id;
    e.record.set('from', uid);
    e.record.set('to', wir.partnerOf(e.app, uid).id);
    e.record.set('shown_at', '');
    e.record.set('kissed_at', '');
    let recent = [];
    try { recent = e.app.findRecordsByFilter('ibus', 'from = {:u} && created > {:t}', '', 1, 0, { u: uid, t: wir.toPb(Date.now() - 10 * 60000) }); } catch (_) {}
    if (recent.length) throw new ApiError(429, 'Nicht so schnell – eine Ibu pro 10 Minuten.');
  }
  e.next();
}, 'ibus');

onRecordAfterCreateSuccess((e) => {
  try {
    const wir = require(`${__hooks}/wir_lib.js`);
    const name = e.app.findRecordById('users', e.record.getString('from')).getString('name') || 'Dein Schatz';
    wir.enqueue(e.app, { user: e.record.getString('to'), kind: 'ibu', title: `💊 ${name} hat dir eine Ibu geschickt`, body: 'App öffnen und die Tablette abholen', url: '/', key: 'ibu-' + e.record.id });
  } catch (err) {
    e.app.logger().error('ibu push', 'error', String(err));
  }
  e.next();
}, 'ibus');

onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const o = e.record.original(), now = Date.now();
    for (const f of ['shown_at', 'kissed_at']) {
      if (o.getString(f)) { e.record.set(f, o.getString(f)); continue; }   // nur einmal
      if (e.record.getString(f)) e.record.set(f, new Date(now).toISOString().replace('T', ' '));   // Zeit bestimmt der Server
    }
    e.record.set('from', o.getString('from'));
    e.record.set('to', o.getString('to'));
  }
  e.next();
}, 'ibus');

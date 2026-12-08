#!/usr/bin/env node
// Prüft app/genshin/meta.json (Tierliste, Builds, Meta-Teams) auf kaputte Verweise. Aufruf: node dev/gi-meta-check.js
// Läuft ohne Netz. Nach jeder Änderung an meta.json ausführen, dann wir-vNN in app/sw.js hochzählen.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'app');
const m = JSON.parse(fs.readFileSync(path.join(root, 'genshin', 'meta.json'), 'utf8'));
const raw = fs.readFileSync(path.join(root, 'genshin-data.js'), 'utf8').split('const raw = [')[1].split('\n  ];')[0];
const gd = new Set([...raw.matchAll(/\['([a-z0-9-]+)',/g)].map(x => x[1]));
const chars = { ...m.chars, ...(m.newchars || {}) }, errs = [];
const W = new Set(m.weapons.map(w => w.id)), S = new Set(m.sets.map(s => s.id)), T = new Set(m.teams.map(t => t.id));
const IMG = /^UI_[A-Za-z0-9_]{3,80}$/;
if (!m.patch || !m.date) errs.push('patch/date fehlt');
gd.forEach(id => { if (!chars[id] && !['mannekina'].includes(id)) errs.push('Figur ohne Eintrag: ' + id); });
Object.entries(chars).forEach(([id, c]) => {
  if (!/^[a-z0-9-]{2,30}$/.test(id)) errs.push('ungültige ID ' + id);
  const b = c.build || {};
  (b.weapon || []).forEach(x => { if (!W.has(x)) errs.push(id + ': Waffe fehlt ' + x); });
  (b.sets || []).forEach(o => (o.s || []).forEach(x => { if (!S.has(x)) errs.push(id + ': Set fehlt ' + x + ' (Platzhalter ohne Bild ist ok)'); }));
  (b.teams || []).forEach(x => { if (!T.has(x)) errs.push(id + ': Team fehlt ' + x); });
});
m.teams.forEach(t => { if (!t.members || t.members.length !== 4) errs.push('Team ' + t.id + ': nicht 4 Figuren'); (t.members || []).forEach(x => { if (!chars[x]) errs.push('Team ' + t.id + ': Figur fehlt ' + x); }); });
[...m.weapons, ...m.sets].forEach(x => { if (x.i && !IMG.test(x.i)) errs.push('Bildname ungültig: ' + x.i); });
console.log(`Patch ${m.patch}, ${m.date}: ${Object.keys(chars).length} Figuren, ${m.teams.length} Teams, ${m.weapons.length} Waffen, ${m.sets.length} Sets`);
console.log(errs.length ? errs.join('\n') : 'Alles in Ordnung.');
process.exit(errs.some(e => !/Platzhalter/.test(e)) ? 1 : 0);

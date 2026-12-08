// Genshin Hub: Hilfen für Enka-Abruf, Verkleinern der Antwort, Teams und Checkliste.
// Alle Eingaben werden hier geprüft – dem Client wird nie vertraut.
const UID_RE = /^[0-9]{9,10}$/;
const SLUG_RE = /^[a-z0-9-]{2,30}$/;
const IMG_RE = /^UI_[A-Za-z0-9_]{3,80}$/;
const MAX_TEAMS = 20, MAX_TASKS = 60, MAX_IMPORT = 40;
const MIN_GAP_MS = 60000;                       // nie öfter als 1× pro Minute zu Enka (je Person)
const PROPS = { 2000: 'hp', 2001: 'atk', 2002: 'def', 20: 'cr', 22: 'cd', 23: 'er', 28: 'em' };   // fightPropMap

const err = (msg, code) => { const e = new BadRequestError(msg); if (code) e.status = code; return e; };
const int = (v, a, b) => { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(a, Math.min(b, n)) : a; };
const str = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// ---------- Enka ----------
function shrink(raw) {
  const pi = (raw && raw.playerInfo) || {};
  const out = {
    nickname: str(pi.nickname, 40), ar: int(pi.level, 0, 80), wl: int(pi.worldLevel, 0, 9),
    info: { sig: str(pi.signature, 80), ach: int(pi.finishAchievementNum, 0, 9999), abyss: int(pi.towerFloorIndex, 0, 12) * 10 + int(pi.towerLevelIndex, 0, 3), pic: int(pi.profilePicture && (pi.profilePicture.id || pi.profilePicture.avatarId), 0, 99999999) },
    showcase: [], ttl: int(raw && raw.ttl, 0, 3600),
  };
  (Array.isArray(raw && raw.avatarInfoList) ? raw.avatarInfoList : []).slice(0, 8).forEach((a) => {
    const pm = a.propMap || {}, fp = a.fightPropMap || {}, sk = a.skillLevelMap || {};
    const c = { a: int(a.avatarId, 0, 99999999), lv: int(pm['4001'] && pm['4001'].val, 1, 100), c: Array.isArray(a.talentIdList) ? Math.min(6, a.talentIdList.length) : 0,
      t: Object.keys(sk).sort().slice(0, 3).map((k) => int(sk[k], 1, 15)), s: {}, w: null, r: [] };
    Object.keys(PROPS).forEach((k) => { if (fp[k] != null) c.s[PROPS[k]] = Math.round(Number(fp[k]) * 1000) / 1000; });
    (Array.isArray(a.equipList) ? a.equipList : []).forEach((q) => {
      const f = q.flat || {};
      if (q.weapon) {
        const aff = q.weapon.affixMap ? Object.values(q.weapon.affixMap)[0] : 0;
        c.w = { id: int(q.itemId, 0, 99999999), lv: int(q.weapon.level, 1, 100), ref: int(aff, 0, 4) + 1, i: str(f.icon, 80), rk: int(f.rankLevel, 1, 5), n: int(f.nameTextMapHash, 0, 4294967295) };
      } else if (q.reliquary) {
        const subs = (Array.isArray(f.reliquarySubstats) ? f.reliquarySubstats : []).slice(0, 4).map((s) => [str(s.appendPropId, 40), Math.round(Number(s.statValue) * 10) / 10]);
        c.r.push({ i: str(f.icon, 80), set: int(f.setNameTextMapHash, 0, 4294967295), p: str(f.equipType, 30), lv: int(q.reliquary.level, 1, 21) - 1, rk: int(f.rankLevel, 1, 5),
          m: [str(f.reliquaryMainstat && f.reliquaryMainstat.mainPropId, 40), Math.round(Number(f.reliquaryMainstat && f.reliquaryMainstat.statValue) * 10) / 10], u: subs });
      }
    });
    out.showcase.push(c);
  });
  return out;
}

function fetchEnka(uid) {
  const base = $os.getenv('WIR_GI_ENKA') || 'https://enka.network';
  let res;
  try { res = $http.send({ url: base + '/api/uid/' + uid, method: 'GET', timeout: 20, headers: { 'User-Agent': 'wir-app-private/1.0', accept: 'application/json' } }); }
  catch (_) { throw err('Enka.Network ist gerade nicht erreichbar. Bitte später nochmal versuchen.', 503); }
  const s = res.statusCode;
  if (s === 400) throw err('Diese UID sieht nicht richtig aus.');
  if (s === 404) throw err('Zu dieser UID gibt es keinen Spieler.');
  if (s === 424) throw err('Das Spiel wird gerade gewartet. Bitte später nochmal.', 503);
  if (s === 429) throw err('Enka bremst gerade (zu viele Abfragen). Bitte in ein paar Minuten nochmal.', 429);
  if (s !== 200 || !res.json) throw err('Enka.Network antwortet gerade nicht richtig (' + s + ').', 503);
  return res.json;
}

function profileOut(r) {
  return { uid: r.getString('uid'), nickname: r.getString('nickname'), ar: r.getInt('ar'), wl: r.getInt('wl'), synced: r.getInt('synced'), ttl: r.getInt('ttl') };
}

function sync(app, userId, body) {
  const uid = str(String(body.uid == null ? '' : body.uid), 12).replace(/\s/g, '');
  if (!UID_RE.test(uid)) throw err('Bitte eine UID mit 9 oder 10 Ziffern eingeben.');
  const col = app.findCollectionByNameOrId('gi_profile');
  let rec = null;
  try { rec = app.findFirstRecordByFilter('gi_profile', 'user = {:u}', { u: userId }); } catch (_) {}
  const now = Date.now(), st = app.store(), last = st.get('gi_try_' + userId);
  if (last && now - last < 15000) throw err('Bitte ein paar Sekunden warten und nochmal versuchen.', 429);
  st.set('gi_try_' + userId, now);
  if (rec && rec.getString('uid') === uid) {
    const wait = Math.max(MIN_GAP_MS, rec.getInt('ttl') * 1000);
    if (now - rec.getInt('synced') < wait) return { cached: true, wait: Math.ceil((wait - (now - rec.getInt('synced'))) / 1000), profile: profileOut(rec) };
  }
  const d = shrink(fetchEnka(uid));
  if (!rec) { rec = new Record(col); rec.set('user', userId); }
  rec.set('uid', uid); rec.set('nickname', d.nickname); rec.set('ar', d.ar); rec.set('wl', d.wl);
  rec.set('showcase', d.showcase); rec.set('info', d.info); rec.set('synced', now); rec.set('ttl', d.ttl);
  app.save(rec);
  return { cached: false, profile: profileOut(rec), shown: d.showcase.length };
}

// ---------- Bilder (einmal von Enka holen, dann auf dem Server zwischenspeichern) ----------
function image(app, name, userId) {
  if (!IMG_RE.test(name)) throw err('Ungültiger Bildname.');
  const dir = app.dataDir() + '/gi_img', file = dir + '/' + name + '.png';
  try { return $os.readFile(file); } catch (_) {}
  // Noch nicht zwischengespeichert: Abruf zu Enka begrenzen (je Person 120 und insgesamt 240 neue Bilder pro Minute), Fehlschläge 10 Min. merken
  const st = app.store(), now = Date.now(), min = Math.floor(now / 60000);
  const miss = st.get('gi_miss_' + name); if (miss && now - miss < 600000) return null;
  const ku = 'gi_rate_u_' + userId + '_' + min, kg = 'gi_rate_g_' + min;
  if ((st.get(ku) || 0) >= 120 || (st.get(kg) || 0) >= 240) return null;
  st.set(ku, (st.get(ku) || 0) + 1); st.set(kg, (st.get(kg) || 0) + 1);
  const base = $os.getenv('WIR_GI_ENKA') || 'https://enka.network';
  let res;
  try { res = $http.send({ url: base + '/ui/' + name + '.png', method: 'GET', timeout: 15, headers: { 'User-Agent': 'wir-app-private/1.0' } }); } catch (_) { st.set('gi_miss_' + name, now); return null; }
  const b = res.body, png = b && b.length > 100 && b.length < 3000000 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (res.statusCode !== 200 || !png) { st.set('gi_miss_' + name, now); return null; }
  try { $os.mkdirAll(dir, 0o755); $os.writeFile(file, res.body, 0o644); } catch (_) {}
  return res.body;
}

// ---------- Teams ----------
const DEFAULT_TASKS = ['Figur besitzen', 'Level 90', 'Talente 10/10/10', 'Waffe', 'Artefakte'];

function members(v) {
  if (!Array.isArray(v)) throw err('Ungültige Figurenliste.');
  const out = [];
  v.forEach((m) => { m = str(m, 30); if (!SLUG_RE.test(m)) throw err('Ungültige Figur.'); if (out.indexOf(m) < 0) out.push(m); });
  if (out.length < 1 || out.length > 4) throw err('Ein Team braucht 1 bis 4 Figuren.');
  return out;
}

function addTask(app, team, ch, text, sort, done) {
  const t = new Record(app.findCollectionByNameOrId('gi_task'));
  t.set('team', team); t.set('char', ch); t.set('text', text); t.set('done', !!done); t.set('sort', sort);
  app.save(t);
  return t;
}
const tasksOf = (app, teamId) => app.findRecordsByFilter('gi_task', 'team = {:t}', 'sort', 200, 0, { t: teamId });
const taskOut = (t) => ({ id: t.id, team: t.getString('team'), char: t.getString('char'), text: t.getString('text'), done: t.getBool('done'), sort: t.getInt('sort') });
const teamOut = (t) => ({ id: t.id, user: t.getString('user'), name: t.getString('name'), members: t.get('members'), note: t.getString('note'), source: t.getString('source') });

function ownTeam(app, userId, id) {
  let t;
  try { t = app.findRecordById('gi_team', str(id, 20)); } catch (_) { throw err('Team nicht gefunden.', 404); }
  if (t.getString('user') !== userId) throw new ForbiddenError('Das ist nicht dein Team.');
  return t;
}

function saveTeam(app, userId, b) {
  const name = str(b.name, 40), mem = members(b.members);
  if (!name) throw err('Bitte dem Team einen Namen geben.');
  let team, isNew = false;
  if (b.id) team = ownTeam(app, userId, b.id);
  else {
    if (app.countRecords('gi_team', $dbx.hashExp({ user: userId })) >= MAX_TEAMS) throw err('Mehr als ' + MAX_TEAMS + ' Teams gehen nicht. Bitte erst eins löschen.');
    team = new Record(app.findCollectionByNameOrId('gi_team')); team.set('user', userId); isNew = true;
  }
  team.set('name', name); team.set('members', mem); team.set('note', str(b.note, 300));
  if (isNew) team.set('source', str(b.source, 40));
  let out;
  app.runInTransaction((tx) => {
    tx.save(team);
    let tasks = tasksOf(tx, team.id);
    // Figuren, die nicht mehr im Team sind: ihre Aufgaben entfernen
    tasks.forEach((t) => { const c = t.getString('char'); if (c && mem.indexOf(c) < 0) tx.delete(t); });
    tasks = tasks.filter((t) => { const c = t.getString('char'); return !c || mem.indexOf(c) >= 0; });
    let sort = tasks.reduce((m, t) => Math.max(m, t.getInt('sort')), 0);
    const have = {}; tasks.forEach((t) => { have[t.getString('char') + '|' + t.getString('text')] = 1; });
    const room = () => MAX_TASKS - tasks.length;
    const imp = Array.isArray(b.tasks) && isNew ? b.tasks.slice(0, MAX_IMPORT) : [];
    mem.forEach((c) => {                                  // Standard-Aufgaben für neue Figuren
      if (tasks.some((t) => t.getString('char') === c)) return;
      DEFAULT_TASKS.forEach((x) => { if (room() > 0) { tasks.push(addTask(tx, team.id, c, x, ++sort, false)); have[c + '|' + x] = 1; } });
    });
    imp.forEach((x) => {                                  // zusätzliche Aufgaben (z. B. aus Meta-Team)
      const c = str(x && x.char, 40), t = str(x && x.text, 80);
      if (!t || (c && mem.indexOf(c) < 0) || have[c + '|' + t] || room() <= 0) return;
      tasks.push(addTask(tx, team.id, c, t, ++sort, false)); have[c + '|' + t] = 1;
    });
    out = { team: teamOut(team), tasks: tasks.map(taskOut) };
  });
  return out;
}

function deleteTeam(app, userId, b) { app.delete(ownTeam(app, userId, b.id)); return { ok: true }; }

function ownTask(app, userId, id) {
  let t;
  try { t = app.findRecordById('gi_task', str(id, 20)); } catch (_) { throw err('Aufgabe nicht gefunden.', 404); }
  ownTeam(app, userId, t.getString('team'));
  return t;
}

function addCustomTask(app, userId, b) {
  const team = ownTeam(app, userId, b.team), text = str(b.text, 80);
  let ch = str(b.char, 40);
  if (!text) throw err('Bitte einen Text eingeben.');
  if (ch) { const m = team.get('members') || []; if (m.indexOf(ch) < 0) throw err('Diese Figur ist nicht im Team.'); }
  const tasks = tasksOf(app, team.id);
  if (tasks.length >= MAX_TASKS) throw err('Mehr als ' + MAX_TASKS + ' Aufgaben pro Team gehen nicht.');
  const t = addTask(app, team.id, ch, text, tasks.reduce((m, x) => Math.max(m, x.getInt('sort')), 0) + 1, false);
  return { task: taskOut(t) };
}
function setTask(app, userId, b) { const t = ownTask(app, userId, b.id); t.set('done', b.done === true); app.save(t); return { task: taskOut(t) }; }
function deleteTask(app, userId, b) { app.delete(ownTask(app, userId, b.id)); return { ok: true }; }

module.exports = { shrink, sync, image, saveTeam, deleteTeam, addCustomTask, setTask, deleteTask, UID_RE, SLUG_RE, IMG_RE };

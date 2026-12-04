/// <reference path="../pb_data/types.d.ts" />
// Genshin-Tracker (04.12.2026): Idas Figuren einmalig eintragen (aus ihrem Spielstand, Screenshots). NUR additiv:
// Ida wird über den Namen gesucht (genau ein Treffer, sonst nichts tun). Vorhandene Figuren in genshin_data bleiben unberührt,
// es kommen nur fehlende dazu; Haken und Täglich-Liste werden nicht angefasst.
migrate((app) => {
  // id: [Stufe, Sternbild]
  const SEED = {
    "ineffa": [90, 1], "varesa": [90, 0], "skirk": [87, 0], "vodyanitsa": [80, 0], "aino": [80, 6], "iansan": [80, 2], "sucrose": [80, 2], "fischl": [80, 0],
    "mizuki": [60, 1], "diona": [50, 4], "qiqi": [40, 0], "reisender-pyro": [40, 6], "yaoyao": [40, 0], "kaeya": [38, 0], "mannekina": [20, 0], "mona": [20, 0],
    "lynette": [20, 1], "beidou": [20, 1], "amber": [20, 0], "barbara": [20, 0], "lisa": [20, 0], "alyosha": [1, 1], "lanyan": [1, 3], "kachina": [1, 0],
    "charlotte": [1, 1], "kaveh": [1, 0], "mika": [1, 0], "faruzan": [1, 0], "candace": [1, 5], "collei": [1, 1], "thoma": [1, 0], "rosaria": [1, 1],
    "chongyun": [1, 2], "noelle": [1, 0], "xiangling": [1, 0],
  };
  let col, ida;
  try { col = app.findCollectionByNameOrId("genshin_data"); } catch (_) { console.log("[genshin-ida] Collection fehlt"); return; }
  try {
    const hits = app.findRecordsByFilter("users", "name ~ 'ida'", "created", 5, 0);
    if (hits.length !== 1) { console.log("[genshin-ida] Ida-Treffer: " + hits.length + " – nichts getan"); return; }
    ida = hits[0];
  } catch (e) { console.log("[genshin-ida] Suche fehlgeschlagen – nichts getan"); return; }
  let rec = null;
  try { rec = app.findFirstRecordByFilter("genshin_data", "user = {:u}", { u: ida.id }); } catch (_) {}
  let chars = {};
  if (rec) { try { chars = JSON.parse(rec.getString("chars") || "{}") || {}; } catch (_) { chars = {}; } }
  else { rec = new Record(col); rec.set("user", ida.id); }
  let n = 0;
  Object.keys(SEED).forEach((id) => {
    if (chars[id]) return;
    chars[id] = { lv: SEED[id][0], c: SEED[id][1], t: [1, 1, 1], w: "", wl: 1, wr: 1, art: "", note: "", star: 0 };
    n++;
  });
  rec.set("chars", chars);
  app.save(rec);
  console.log("[genshin-ida] " + n + " Figuren eingetragen");
}, (app) => {});

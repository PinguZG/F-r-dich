/// <reference path="../pb_data/types.d.ts" />
// Adventskalender (03.12.2026) – NUR additiv: Collection advent_doors (day, memory, text, opened_at) + Seed der 24 Türchen.
// Zugriff über die API-Regeln: ausschließlich Daniel (lesen, für Live-Sync); schreiben nur Admin-Panel / Server-Hooks.
// Ida bekommt Inhalte nur über /api/advent (wir_advent.pb.js), und dort erst nach Freischaltung + eigenem Antippen.
// Daniel wird einmalig gesucht (Name enthält „daniel“ oder E-Mail beginnt mit „daniel“), wie bei Lernen.
// Fotos: einmalig zufällig aus den vorhandenen Erinnerungen (photos) verteilt, kein Foto doppelt (bei <24 erst alle, dann Wiederholung).
const TEXTS = {
  1: "Der tag ist zwar schon vorbei aber kurzer rückblick was du erreicht hast du hast die komplette deutschschulaufgabe geschreiben und sport durchgezogen ich finde darauf kannst du ziemlich stolz sein, zumindest bin ich stolz auf dich. Ich weis das in letzter zeit sich alles so anstregend und so viel anfühlt aber denk dran das ist temprär wir bekommen das hin zusammen <3",
  2: "Du bist so unfassbar toll du machst nicht alles falsch ich bin so unfassbar glücklich mit dir, ich weis das du mich liebst das es dir grad nicht so gut geht ich will dich nicht judgen sondern für dich da sein und wenn du ruhe brauchst dann bin ich entweder still bei dir und unterstütze dich gedanklich oder warte bis du wieder bisschen kraft hast es ist mehr als okay <3",
  3: "AHHHHH ich hoffe du hast ein tollen nein einen wundervollen tag das es heute nicht anstrengend wird heute ist der letze halbwegs lange tag die woche und dann ist bald wochenende und dann nur noch eine woche bis wir uns sehen HEHEHEHEHEHE ich freu mich so sehr auf dich,",
};

migrate((app) => {
  let col;
  try { col = app.findCollectionByNameOrId("advent_doors"); } catch (_) { col = null; }
  if (!col) {
    const photos = app.findCollectionByNameOrId("photos");
    let who = null;
    try {
      const hits = app.findRecordsByFilter("users", "name ~ 'daniel' || email ~ 'daniel%'", "created", 5, 0);
      if (hits.length === 1) who = '@request.auth.id = "' + hits[0].id + '"';
      console.log("[advent] Daniel-Treffer: " + hits.length);
    } catch (e) { console.log("[advent] Suche fehlgeschlagen"); }
    if (!who) who = '@request.auth.email ~ "daniel%"';
    col = new Collection({
      id: "pbc_advent_doors", name: "advent_doors", type: "base",
      listRule: who, viewRule: who, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        { id: "advd_day", name: "day", type: "number", required: true, min: 1, max: 24, onlyInt: true },
        { id: "advd_mem", name: "memory", type: "relation", collectionId: photos.id, maxSelect: 1, cascadeDelete: false },
        { id: "advd_txt", name: "text", type: "text", max: 5000 },
        { id: "advd_opn", name: "opened_at", type: "date" },
        { id: "advd_c", name: "created", type: "autodate", onCreate: true },
        { id: "advd_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX `idx_advent_day` ON `advent_doors` (`day`)"],
    });
    app.save(col);
  }

  // Seed: 24 Türchen, Texte nur für 1–3 (Rest trägt Daniel später im Admin-Panel ein)
  const have = {};
  try { app.findRecordsByFilter("advent_doors", "id != ''", "", 100, 0).forEach((r) => { have[r.getInt("day")] = true; }); } catch (_) {}
  for (let d = 1; d <= 24; d++) {
    if (have[d]) continue;
    const r = new Record(col);
    r.set("day", d);
    r.set("text", TEXTS[d] || "");
    app.save(r);
  }

  // Fotos einmalig zufällig verteilen (nur Türchen ohne Foto)
  let ids = [];
  try { ids = app.findRecordsByFilter("photos", "image != ''", "", 5000, 0).map((p) => p.id); } catch (_) {}
  console.log("[advent] Erinnerungsfotos verfügbar: " + ids.length);
  if (!ids.length) return;
  const doors = app.findRecordsByFilter("advent_doors", "memory = ''", "day", 100, 0);
  const used = {};
  app.findRecordsByFilter("advent_doors", "memory != ''", "", 100, 0).forEach((r) => { used[r.getString("memory")] = (used[r.getString("memory")] || 0) + 1; });
  let pool = [];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  for (const door of doors) {
    if (!pool.length) {
      const min = Math.min.apply(null, ids.map((i) => used[i] || 0));
      pool = shuffle(ids.filter((i) => (used[i] || 0) === min));
    }
    const pid = pool.pop();
    used[pid] = (used[pid] || 0) + 1;
    door.set("memory", pid);
    app.save(door);
  }
}, (app) => { try { app.delete(app.findCollectionByNameOrId("advent_doors")); } catch (_) {} });

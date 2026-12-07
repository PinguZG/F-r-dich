/// <reference path="../pb_data/types.d.ts" />
// Sudoku zu zweit (07.12.2026) – NUR additiv:
//   sudoku_coop          ein gemeinsames Rätsel für beide (Live-Abgleich per Realtime).
//                        Lesen nur a/b, schreiben nur über /api/games/sudoku/coop/... (pb_hooks/wir_spiele.pb.js)
//   sudoku_scores.coop   true = gemeinsam gelöst (💞 in der Rangliste)
// Jeder Schritt prüft, ob es ihn schon gibt -> ein zweiter Lauf schadet nicht.
migrate((app) => {
  const has = (name) => { try { return app.findCollectionByNameOrId(name); } catch (_) { return null; } };
  const users = app.findCollectionByNameOrId("users");
  const rel = (id, name) => ({ id, name, type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: false, required: true });

  if (!has("sudoku_coop")) {
    const mine = "@request.auth.id != \"\" && (a = @request.auth.id || b = @request.auth.id)";
    app.save(new Collection({
      id: "pbc_wir_sudcoop",
      name: "sudoku_coop",
      type: "base",
      listRule: mine,
      viewRule: mine,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        rel("sc_a", "a"),                                                   // hat gestartet
        rel("sc_b", "b"),
        { id: "sc_diff", name: "difficulty", type: "text", max: 10 },
        { id: "sc_puzzle", name: "puzzle", type: "text", max: 81 },
        { id: "sc_solution", name: "solution", type: "text", max: 81 },
        { id: "sc_cells", name: "cells", type: "text", max: 81 },
        { id: "sc_notes", name: "notes", type: "json", maxSize: 4000 },      // 81 Bitmasken, gemeinsam
        { id: "sc_mistakes", name: "mistakes", type: "number", onlyInt: true, min: 0 },
        { id: "sc_started", name: "started", type: "number", onlyInt: true }, // ms, vom Server
        { id: "sc_status", name: "status", type: "text", max: 10 },         // active | solved | ended
        { id: "sc_seconds", name: "seconds", type: "number", onlyInt: true, min: 0 },
        { id: "sc_points", name: "points", type: "number", onlyInt: true },
        { id: "sc_rev", name: "rev", type: "number", onlyInt: true, min: 0 }, // zählt jede Änderung (Reihenfolge im Client)
        { id: "sc_sel", name: "sel", type: "json", maxSize: 200 },          // { userId: Feld } – wo wer gerade ist
        { id: "sc_last", name: "last", type: "json", maxSize: 200 },        // { by, i } – letzte Eingabe
        { id: "sc_created", name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { id: "sc_updated", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX `idx_sudoku_coop_status` ON `sudoku_coop` (`status`)"],
    }));
  }

  const ss = app.findCollectionByNameOrId("sudoku_scores");
  if (!ss.fields.getByName("coop")) {
    ss.fields.add(new BoolField({ id: "ss2_coop", name: "coop" }));
    app.save(ss);
  }
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("sudoku_coop")); } catch (_) {}
  try {
    const ss = app.findCollectionByNameOrId("sudoku_scores");
    if (ss.fields.getByName("coop")) { ss.fields.removeByName("coop"); app.save(ss); }
  } catch (_) {}
});

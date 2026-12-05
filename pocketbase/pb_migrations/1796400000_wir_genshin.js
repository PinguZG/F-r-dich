/// <reference path="../pb_data/types.d.ts" />
// Genshin-Tracker (04.12.2026) – NUR additiv: Collection genshin_data (pro Person genau ein Eintrag).
// chars = Figuren-Stand, checks = abgehakte Punkte (Skirk-Team usw.), routine = Täglich/Wöchentlich.
// Lesen: alle Angemeldeten (die andere Person sieht mit). Anlegen/Ändern: NUR die eigene Person (user = angemeldeter Nutzer). Löschen: niemand.
migrate((app) => {
  try { app.findCollectionByNameOrId("genshin_data"); return; } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    id: "pbc_genshin_data", name: "genshin_data", type: "base",
    listRule: '@request.auth.id != ""', viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
    updateRule: 'user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)',
    deleteRule: null,
    fields: [
      { id: "gd_user", name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { id: "gd_chars", name: "chars", type: "json", maxSize: 600000 },
      { id: "gd_checks", name: "checks", type: "json", maxSize: 100000 },
      { id: "gd_routine", name: "routine", type: "json", maxSize: 20000 },
      { id: "gd_c", name: "created", type: "autodate", onCreate: true },
      { id: "gd_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_genshin_data_user ON genshin_data (user)"],
  }));
}, (app) => { try { app.delete(app.findCollectionByNameOrId("genshin_data")); } catch (_) {} });

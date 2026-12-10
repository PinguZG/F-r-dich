/// <reference path="../pb_data/types.d.ts" />
// Pillen-Erinnerung (10.12.2026) – NUR additiv: Collection pille_log (day = YYYY-MM-DD, user, taken_at).
// Zugriff ausschließlich über /api/pille (wir_pille.pb.js); keine direkten API-Regeln.
migrate((app) => {
  try { app.findCollectionByNameOrId("pille_log"); return; } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    id: "pbc_wir_pille", name: "pille_log", type: "base",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { id: "pil_day", name: "day", type: "text", required: true, max: 10 },
      { id: "pil_user", name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { id: "pil_c", name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX `idx_pille_day` ON `pille_log` (`day`)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("pille_log")); } catch (_) {}
});

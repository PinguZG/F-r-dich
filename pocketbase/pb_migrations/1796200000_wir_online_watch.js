/// <reference path="../pb_data/types.d.ts" />
// Online-Meldung (02.12.2026) – NUR additiv: Collection online_watch (user, on).
// Wer in der Konsole „/b on“ eingibt, bekommt einen Push, sobald die andere Person online geht; „/b off“ schaltet es ab.
// Nur über /api/console/watch (Server setzt den Nutzer); für Clients gesperrt.
migrate((app) => {
  try { app.findCollectionByNameOrId("online_watch"); return; } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    id: "pbc_online_watch", name: "online_watch", type: "base",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { id: "ow2_user", name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { id: "ow2_on", name: "on", type: "bool" },
      { id: "ow2_c", name: "created", type: "autodate", onCreate: true },
      { id: "ow2_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX `idx_online_watch_user` ON `online_watch` (`user`)"],
  }));
}, (app) => { try { app.delete(app.findCollectionByNameOrId("online_watch")); } catch (_) {} });

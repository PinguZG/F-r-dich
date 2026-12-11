/// <reference path="../pb_data/types.d.ts" />
// Ibu senden (11.12.2026) – NUR additiv: Collection ibus (from, to, shown_at, kissed_at).
// Lesen: nur Absender/Empfänger. Anlegen: nur als man selbst (Hook setzt from/to zusätzlich serverseitig).
// Ändern: nur der Empfänger (shown_at/kissed_at). Löschen durch Nutzer nicht möglich.
migrate((app) => {
  try { app.findCollectionByNameOrId("ibus"); return; } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    id: "pbc_wir_ibus", name: "ibus", type: "base",
    listRule: 'from = @request.auth.id || to = @request.auth.id',
    viewRule: 'from = @request.auth.id || to = @request.auth.id',
    createRule: '@request.auth.id != "" && @request.body.from = @request.auth.id && @request.body.shown_at:isset = false && @request.body.kissed_at:isset = false',
    updateRule: 'to = @request.auth.id && @request.body.from:isset = false && @request.body.to:isset = false',
    deleteRule: null,
    fields: [
      { id: "ib_from", name: "from", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { id: "ib_to", name: "to", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { id: "ib_shown", name: "shown_at", type: "date" },
      { id: "ib_kissed", name: "kissed_at", type: "date" },
      { id: "ib_created", name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_ibus_to ON ibus (`to`, `created`)", "CREATE INDEX idx_ibus_from ON ibus (`from`, `created`)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("ibus")); } catch (_) {}
});

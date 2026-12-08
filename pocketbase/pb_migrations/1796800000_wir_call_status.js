/// <reference path="../pb_data/types.d.ts" />
// Telefon-Status (08.12.2026) – NUR additiv: Collection call_status (pro Person genau ein Eintrag: can = „kann telefonieren“).
// Lesen: alle Angemeldeten. Schreiben nur über POST /api/wir/call (pb_hooks/wir_call.pb.js), das auch die Push-Nachricht an die andere Person auslöst.
migrate((app) => {
  try { app.findCollectionByNameOrId("call_status"); return; } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    id: "pbc_call_status", name: "call_status", type: "base",
    listRule: '@request.auth.id != ""', viewRule: '@request.auth.id != ""',
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { id: "cs_user", name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { id: "cs_can", name: "can", type: "bool" },
      { id: "cs_since", name: "since", type: "number", onlyInt: true },
      { id: "cs_c", name: "created", type: "autodate", onCreate: true },
      { id: "cs_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_call_status_user ON call_status (user)"],
  }));
}, (app) => { try { app.delete(app.findCollectionByNameOrId("call_status")); } catch (_) {} });

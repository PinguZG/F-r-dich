/// <reference path="../pb_data/types.d.ts" />
// Home-Knöpfe „Telefonieren“ und „Schreiben“ (09.12.2026) – NUR additiv: call_status bekommt das Feld chat (bool).
// can = Telefon-Knopf unten, chat = Sprechblasen-Knopf unten. Schreiben weiterhin nur über POST /api/wir/call.
migrate((app) => {
  const col = app.findCollectionByNameOrId("call_status");
  if (col.fields.getByName("chat")) return;
  col.fields.add(new BoolField({ id: "cs_chat", name: "chat" }));
  app.save(col);
}, (app) => {});

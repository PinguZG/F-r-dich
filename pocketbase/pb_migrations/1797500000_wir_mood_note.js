/// <reference path="../pb_data/types.d.ts" />
// Stimmung mit Nachricht (14.12.2026) – NUR additiv: moods bekommt das optionale Feld note (kurze persönliche Nachricht zur Stimmung).
// Bestehende Einträge bleiben unverändert (leer = keine Nachricht). Rechte der Collection bleiben wie sie sind.
migrate((app) => {
  const c = app.findCollectionByNameOrId("moods");
  if (c.fields.getByName("note")) return;
  c.fields.add(new TextField({ id: "mo_note", name: "note", max: 140, required: false }));
  app.save(c);
}, (app) => {
  try { const c = app.findCollectionByNameOrId("moods"); c.fields.removeByName("note"); app.save(c); } catch (_) {}
});

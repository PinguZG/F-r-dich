/// <reference path="../pb_data/types.d.ts" />
// Einkaufsliste: Wikipedia liefert Vorschaubilder jetzt auch von thumb.wikimedia.org (14.12.2026).
// Muster der Bild-Felder erlaubt upload. und thumb.wikimedia.org, Länge bis 500. Nichts wird gelöscht.
migrate((app) => {
  const pattern = "^https://(upload|thumb)\\.wikimedia\\.org/[^\\s\"'<>]+$";
  for (const name of ["grocery_entries", "grocery_custom"]) {
    const col = app.findCollectionByNameOrId(name);
    const f = col.fields.getByName("img");
    if (!f) continue;
    f.pattern = pattern;
    f.max = 500;
    app.save(col);
  }
}, (app) => {});

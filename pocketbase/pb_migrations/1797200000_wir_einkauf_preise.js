/// <reference path="../pb_data/types.d.ts" />
// Einkaufsliste: Menge, Preis, Bild (14.12.2026) – NUR additiv, nichts wird umbenannt oder gelöscht:
//   grocery_entries.qty    Anzahl (z. B. 4)
//   grocery_entries.price  Preis pro Stück in Euro (z. B. 2.40); Summe = qty × price
//   grocery_entries.img    Bild-Adresse (nur Wikimedia-Bilder); spec bleibt die Packungsgröße („1000 g“)
//   grocery_custom.img     Bild für eigene Artikel
migrate((app) => {
  const img = (id) => ({ id, name: "img", type: "text", max: 300, pattern: "^https://upload\\.wikimedia\\.org/[^\\s\"'<>]+$" });
  const col = app.findCollectionByNameOrId("grocery_entries");
  const add = (c, f) => { if (!c.fields.getByName(f.name)) c.fields.add(new Field(f)); };
  add(col, { id: "ge_qty", name: "qty", type: "number", min: 0, max: 9999 });
  add(col, { id: "ge_price", name: "price", type: "number", min: 0, max: 99999 });
  add(col, img("ge_img"));
  app.save(col);
  const cu = app.findCollectionByNameOrId("grocery_custom");
  add(cu, img("gc_img"));
  app.save(cu);
}, (app) => {});

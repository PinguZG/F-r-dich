/// <reference path="../pb_data/types.d.ts" />
// Adventskalender: Text für Türchen 4 (03.12.2026). Nur additiv: setzt den Text nur, wenn er noch leer ist
// (ein im Admin-Panel eingetragener Text wird nie überschrieben).
migrate((app) => {
  try {
    const d = app.findFirstRecordByFilter("advent_doors", "day = 4");
    if (d.getString("text")) return;
    d.set("text", "Heute ist Freitag WOHOOOOO und egal ob du zur Schule bist oder nicht jetzt hast du offiziell frei <3 Genieß den Tag ruh dich aus. Wir haben fast die Hälfte der Zeit geschafft die wir uns nicht sehen das bekommen wir hin 👀 ich glaub an dich das werde ich immer tun 🫶🏻 ich hoffe dein Tag wird genauso gut wie gestern bzw noch besser");
    app.save(d);
  } catch (e) { console.log("[advent] Text 4 nicht gesetzt: " + e); }
}, (app) => {});

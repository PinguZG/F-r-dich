/// <reference path="../pb_data/types.d.ts" />
// Adventskalender: Text für Türchen 5 (05.12.2026). Nur additiv: setzt den Text nur, wenn er noch leer ist
// (ein im Admin-Panel eingetragener Text wird nie überschrieben).
migrate((app) => {
  try {
    const d = app.findFirstRecordByFilter("advent_doors", "day = 5");
    if (d.getString("text")) return;
    d.set("text", "WOHOOOO SAMSTAGGGGG. Das wird der einzige Samstag dieses Jahr noch sein wo wir uns nicht sehen, aber dafür sehen wir uns bald sehr viel und bisschen balder dannach sehen wir uns jeden Tag WOHOOOOOOOOOOO. ich wünsch dir   Wenn du hingehst  ganz viel Spaß bei Zoe 😚🫶🏻. Ich liebe dich so seeeeehhhrrrrrrr 👀");
    app.save(d);
  } catch (e) { console.log("[advent] Text 5 nicht gesetzt: " + e); }
}, (app) => {});

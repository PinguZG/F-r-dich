/// <reference path="../pb_data/types.d.ts" />
// Sudoku: weitere Stufen (07.12.2026) – sudoku_progress.difficulty erlaubt zusätzlich expert|master|extreme.
// Nur erweitert; zurück: altes Muster (läuft nur, wenn kein Eintrag die neuen Stufen nutzt).
migrate((app) => {
  const c = app.findCollectionByNameOrId("sudoku_progress");
  const f = c.fields.getByName("difficulty");
  f.pattern = "^(easy|medium|hard|expert|master|extreme)$";
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("sudoku_progress");
  const f = c.fields.getByName("difficulty");
  f.pattern = "^(easy|medium|hard)$";
  app.save(c);
});

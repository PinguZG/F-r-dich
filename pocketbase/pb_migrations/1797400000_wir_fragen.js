/// <reference path="../pb_data/types.d.ts" />
// Tägliche Fragen (Dez 2026) – NUR additiv, eine neue Collection:
//   daily_answers  eine Antwort pro Frage (qid = Nummer in der Fragenliste der App) und Person
// Lesen dürfen nur Eingeloggte (das seid nur ihr zwei). Schreiben/Ändern/Löschen nur die eigene Antwort.
// Die Antwort der anderen Person blendet die App erst ein, wenn man selbst geantwortet hat.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const authed = '@request.auth.id != ""';
  let c;
  try { c = app.findCollectionByNameOrId("daily_answers"); } catch (_) { c = null; }
  if (c) return;
  c = new Collection({
    id: "pbc_wir_dailyans", name: "daily_answers", type: "base",
    listRule: authed, viewRule: authed,
    createRule: authed + ' && @request.body.user = @request.auth.id',
    updateRule: 'user = @request.auth.id && @request.body.user:isset = false',
    deleteRule: 'user = @request.auth.id',
    fields: [
      { id: "da_qid", name: "qid", type: "number", onlyInt: true, required: true, min: 0, max: 100000 },
      { id: "da_user", name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { id: "da_answer", name: "answer", type: "text", max: 600 },
      { id: "da_day", name: "day", type: "text", max: 10 },
      { id: "da_created", name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { id: "da_updated", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX `idx_daily_answers_q_user` ON `daily_answers` (`qid`, `user`)",
      "CREATE INDEX `idx_daily_answers_day` ON `daily_answers` (`day`)",
    ],
  });
  app.save(c);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("daily_answers")); } catch (_) {}
});

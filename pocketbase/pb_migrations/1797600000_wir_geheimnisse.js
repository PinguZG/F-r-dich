// Ein gemeinsamer Spielstand für das Paar. Nur der Hook darf ihn ändern.
migrate(app => {
  try { app.findCollectionByNameOrId("kg_story"); return; } catch (_) {}
  const rule = '@request.auth.id != "" && @request.auth.collectionName = "users"';
  const c = new Collection({
    name: "kg_story", type: "base", listRule: rule, viewRule: rule,
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "step", type: "number", onlyInt: true, min: 0, max: 10 },
      { name: "revision", type: "number", onlyInt: true },
      { name: "author", type: "text", max: 32 }
    ]
  });
  app.save(c);
  app.save(new Record(c));
}, () => {});

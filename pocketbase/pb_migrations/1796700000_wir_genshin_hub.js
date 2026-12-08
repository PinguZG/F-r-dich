/// <reference path="../pb_data/types.d.ts" />
// Genshin Hub (08.12.2026) – NUR additiv, drei neue Collections:
//   gi_profile  Account per UID (Enka): ein Eintrag pro Person
//   gi_team     eigene Wunsch-Teams (bis 4 Figuren)
//   gi_task     Checkliste je Team
// Lesen: alle Angemeldeten (die andere Person sieht mit). Schreiben: nur über die Server-Routen in wir_genshin.pb.js.
migrate((app) => {
  const has = (name) => { try { return app.findCollectionByNameOrId(name); } catch (_) { return null; } };
  const users = app.findCollectionByNameOrId("users");
  const read = '@request.auth.id != ""';
  const rel = (id, name, col, cascade) => ({ id, name, type: "relation", collectionId: col, maxSelect: 1, cascadeDelete: !!cascade, required: true });

  if (!has("gi_profile")) {
    app.save(new Collection({
      id: "pbc_gi_profile", name: "gi_profile", type: "base",
      listRule: read, viewRule: read, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        rel("gp_user", "user", users.id, true),
        { id: "gp_uid", name: "uid", type: "text", max: 12 },
        { id: "gp_nick", name: "nickname", type: "text", max: 40 },
        { id: "gp_ar", name: "ar", type: "number", onlyInt: true },
        { id: "gp_wl", name: "wl", type: "number", onlyInt: true },
        { id: "gp_show", name: "showcase", type: "json", maxSize: 400000 },
        { id: "gp_info", name: "info", type: "json", maxSize: 20000 },
        { id: "gp_synced", name: "synced", type: "number", onlyInt: true },
        { id: "gp_ttl", name: "ttl", type: "number", onlyInt: true },
        { id: "gp_c", name: "created", type: "autodate", onCreate: true },
        { id: "gp_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_gi_profile_user ON gi_profile (user)"],
    }));
  }
  if (!has("gi_team")) {
    app.save(new Collection({
      id: "pbc_gi_team", name: "gi_team", type: "base",
      listRule: read, viewRule: read, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        rel("gt_user", "user", users.id, true),
        { id: "gt_name", name: "name", type: "text", max: 40 },
        { id: "gt_members", name: "members", type: "json", maxSize: 2000 },
        { id: "gt_note", name: "note", type: "text", max: 300 },
        { id: "gt_source", name: "source", type: "text", max: 40 },
        { id: "gt_c", name: "created", type: "autodate", onCreate: true },
        { id: "gt_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX idx_gi_team_user ON gi_team (user)"],
    }));
  }
  if (!has("gi_task")) {
    const team = app.findCollectionByNameOrId("gi_team");
    app.save(new Collection({
      id: "pbc_gi_task", name: "gi_task", type: "base",
      listRule: read, viewRule: read, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        rel("gk_team", "team", team.id, true),
        { id: "gk_char", name: "char", type: "text", max: 40 },
        { id: "gk_text", name: "text", type: "text", max: 80 },
        { id: "gk_done", name: "done", type: "bool" },
        { id: "gk_sort", name: "sort", type: "number", onlyInt: true },
        { id: "gk_c", name: "created", type: "autodate", onCreate: true },
        { id: "gk_u", name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX idx_gi_task_team ON gi_task (team)"],
    }));
  }
}, (app) => {
  ["gi_task", "gi_team", "gi_profile"].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} });
});

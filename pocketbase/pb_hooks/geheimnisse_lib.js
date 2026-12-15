// Schlossfolge und Gegenstände bleiben an den gemeinsamen Fortschritt gebunden.
exports.move = e => {
  const moves = [
    ["book","take"], ["desk","314"], ["piano","sun"], ["piano","2413"],
    ["door","fern"], ["pot","take"], ["fountain","wheel"],
    ["safe","527"], ["scope","lens"], ["stars","4312"], ["again","reset"]
  ];
  const b = e.requestInfo().body;
  let result;
  $app.runInTransaction(tx => {
    const r = tx.findRecordsByFilter("kg_story", "", "", 1, 0)[0];
    const n = r.getInt("step"), v = r.getInt("revision");
    const [target, answer] = moves[n];
    if (v !== b.revision) throw new BadRequestError("Spielstand geändert");
    if (b.target !== target || b.answer !== answer) throw new BadRequestError("Passt noch nicht");
    r.set("step", (n + 1) % moves.length);
    r.set("revision", v + 1);
    r.set("author", e.auth.id);
    tx.save(r);
    result = r;
  });
  return e.json(200, result);
};

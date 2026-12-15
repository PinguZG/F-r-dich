// Alle Züge laufen in einer Transaktion gegen dieselbe Revision.
routerAdd("POST", "/api/wir/geheimnisse", e => {
  return require(`${__hooks}/geheimnisse_lib.js`).move(e);
}, $apis.requireAuth("users"));

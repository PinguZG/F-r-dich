// Bis zur serverseitigen Anbindung keine Rückgabewerte übernehmen oder speichern.
(() => {
  history.replaceState(null, '', location.pathname);
})();

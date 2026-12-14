// Design-System: Überschrift „Schnellzugriff“ über den Kacheln der Startseite
(() => {
  const t = document.querySelector('#s-home .st-right > .st-tiles');
  if (t && !document.getElementById('ftQuickH')) { const h = document.createElement('h3'); h.className = 'ft-h'; h.id = 'ftQuickH'; h.textContent = 'Schnellzugriff'; t.before(h); }
})();

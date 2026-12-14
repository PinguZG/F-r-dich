// Katzennacht/Katzentag: die Anruf-/Schreib-Knöpfe wandern auf der Startseite in die Herz-Karte (Pille unter dem Herz).
// In den anderen Farbwelten gehen sie zurück neben die Uhr. Die Knöpfe selbst bleiben unverändert (call-status.js).
(() => {
  const katzen = () => /^katzen(nacht|tag)$/.test(document.documentElement.dataset.theme || '');
  function sync() {
    const box = document.getElementById('ppBtns'); if (!box) return;
    if (katzen()) {
      const anchor = document.getElementById('loveBtn');
      if (anchor && box.nextElementSibling !== anchor) anchor.parentNode.insertBefore(box, anchor);
    } else {
      const row = document.querySelector('.st-clockrow');
      if (row && box.parentNode !== row) row.appendChild(box);
    }
  }
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('DOMContentLoaded', sync);
  sync();
})();

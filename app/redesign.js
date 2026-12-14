// Redesign-Startseite: Herz-Illustration je nach Farbwelt (Uhr, Tage, Liebe, Stimmung kommen aus den bestehenden Modulen).
(() => {
  // Herz-Illustration: Glasherz + Katze + Pfoten in einem transparenten Bild, je nach Farbwelt hell/dunkel
  const art = document.querySelector('.rd-heartart');
  const setArt = () => { if (!art) return; const u = '/assets/cats/heart-cat-' + (['dunkel', 'katzennacht'].includes(document.documentElement.dataset.theme) ? 'dark' : 'light') + '.webp'; if (!art.src.endsWith(u)) art.src = u; };
  setArt();
  new MutationObserver(setArt).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();

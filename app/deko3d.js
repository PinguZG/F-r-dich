// „Zum Drehen“ im Reiter Wir zwei: 3D-Deko (glb, CC0, app/assets/3d). model-viewer wird erst geladen,
// wenn die Karte sichtbar wird (≈1 MB, deshalb nicht im Service-Worker-Shell).
(() => {
  const stage = document.getElementById('dekoStage'), tabs = document.getElementById('dekoTabs');
  if (!stage || !tabs) return;
  let mv = null, loading = null, current = tabs.querySelector('button')?.dataset.m || 'herz';
  const load = () => loading || (loading = import('/lib/model-viewer.min.js').catch(() => { loading = null; stage.textContent = 'Konnte nicht geladen werden'; }));
  async function show(name) {
    current = name;
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === name)));
    await load();
    if (!mv) {
      mv = document.createElement('model-viewer');
      mv.setAttribute('camera-controls', ''); mv.setAttribute('auto-rotate', ''); mv.setAttribute('interaction-prompt', 'none');
      mv.setAttribute('shadow-intensity', '1'); mv.setAttribute('touch-action', 'pan-y'); mv.setAttribute('loading', 'eager');
      stage.textContent = ''; stage.append(mv);
    }
    mv.setAttribute('alt', '3D-Modell ' + name);
    mv.setAttribute('src', '/assets/3d/' + name + '.glb');
  }
  tabs.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (b) show(b.dataset.m); });
  new IntersectionObserver((es, io) => { if (es.some(x => x.isIntersecting)) { io.disconnect(); show(current); } }).observe(stage);
})();

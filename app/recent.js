// „Zuletzt gespielt“ oben in der Spiele-Übersicht: merkt sich die zuletzt geöffneten Spiele (nur auf diesem Gerät, localStorage).
(() => {
  const KEY = 'wir-recent-games', MAX = 3;
  const root = document.getElementById('s-games'); if (!root) return;
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const write = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, MAX))); } catch (_) {} };
  const head = document.createElement('h3'); head.className = 'g-group rec'; head.textContent = 'Zuletzt gespielt'; head.hidden = true;
  const list = document.createElement('div'); list.className = 'g-recent'; list.hidden = true;
  root.prepend(head, list);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render() {
    const ids = read(), rows = [];
    for (const id of ids) {
      const card = root.querySelector('.g-card[data-game="' + id + '"]'); if (!card || card.hidden) continue;
      const ico = card.querySelector('.gc-ico'), title = card.querySelector('b')?.textContent || '';
      const attrs = [...card.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-game').map(a => a.name + '="' + esc(a.value) + '"').join(' ');
      rows.push('<button class="list-row" type="button" data-game-recent="' + esc(id) + '" ' + attrs + '><span class="icon-bubble">' + (ico ? ico.innerHTML : '🎮') + '</span><span class="lr-main"><b>' + esc(title) + '</b></span></button>');
    }
    list.innerHTML = rows.join(''); list.hidden = head.hidden = !rows.length;
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('#s-games .g-card[data-game], #s-games [data-game-recent]'); if (!c) return;
    const id = c.dataset.game || c.dataset.gameRecent; if (!id) return;
    write([id, ...read().filter(x => x !== id)]);
  }, true);
  document.addEventListener('wir:show', e => { if (e.detail === 's-games') render(); });
  render();
})();

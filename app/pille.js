// Pillen-Erinnerung: Popup (deckend) für Ida ab 20 Uhr, Kalender mit Häkchen für beide. Serverzeit zählt (/api/pille).
(() => {
  const pb = window.WIR_PB;
  const $ = id => document.getElementById(id);
  const SNOOZE = 'wir-pille-nein';
  let st = null, month = null, ov = null;

  async function load() { st = await pb.send('/api/pille', {}); if (!month) month = st.today.slice(0, 7); render(); popup(); }

  function popup() {
    const taken = st.days.includes(st.today);
    const due = st.ida && st.hour >= st.start && !taken;
    let snoozed = false;
    try { snoozed = Date.now() - Number(localStorage.getItem(SNOOZE) || 0) < 3600000; } catch (_) {}
    if (!due || snoozed) { if (ov) { ov.remove(); ov = null; } return; }
    if (ov) return;
    ov = document.createElement('div'); ov.className = 'pl-ov';
    ov.innerHTML = '<div class="pl-box"><div class="pl-em">💊</div><h2>Pille genommen?</h2><p>Heute schon an deine Pille gedacht?</p><div class="pl-bt"><button class="pl-no" type="button">Nein</button><button class="pl-yes" type="button">Ja</button></div></div>';
    ov.querySelector('.pl-yes').onclick = async () => { try { st = await pb.send('/api/pille/ja', { method: 'POST' }); } catch (_) { return; } ov.remove(); ov = null; render(); };
    ov.querySelector('.pl-no').onclick = () => { try { localStorage.setItem(SNOOZE, String(Date.now())); } catch (_) {} ov.remove(); ov = null; };
    document.body.appendChild(ov);
  }

  function render() {
    const el = $('plCal'); if (!el || !st) return;
    const [y, m] = month.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7, set = new Set(st.days);
    const names = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
    let h = '<div class="pl-nav"><button type="button" data-d="-1" aria-label="Voriger Monat">‹</button><b>' + names + '</b><button type="button" data-d="1" aria-label="Nächster Monat">›</button></div><div class="pl-g">';
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach(d => { h += '<i>' + d + '</i>'; });
    for (let i = 0; i < lead; i++) h += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const k = month + '-' + String(d).padStart(2, '0');
      h += '<span class="' + (set.has(k) ? 'ok ' : '') + (k === st.today ? 'td' : '') + '">' + d + (set.has(k) ? '<em>✓</em>' : '') + '</span>';
    }
    el.innerHTML = h + '</div>';
    el.querySelectorAll('.pl-nav button').forEach(b => { b.onclick = () => { const dt = new Date(Date.UTC(y, m - 1 + Number(b.dataset.d), 1)); month = dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0'); render(); }; });
    const c = $('plCount'); if (c) c.textContent = set.size + ' Tage bestätigt';
  }

  let started = false;
  document.addEventListener('wir:show', e => { if (started && e.detail === 's-pille') load().catch(console.error); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && started) load().catch(() => {}); });
  document.addEventListener('wir:started', () => { started = true; load().catch(console.error); setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 60000); });
})();

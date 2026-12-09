// Home-Knöpfe „kann telefonieren“ (📞) und „kann schreiben“ (💬), rund und in 3D zum Eindrücken.
//  - Kurz tippen: Rand leuchtet kurz grün, Knopf bleibt oben, die andere Person bekommt „kann kurz …“.
//  - Gedrückt halten: Knopf bleibt unten mit grünem Rand, die andere Person bekommt „kann ab jetzt …“.
//  - Unten + einmal antippen: Knopf geht wieder hoch (aus).
// Der Zustand liegt serverseitig (call_status, nur über POST /api/wir/call) und bleibt auch nach dem Neuladen.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const $ = id => document.getElementById(id);
  const me = () => (pb.authStore.record || pb.authStore.model)?.id;
  const FIELD = { call: 'can', chat: 'chat' };
  const HOLD_MS = 500;
  let row = null, bound = false;

  const isOn = k => !!(row && row[FIELD[k]]);
  function paint() {
    document.querySelectorAll('#ppBtns .pp-btn').forEach(b => { const on = isOn(b.dataset.kind); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  async function load() {
    if (!pb.authStore.isValid) return;
    try { row = await pb.collection('call_status').getFirstListItem(`user = "${me()}"`, { requestKey: null }); }
    catch (e) { if (e.status === 404) row = null; else return; }
    paint();
  }
  async function send(kind, mode, btn) {
    const was = row ? { ...row } : null;
    if (mode !== 'ping') { row = { ...(row || {}), user: me(), [FIELD[kind]]: mode === 'on' }; paint(); }   // sofort zeigen
    try { await pb.send('/api/wir/call', { method: 'POST', body: { kind, mode }, requestKey: null }); }
    catch (e) {
      if (mode !== 'ping') { row = was; paint(); }
      btn.classList.remove('flash');
      const m = e?.response?.message || e?.message || 'Hat nicht geklappt.';
      if (!/kurz warten/i.test(m)) alert('Ging nicht: ' + m);
    }
  }
  function flash(btn) { btn.classList.add('flash'); clearTimeout(btn._f); btn._f = setTimeout(() => btn.classList.remove('flash'), 1400); }

  function bindBtn(btn) {
    const kind = btn.dataset.kind; let timer = 0, long = false, down = false;
    const cancel = () => { clearTimeout(timer); timer = 0; down = false; btn.classList.remove('held'); };
    btn.addEventListener('pointerdown', e => {
      if (e.button > 0) return; down = true; long = false; btn.classList.add('held');
      if (isOn(kind)) return;                                    // unten: erst beim Loslassen (Tipp = hoch)
      timer = setTimeout(() => { timer = 0; long = true; btn.classList.remove('held'); if (navigator.vibrate) navigator.vibrate(25); send(kind, 'on', btn); }, HOLD_MS);
    });
    btn.addEventListener('pointerup', () => {
      if (!down) return; const wasLong = long, t = timer; cancel();
      if (wasLong) return;
      if (isOn(kind)) { send(kind, 'off', btn); return; }        // unten + Tipp = wieder hoch
      if (t || true) { flash(btn); send(kind, 'ping', btn); }    // kurzer Tipp = grüner Blitz + „kann kurz …“
    });
    ['pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => { if (down && !long) cancel(); }));
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (isOn(kind)) send(kind, 'off', btn); else { flash(btn); send(kind, 'ping', btn); } } });
  }
  function bind() {
    if (bound) return; const box = $('ppBtns'); if (!box) return; bound = true;
    box.querySelectorAll('.pp-btn').forEach(bindBtn);
  }
  document.addEventListener('wir:started', () => { bind(); load(); try { pb.collection('call_status').subscribe('*', e => { if (e.record && e.record.user === me()) { row = e.record; paint(); } }); } catch (_) {} });
  document.addEventListener('wir:show', e => { if (e.detail === 's-home') { bind(); load(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  bind(); if (pb.authStore.isValid) load();
})();

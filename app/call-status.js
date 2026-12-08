// Telefon-Status (Einstellungen): „Ich kann telefonieren“ an/aus. Bleibt bis zum Umstellen, die andere Person bekommt bei jeder Änderung einen Push.
// Gespeichert wird serverseitig (call_status, nur über POST /api/wir/call). Hier steht auch der Status der anderen Person.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const $ = id => document.getElementById(id);
  const me = () => (pb.authStore.record || pb.authStore.model)?.id;
  let rows = {}, bound = false;

  async function load() {
    if (!pb.authStore.isValid) return;
    try {
      const l = await pb.collection('call_status').getFullList({ requestKey: null });
      rows = {}; l.forEach(r => { rows[r.user] = r; });
    } catch (_) { return; }
    show();
  }
  function show() {
    const sw = $('callSwitch'); if (!sw) return;
    const mine = rows[me()], can = !!(mine && mine.can);
    if (document.activeElement !== sw) sw.checked = can;
    $('callText').textContent = can ? 'Ich kann telefonieren 📞' : 'Ich kann nicht telefonieren 📵';
    const P = window.WIR_LOOK?.partner?.(), other = P && P.id, o = other && rows[other];
    $('callPartner').textContent = !other ? '' : (P.name || 'Dein Schatz') + ': ' + (o ? (o.can ? 'kann telefonieren 📞' : 'kann nicht telefonieren 📵') : 'noch kein Status');
  }
  async function set(can) {
    const sw = $('callSwitch'); sw.disabled = true;
    try { const r = await pb.send('/api/wir/call', { method: 'POST', body: { can }, requestKey: null }); rows[me()] = { ...(rows[me()] || {}), user: me(), can: r.can }; }
    catch (e) { sw.checked = !can; alert('Ging nicht: ' + (e?.response?.message || e?.message || e)); }
    sw.disabled = false; show();
  }
  function bind() {
    const sw = $('callSwitch'); if (!sw || bound) return; bound = true;
    sw.addEventListener('change', () => set(sw.checked));
  }
  document.addEventListener('wir:started', () => { bind(); load(); try { pb.collection('call_status').subscribe('*', e => { if (e.record) { rows[e.record.user] = e.record; show(); } }); } catch (_) {} });
  document.addEventListener('wir:show', e => { if (e.detail === 's-settings') { bind(); load(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  document.addEventListener('wir:users', show);
})();

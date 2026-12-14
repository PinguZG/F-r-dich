// Stimmung auf der Startseite (Redesign 14.12.2026): Im Stimmungs-Kasten sitzt die Katze der ANDEREN Person passend zu ihrem Wert
// (11 Stufen, nächstgelegene Stufe). Der Knopf „Wie geht es dir?“ öffnet den Dialog für den EIGENEN Wert (0–100), mit Katze, Prozent
// und optionaler Nachricht. Gespeichert wird in moods (value, note); die andere Person sieht es sofort in ihrer Karte.
// Ein noch nicht angegebener Wert bleibt leer (null) und wird nie als 0 % dargestellt.
(() => {
  const pb = window.WIR_PB;
  if (!pb) return;
  const $ = id => document.getElementById(id);
  const me = () => pb.authStore.record || pb.authStore.model;
  const esc = t => String(t == null ? '' : t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const LABELS = ['Sehr traurig', 'Niedergeschlagen', 'Traurig', 'Erschöpft', 'Leicht unzufrieden', 'Neutral', 'Zufrieden', 'Gut gelaunt', 'Glücklich', 'Sehr glücklich', 'Überglücklich'];
  const step = v => Math.max(0, Math.min(10, Math.round(v / 10)));
  const img = v => `/assets/moods/mood-${String(step(v) * 10).padStart(3, '0')}.webp`;
  const label = v => LABELS[step(v)];
  const get = () => -1;
  window.WIR_KATZE = { get };
  window.WIR_MOODCAT = { img, label };

  function ago(ms) {
    if (!ms) return '';
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 90) return 'gerade eben';
    if (s < 3600) return `vor ${Math.round(s / 60)} Min.`;
    if (s < 86400) return `vor ${Math.round(s / 3600)} Std.`;
    const d = Math.round(s / 86400); return d === 1 ? 'gestern' : `vor ${d} Tagen`;
  }

  let st = { me: null, partner: null, partnerName: 'Schatz', partnerAt: null, partnerNote: '', meAt: null, meNote: '' };

  function mount() {
    const card = document.querySelector('.st-mood'); if (!card) return;
    let c = $('stCat');
    if (!c) {
      c = document.createElement('span'); c.id = 'stCat'; c.className = 'st-cat'; c.innerHTML = '<img alt="" width="64" height="64">'; card.prepend(c);
    }
    const im = c.querySelector('img');
    // ohne Wert: das neutrale Katzengesicht (Standard-Asset), mit Wert: die Stimmungskatze
    if (st.partner == null) { im.src = '/assets/cats/mood-cat.webp'; im.classList.remove('is-mood'); }
    else { im.src = img(st.partner); im.classList.add('is-mood'); }
    c.title = st.partner == null ? st.partnerName : `${st.partnerName}: ${label(st.partner)}`;
    const name = $('stMoodName'), sub = $('stMoodSub');
    if (name) name.textContent = (st.partnerName || 'Schatz') + (st.partner == null ? ' …' : '');
    if (sub) sub.textContent = st.partner == null ? 'Noch keine Angabe' : `${label(st.partner)} · ${st.partner} % · ${ago(st.partnerAt)}`;
    sub && (sub.title = st.partnerNote || '');
    // große Herz-Mitte bleibt der Liebeszähler; die Stimmung hat ihren eigenen Platz in der Karte
  }

  function openSheet() {
    document.querySelector('.cat-ov')?.remove();
    let val = st.me == null ? 50 : st.me, touched = st.me != null;
    const ov = document.createElement('div'); ov.className = 'cat-ov';
    ov.innerHTML = `<div class="cat-sh" role="dialog" aria-modal="true" aria-label="Wie geht es dir?">
      <h3>Wie geht es dir?</h3>
      <div class="km-cat"><img id="kmPrev" alt="" width="200" height="200"></div>
      <div class="km-big"><b id="kmVal"></b><span id="kmLbl"></span></div>
      <input type="range" id="kmRange" min="0" max="100" step="1" value="${val}" aria-label="Stimmung in Prozent">
      <textarea id="kmNote" maxlength="140" rows="2" placeholder="Nachricht (optional)">${esc(st.meNote)}</textarea>
      <small class="km-last">${st.meAt ? 'Zuletzt aktualisiert: ' + ago(st.meAt) : 'Noch keine Stimmung angegeben'}</small>
      <div class="km-btns"><button type="button" class="km-cancel" id="kmCancel">Abbrechen</button><button type="button" class="cat-save" id="kmSave">Speichern</button></div>
      <button type="button" class="km-ask" id="kmAsk">${esc(st.partnerName || 'Schatz')} fragen, wie es ihr/ihm geht</button>
    </div>`;
    const paint = () => {
      const r = ov.querySelector('#kmRange'); r.style.setProperty('--rv', val + '%');
      ov.querySelector('#kmVal').textContent = val + ' %';
      ov.querySelector('#kmLbl').textContent = label(val);
      const im = ov.querySelector('#kmPrev'), src = img(val);
      if (!im.src.endsWith(src)) im.src = src;
    };
    ov.addEventListener('input', e => { if (e.target.id === 'kmRange') { val = +e.target.value; touched = true; paint(); } });
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.id === 'kmCancel') return ov.remove();
      if (e.target.id === 'kmAsk') {
        e.target.disabled = true;
        try { await pb.send('/api/mood/ask', { method: 'POST' }); e.target.textContent = 'Gefragt 💗'; }
        catch (_) { e.target.disabled = false; e.target.textContent = 'Ging nicht – nochmal?'; }
        return;
      }
      if (e.target.id === 'kmSave') {
        e.target.disabled = true;
        try {
          const note = ov.querySelector('#kmNote').value.trim().slice(0, 140);
          await pb.collection('moods').create({ user: me().id, value: Math.round(val), katze: -1, note });
          await window.WIR_MOODS?.reload();
          ov.remove();
        } catch (err) { e.target.disabled = false; e.target.textContent = 'Ging nicht – nochmal?'; }
      }
    });
    document.body.appendChild(ov); paint();
    ov.querySelector('#kmRange').focus({ preventScroll: true });
  }

  $('askMood')?.addEventListener('click', e => { e.stopPropagation(); openSheet(); });
  document.addEventListener('wir:mood', e => { st = Object.assign(st, e.detail || {}); mount(); });
  document.addEventListener('wir:show', e => { if (e.detail === 's-home') mount(); });
  mount();
})();

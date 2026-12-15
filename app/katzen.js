// Automatische Partnerkatzen: Daniel schwarz, Ida weiß, Gesicht nach Prozentwert.
(() => {
  const P = window.WIR_PIXEL, pb = window.WIR_PB;
  if (!P || !pb) return;
  const $ = id => document.getElementById(id);
  const me = () => pb.authStore.record || pb.authStore.model;
  // Alte manuelle Auswahl bleibt im Datenschema kompatibel, wird aber nicht mehr benutzt.
  window.WIR_KATZE = { get: () => -1 };
  let st = { me: null, partner: null, partnerName: 'Schatz' };
  const isIda = name => /(^|\s)ida(\s|$)/i.test(String(name||'').trim());
  const ownColor = () => isIda(me()?.name) || /daniel|pingu/i.test(st.partnerName) ? 'white' : 'black';
  const partnerColor = () => ownColor()==='black'?'white':'black';

  function mount() {
    const own = $('wzCatMe'), other = $('wzCatPartner');
    if (own) own.src = P.cat(st.me, ownColor());
    if (other) other.src = P.cat(st.partner, partnerColor());
    if ($('wzNames')) $('wzNames').textContent = (me()?.name || 'Du') + ' ♡ ' + (st.partnerName || 'Schatz');
    if ($('wzDays')) $('wzDays').textContent = $('dayCount')?.textContent || '–';
    if ($('wzLove')) $('wzLove').textContent = $('loveTotal')?.textContent || '–';
    const card = document.querySelector('.st-mood'); if (!card) return;
    let c = $('stCat');
    if (!c) {
      c = document.createElement('span'); c.id = 'stCat'; c.className = 'st-cat'; c.innerHTML = '<img alt="">'; card.prepend(c);
      card.classList.add('st-click'); card.setAttribute('role', 'button'); card.tabIndex = 0;
      card.addEventListener('click', e => { if (e.target.closest('#askMood')) return; openSheet(); });
      card.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('#askMood')) { e.preventDefault(); openSheet(); } });
    }
    const img = c.querySelector('img');
    img.src = P.cat(st.partner, partnerColor()); c.title = st.partnerName + (st.partner == null ? '' : ': ' + st.partner + ' %');
  }

  function openSheet() {
    document.querySelector('.cat-ov')?.remove();
    let val = st.me == null ? 50 : st.me;
    const ov = document.createElement('div'); ov.className = 'cat-ov';
    ov.innerHTML = `<div class="cat-sh"><h3>Deine Stimmung</h3>
      <div class="km-me"><img id="kmPrev" alt=""><div><b id="kmVal"></b><input type="range" id="kmRange" min="0" max="100" value="${val}"></div></div>
      <button type="button" class="cat-save" id="kmSave">Speichern</button>
      <div class="km-other"><img alt="" src="${P.cat(st.partner, partnerColor())}"><span><b>${(st.partnerName || 'Schatz').replace(/[<>&]/g, '')}</b>${st.partner == null ? '' : ': ' + st.partner + ' %'}<small>Nur ansehen – das kann nur sie/er selbst ändern.</small></span></div></div>`;
    const paint = () => {
      ov.querySelector('#kmVal').textContent = val + ' %';
      ov.querySelector('#kmPrev').src = P.cat(val, ownColor());
    };
    ov.addEventListener('input', e => { if (e.target.id === 'kmRange') { val = +e.target.value; paint(); } });
    ov.addEventListener('click', async e => {
      if (e.target === ov) return ov.remove();
      if (e.target.id === 'kmSave') {
        e.target.disabled = true;
        try {
          await pb.collection('moods').create({ user: me().id, value: Math.round(val), katze: -1 });
          await window.WIR_MOODS?.reload();
          ov.remove();
        } catch (err) { e.target.disabled = false; e.target.textContent = 'Ging nicht – nochmal?'; }
      }
    });
    document.body.appendChild(ov); paint();
  }
  document.addEventListener('wir:mood', e => { st = Object.assign(st, e.detail || {}); mount(); });
  document.addEventListener('wir:show', e => { if (e.detail === 's-home' || e.detail === 's-wir') mount(); });
  for (const id of ['dayCount','loveTotal']) {
    const source = $(id);
    if (source) new MutationObserver(mount).observe(source,{childList:true,characterData:true,subtree:true});
  }
  mount();
})();

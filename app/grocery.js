// Einkaufsliste wie Bring: bunte Kacheln nach Kategorien. Antippen im Katalog = auf die Liste, Antippen auf der Liste =
// gekauft (wandert zu „Zuletzt verwendet“, von dort mit einem Tipp wieder drauf). Zeile antippen = Menge, Packung, Preis, Bild ändern.
// Bilder: passend zum Namen von der deutschen Wikipedia (Seitenbilder, nur Anzeige), sonst das Emoji. Schnell eintippen: „4x Skyr 1000g 2,40€“.
// Mehrere Listen, eigene Artikel, Suche mit Vorschlägen, Live-Sync (Realtime). Push an die andere Person bündelt der Server.
(() => {
  const pb = window.WIR_PB;
  const $ = id => document.getElementById(id);
  const myId = () => (pb.authStore.record || pb.authStore.model)?.id;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Katalog + Vergleich aus app/lib/grocery-catalog.js (gemeinsam mit wir-home)
  const { CATS, CATALOG, norm } = window.WIR_GROCERY;
  const catOf = k => CATS.find(c => c[0] === k) || CATS[CATS.length - 1];

  // ---------- Zahlen ----------
  const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const numF = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
  const qtyOf = it => it.qty > 0 ? it.qty : 1;
  const sumOf = it => it.price > 0 ? Math.round(qtyOf(it) * it.price * 100) / 100 : 0;
  const metaOf = it => [qtyOf(it) !== 1 ? numF.format(qtyOf(it)) + '×' : '', it.spec || ''].filter(Boolean).join(' ');

  // „4x Skyr 1000g 2,40€“ -> Name, Menge, Packung, Preis
  function parseQuick(raw) {
    let t = ' ' + String(raw || '').trim() + ' ', qty = 0, spec = '', price = 0, m;
    if ((m = t.match(/^\s*(\d+(?:[.,]\d+)?)\s*(?:x|×|mal)\s+/i)) || (m = t.match(/^\s*(\d{1,3})\s+(?=\D)/))) { qty = num(m[1]); t = t.slice(m[0].length); }
    if ((m = t.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euro|eur)(?![a-zäöü])/i))) { price = num(m[1]); t = t.replace(m[0], ' '); }
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|stk|stück|pck|packung(?:en)?)(?![a-zäöü])/i))) { spec = (m[1].replace('.', ',') + ' ' + m[2]).slice(0, 40); t = t.replace(m[0], ' '); }
    return { name: t.replace(/\s+/g, ' ').trim() || String(raw || '').trim(), qty, spec, price };
  }

  // ---------- Bilder (Wikipedia, im Gerät gemerkt) ----------
  const IMG_KEY = 'wir-gr-img2', IMG_OK = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/[^\s"'<>]+$/;
  let imgCache = {};
  try { imgCache = JSON.parse(localStorage.getItem(IMG_KEY) || '{}') || {}; } catch (_) {}
  let imgSave = 0, imgBusy = 0; const imgQueue = [];
  const saveImgCache = () => { clearTimeout(imgSave); imgSave = setTimeout(() => { try { localStorage.setItem(IMG_KEY, JSON.stringify(imgCache)); } catch (_) { imgCache = {}; } }, 800); };
  const cachedImgs = name => imgCache[norm(name)]?.u || [];
  function lookup(name) {
    const key = norm(name), c = imgCache[key];
    if (!key) return Promise.resolve([]);
    if (c && (c.u.length || Date.now() - c.t < 7 * 864e5)) return Promise.resolve(c.u);
    return new Promise(res => { imgQueue.push({ name, key, res }); pump(); });
  }
  function pump() {
    while (imgBusy < 3 && imgQueue.length) {
      const j = imgQueue.shift(); imgBusy++;
      const q = j.name.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
      const url = 'https://de.wikipedia.org/w/api.php?action=query&generator=search&gsrnamespace=0&gsrlimit=8&prop=pageimages&piprop=thumbnail&pithumbsize=200&pilimit=8&format=json&origin=*&gsrsearch=' + encodeURIComponent(q);
      fetch(url).then(r => r.json()).then(d => {
        const pages = Object.values(d?.query?.pages || {}).sort((a, b) => a.index - b.index);
        const u = pages.map(p => (p.thumbnail?.source || '').split('?')[0]).filter(x => x && IMG_OK.test(x) && !/\.svg/i.test(x)).slice(0, 6);
        imgCache[j.key] = { u, t: Date.now() }; saveImgCache(); j.res(u);
      }).catch(() => j.res([])).finally(() => { imgBusy--; pump(); });
    }
  }
  // Emoji-Kachel; sobald ein Bild da ist, legt es sich darüber
  function vis(item) {
    const [, , cEmoji] = catOf(item.cat);
    const s = el('span', 'gr-emoji', item.emoji || cEmoji);
    const show = u => {
      if (!u) return;
      const i = new Image(); i.alt = ''; i.decoding = 'async'; i.referrerPolicy = 'no-referrer';
      i.onload = () => s.append(i); i.src = u;
    };
    if (item.img && IMG_OK.test(item.img)) show(item.img);
    else { const c = cachedImgs(item.name); if (c.length) show(c[0]); else lookup(item.name).then(u => show(u[0])); }
    return s;
  }

  let lists = [], listId = '', entries = [], custom = [], started = false, openCats = new Set();
  try { listId = localStorage.getItem('wir-grocery-list') || ''; } catch (_) {}

  async function load() {
    [lists, custom] = await Promise.all([
      pb.collection('grocery_lists').getFullList({ sort: 'order,created' }),
      pb.collection('grocery_custom').getFullList({ sort: 'name' }),
    ]);
    if (!lists.find(l => l.id === listId)) listId = lists[0]?.id || '';
    entries = listId ? await pb.collection('grocery_entries').getFullList({ filter: pb.filter('list = {:l}', { l: listId }), sort: '-updated' }) : [];
    render();
    homeTile();
  }

  // ======================================================================
  // Anzeige
  // ======================================================================
  function tile(item, opts = {}) {
    const b = el('button', 'gr-tile cat-' + (item.cat || 'sonst') + (opts.cls ? ' ' + opts.cls : ''));
    b.type = 'button';
    b.append(vis(item), el('b', '', item.name));
    if (metaOf(item)) b.append(el('small', '', metaOf(item)));
    return b;
  }

  function render() {
    const page = $('s-grocery');
    if (!page) return;
    // Listen
    $('grLists').replaceChildren(...lists.map(l => {
      const b = el('button', 'chip-btn' + (l.id === listId ? ' on' : ''), `${l.emoji || '🛒'} ${l.name}`);
      b.type = 'button';
      b.addEventListener('click', () => { listId = l.id; try { localStorage.setItem('wir-grocery-list', listId); } catch (_) {} load(); });
      return b;
    }), (() => { const b = el('button', 'chip-btn add', '➕ Liste'); b.type = 'button'; b.addEventListener('click', newList); return b; })());
    const cur = lists.find(l => l.id === listId);
    $('grListTools').hidden = !cur || lists.length < 2 && cur?.name === 'Einkauf';
    // Auf der Liste – nach Kategorien
    const open = entries.filter(e => !e.done);
    const box = $('grOpen');
    box.replaceChildren();
    if (!open.length) box.append(el('div', 'empty-note', 'Leer 🛒'));
    for (const [k, name, emoji] of CATS) {
      const items = open.filter(e => (e.cat || 'sonst') === k);
      if (!items.length) continue;
      box.append(el('div', 'gr-cat', `${emoji} ${name}`));
      const g = el('div', 'gr-rows');
      for (const it of items) g.append(row(it));
      box.append(g);
    }
    const priced = open.filter(e => e.price > 0), total = priced.reduce((a, e) => a + sumOf(e), 0);
    const sum = $('grSum');
    sum.hidden = !priced.length;
    if (priced.length) sum.replaceChildren(el('span', '', 'Geschätzt'), el('b', '', eur.format(total)), ...(open.length > priced.length ? [el('small', '', `${open.length - priced.length} ohne Preis`)] : []));
    $('grOpenCount').textContent = open.length ? `${open.length} ${open.length === 1 ? 'Sache' : 'Sachen'}` : '';
    // Zuletzt verwendet
    const recent = entries.filter(e => e.done).slice(0, 18);
    $('grRecentWrap').hidden = !recent.length;
    $('grRecent').replaceChildren(...recent.map(it => { const t = tile(it, { cls: 'recent' }); t.addEventListener('click', () => setDone(it, false)); return t; }));
    renderCatalog();
  }

  function row(it) {
    const r = el('div', 'gr-row cat-' + (it.cat || 'sonst'));
    const ck = el('button', 'gr-check'); ck.type = 'button'; ck.setAttribute('aria-label', 'Gekauft');
    ck.addEventListener('click', () => setDone(it, true));
    const main = el('button', 'gr-main'); main.type = 'button';
    const meta = [metaOf(it), it.price > 0 ? eur.format(it.price) + (qtyOf(it) !== 1 ? ' je Stück' : '') : ''].filter(Boolean).join(' · ');
    const txt = el('span', 'gr-txt'); txt.append(el('b', '', it.name)); if (meta) txt.append(el('small', '', meta));
    main.append(vis(it), txt);
    if (sumOf(it) && qtyOf(it) !== 1) main.append(el('span', 'gr-rsum', eur.format(sumOf(it))));
    main.addEventListener('click', () => openEdit(it));
    r.append(ck, main);
    return r;
  }

  function renderCatalog() {
    const P = parseQuick($('grSearch').value), q = norm(P.name);
    const extra = { qty: P.qty, spec: P.spec, price: P.price };
    const onList = new Set(entries.filter(e => !e.done).map(e => norm(e.name)));
    const all = [...custom.map(c => ({ cat: c.cat || 'sonst', emoji: c.emoji, name: c.name, own: true })), ...CATALOG];
    const box = $('grCatalog');
    box.replaceChildren();
    if (q) {
      const hits = !q ? [] : all.filter(i => norm(i.name).includes(q)).sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q)).slice(0, 24);
      const g = el('div', 'gr-grid');
      for (const it of hits) { const t = tile(it, { cls: onList.has(norm(it.name)) ? 'added' : '' }); t.addEventListener('click', () => add(it, extra)); g.append(t); }
      if (q && !hits.some(h => norm(h.name) === q)) {
        const own = el('button', 'gr-tile new', '');
        own.type = 'button';
        const ownMeta = [P.qty ? numF.format(P.qty) + '×' : '', P.spec, P.price ? eur.format(P.price) : ''].filter(Boolean).join(' ');
        own.append(vis({ name: P.name, cat: 'sonst', emoji: '➕' }), el('b', '', P.name), el('small', '', ownMeta || 'eigener Artikel'));
        own.addEventListener('click', () => addCustom(P.name, extra));
        g.prepend(own);
      }
      box.append(g);
      return;
    }
    for (const [k, name, emoji] of CATS) {
      const items = all.filter(i => i.cat === k);
      if (!items.length) continue;
      const head = el('button', 'gr-cat toggle', `${openCats.has(k) ? '▾' : '▸'} ${emoji} ${name}`);
      head.type = 'button';
      head.addEventListener('click', () => { openCats.has(k) ? openCats.delete(k) : openCats.add(k); renderCatalog(); });
      box.append(head);
      if (!openCats.has(k)) continue;
      const g = el('div', 'gr-grid');
      for (const it of items) { const t = tile(it, { cls: onList.has(norm(it.name)) ? 'added' : '' }); t.addEventListener('click', () => add(it)); g.append(t); }
      box.append(g);
    }
  }
  $('grSearch').addEventListener('input', renderCatalog);
  $('grSearch').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const first = $('grCatalog').querySelector('.gr-tile:not(.new)') || $('grCatalog').querySelector('.gr-tile.new');
    first?.click();
  });

  // ======================================================================
  // Aktionen
  // ======================================================================
  async function add(it, x = {}) {
    if (!listId) return;
    const name = it.name;
    const existing = entries.find(e => norm(e.name) === norm(name));
    const det = {};
    if (x.qty) det.qty = Math.min(x.qty, 9999);
    if (x.spec) det.spec = x.spec;
    if (x.price) det.price = Math.min(x.price, 99999);
    try {
      if (existing && !existing.done) {
        // schon auf der Liste: nochmal antippen = eine mehr (oder die eingetippte Menge)
        await pb.collection('grocery_entries').update(existing.id, { ...det, qty: x.qty ? det.qty : Math.min(qtyOf(existing) + 1, 9999) });
        $('grSearch').value = ''; pop(); await load(); return;
      }
      if (existing) await pb.collection('grocery_entries').update(existing.id, { done: false, ...det });
      else await pb.collection('grocery_entries').create({ list: listId, name, emoji: it.emoji || '', cat: it.cat || 'sonst', author: myId(), qty: 1, ...det });
      $('grSearch').value = '';
      pop();
      await load();
    } catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
  }
  async function addCustom(name, x) {
    if (!name) return;
    try {
      await pb.collection('grocery_custom').create({ name: name.slice(0, 60), emoji: '', cat: 'sonst', author: myId() });
      await add({ name: name.slice(0, 60), cat: 'sonst', emoji: '' }, x);
    } catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
  }
  async function setDone(it, done) {
    it.done = done; render();
    try { await pb.collection('grocery_entries').update(it.id, { done }); } catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
    load();
  }
  // ---------- Bearbeiten: Menge, Packung, Preis, Bild ----------
  let ed = null;
  const edImgNow = () => ed.img || cachedImgs($('grEdName').value)[0] || '';
  function edDraw() {
    const b = $('grEdImg'), u = edImgNow();
    b.replaceChildren(el('span', '', ed.it.emoji || catOf(ed.it.cat)[2]));
    if (u) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => b.append(i); i.src = u; }
    const q = num($('grEdQty').value) || 1, p = num($('grEdPrice').value);
    $('grEdTotal').textContent = p ? `${numF.format(q)} × ${eur.format(p)} = ${eur.format(Math.round(q * p * 100) / 100)}` : '';
  }
  function openEdit(it) {
    ed = { it, img: it.img && IMG_OK.test(it.img) ? it.img : '', moved: false };
    $('grEdName').value = it.name;
    $('grEdQty').value = it.qty > 0 ? numF.format(it.qty) : '';
    $('grEdSpec').value = it.spec || '';
    $('grEdPrice').value = it.price > 0 ? String(it.price).replace('.', ',') : '';
    edDraw();
    lookup(it.name).then(() => { if (ed?.it === it) edDraw(); });
    UI.sheet('grEditSheet');
  }
  async function nextImg() {
    if (!ed) return;
    const u = await lookup($('grEdName').value);
    if (!u.length) return;
    ed.img = u[(u.indexOf(edImgNow()) + 1) % u.length]; ed.moved = true; edDraw();
  }
  $('grEdImg').addEventListener('click', nextImg);
  $('grEdNext').addEventListener('click', nextImg);
  for (const id of ['grEdQty', 'grEdPrice']) $(id).addEventListener('input', () => ed && edDraw());
  $('grEdName').addEventListener('change', () => { if (!ed) return; if (!ed.moved) ed.img = ''; lookup($('grEdName').value).then(edDraw); edDraw(); });
  $('grEdSave').addEventListener('click', async () => {
    if (!ed) return;
    const it = ed.it, patch = {
      name: $('grEdName').value.trim().slice(0, 60) || it.name,
      qty: Math.min(num($('grEdQty').value), 9999),
      spec: $('grEdSpec').value.trim().slice(0, 40),
      price: Math.min(Math.round(num($('grEdPrice').value) * 100) / 100, 99999),
    };
    if (ed.moved && ed.img.length <= 500) patch.img = ed.img;
    try { await pb.collection('grocery_entries').update(it.id, patch); UI.sheet('grEditSheet', false); await load(); }
    catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
  });
  $('grEdDel').addEventListener('click', async () => {
    if (!ed) return;
    try { await pb.collection('grocery_entries').delete(ed.it.id); UI.sheet('grEditSheet', false); await load(); }
    catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
  });
  async function newList() {
    const n = prompt('Name der neuen Liste (z. B. Drogerie):');
    if (!n || !n.trim()) return;
    try {
      const l = await pb.collection('grocery_lists').create({ name: n.trim().slice(0, 40), emoji: '📝', order: lists.length, author: myId() });
      listId = l.id; try { localStorage.setItem('wir-grocery-list', listId); } catch (_) {}
      await load();
    } catch (err) { alert('Ging nicht: ' + UI.errText(err)); }
  }
  $('grRename').addEventListener('click', async () => {
    const cur = lists.find(l => l.id === listId); if (!cur) return;
    const n = prompt('Neuer Name:', cur.name); if (!n || !n.trim()) return;
    await pb.collection('grocery_lists').update(cur.id, { name: n.trim().slice(0, 40) }).catch(err => alert(UI.errText(err)));
    load();
  });
  $('grDelete').addEventListener('click', async () => {
    const cur = lists.find(l => l.id === listId); if (!cur || lists.length < 2) { alert('Die letzte Liste bleibt 💗'); return; }
    if (!confirm(`Liste „${cur.name}“ mit allen Artikeln löschen?`)) return;
    await pb.collection('grocery_lists').delete(cur.id).catch(err => alert(UI.errText(err)));
    listId = ''; load();
  });
  $('grClear').addEventListener('click', async () => {
    const done = entries.filter(e => e.done);
    if (!done.length || !confirm('„Zuletzt verwendet“ leeren?')) return;
    await Promise.all(done.map(e => pb.collection('grocery_entries').delete(e.id))).catch(() => {});
    load();
  });
  function pop() { const r = $('grOpen').getBoundingClientRect(); UI.burst(r.left + r.width / 2, r.top + 30, 8); }

  // Kachel auf Start
  function homeTile() {
    const n = entries.filter(e => !e.done).length;
    if ($('homeGroceryInfo')) $('homeGroceryInfo').textContent = n ? String(n) : '';
  }

  document.addEventListener('wir:show', e => { if (started && e.detail === 's-grocery') { $('grSearch').value = ''; load().catch(console.error); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && started) load().catch(console.error); });
  document.addEventListener('wir:started', () => {
    started = true;
    load().catch(console.error);
    let t = 0;
    const re = () => { clearTimeout(t); t = setTimeout(() => load().catch(console.error), 300); };
    for (const c of ['grocery_entries', 'grocery_lists', 'grocery_custom']) pb.collection(c).subscribe('*', re).catch(console.error);
  });
})();

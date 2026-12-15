// Erinnerungsbuch: auf schmalen Geräten eine Seite, ab Tablet eine Doppelseite.
// Die vorhandene Galerie liefert Reihenfolge, Ordner und geschützte Fotos.
window.WIR_ALBUM = ({pb, getUrl, choose, open}) => {
  const $ = id => document.getElementById(id);
  const host = $('s-memories'), book = $('abBook');
  const wide = matchMedia('(min-width: 720px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (name, cls, text) => {
    const node = document.createElement(name);
    node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  let showFirst = false;
  let photos = [], folder = '', page = -1, edit = false, grid = false, flipping = false;
  const step = () => wide.matches ? 2 : 1;
  const last = () => photos.length ? Math.floor((photos.length - 1) / step()) * step() : -1;
  const drafts = new Map();
  const status = text => { $('abStatus').textContent = text; };

  // Pro Foto höchstens ein Schreibvorgang gleichzeitig, auch beim schnellen Weiterblättern.
  async function save(id) {
    const draft = drafts.get(id);
    if (!draft || draft.busy) return;
    clearTimeout(draft.timer);
    draft.busy = true;
    const value = draft.value.trim();
    try {
      const row = await pb.collection('photos').update(id, { album_note: value });
      if (row.album_note !== value) throw Error('Notiz konnte nicht bestätigt werden');
      const local = photos.find(p => p.id === id);
      if (local) local.album_note = value;
      draft.busy = false;
      if (draft.value.trim() !== value) return save(id);
      drafts.delete(id);
      if (!drafts.size) status(edit ? 'Gespeichert ✓' : '');
    } catch (err) {
      draft.busy = false;
      status('Notiz nicht gespeichert. ');
      const retry = make('button', 'ab-retry', 'Erneut versuchen');
      retry.onclick = () => drafts.forEach((v,key) => save(key));
      $('abStatus').append(retry);
    }
  }
  function flush() { drafts.forEach((v,id) => save(id)); }
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  function cover() {
    const b = make('button','ab-cover');
    b.type = 'button';
    b.setAttribute('aria-label','Fotoalbum aufschlagen');
    const name = $('abFolder').selectedOptions[0]?.textContent;
    b.append(make('span','ab-stamp','♡'),make('strong','',folder ? name : 'Unsere Erinnerungen'));
    if (photos.length) {
      const img = make('img','ab-coverpic');
      img.alt = '';
      img.src = '/advent/heartcat.png';
      b.append(img);
    }
    b.append(make('span','ab-open',photos.length ? 'Album öffnen  ›' : 'Noch keine Fotos'));
    b.disabled = !photos.length;
    return b;
  }

  function sheet(i, left) {
    const r = photos[i], leaf = make('article','ab-leaf'+(left?' ab-left':''));
    if (!r) { leaf.append(make('span','ab-end','♡')); return leaf; }
    const pic = make('button','ab-photo');
    pic.type = 'button';
    pic.setAttribute('aria-label', 'Foto '+(i+1)+' vergrößern');
    const img = make('img','');
    img.src = getUrl(r);
    img.alt = r.caption || 'Erinnerung '+(i+1);
    img.draggable = false;
    pic.append(img);
    pic.onclick = () => { if (!flipping) open(r,edit).catch(()=>status('Bild gerade nicht verfügbar.')); };
    leaf.append(pic);
    if (r.caption) leaf.append(make('div','ab-caption',r.caption));
    const value = drafts.get(r.id)?.value ?? r.album_note ?? '';
    if (edit) {
      const field = make('textarea','ab-note');
      field.setAttribute('aria-label','Gemeinsame Notiz zu Foto '+(i+1));
      field.maxLength = 500;
      field.rows = 3;
      field.placeholder = 'Eine Erinnerung dazu …';
      field.value = value;
      field.oninput = () => {
        const draft = drafts.get(r.id) || {};
        clearTimeout(draft.timer);
        draft.value = field.value;
        drafts.set(r.id,draft);
        status('Speichern …');
        draft.timer = setTimeout(()=>save(r.id),750);
      };
      field.onblur = () => save(r.id);
      leaf.append(field);
    } else leaf.append(make('div','ab-note',value));
    const num = make('span','ab-num',i+1);
    leaf.append(num);
    return leaf;
  }
  function draw() {
    page = Math.min(page,last());
    book.classList.toggle('ab-shut',page<0);
    if (page<0) book.replaceChildren(cover());
    else if (wide.matches) book.replaceChildren(sheet(page,true),sheet(page+1,false));
    else book.replaceChildren(sheet(page,false));
    $('abPrev').disabled = page<0;
    $('abNext').disabled = page>=last();
    $('abPage').textContent = page<0 ? photos.length+' '+(photos.length===1?'Foto':'Fotos') :
      (page+1)+(wide.matches&&photos[page+1]?' – '+(page+2):'')+' / '+photos.length;
    $('abPage').setAttribute('aria-label',page<0?'Album öffnen':'Zum Einband');
    $('abPage').disabled = !photos.length;
  }

  async function turn(dir) {
    if (flipping || grid || (dir<0?page<0:page>=last())) return;
    document.activeElement?.blur();
    const before = page;
    const forward = dir>0;
    const old = [...book.children];
    const oldRect = book.getBoundingClientRect();
    page = page<0 ? 0 : Math.max(-1,page+dir*step());
    draw();
    if (reduced.matches || !book.animate) return;
    flipping = true;
    const spread = wide.matches && before>=0 && page>=0;
    const current = [...book.children];
    // Beim Aufschlagen des Einbands wächst das Buch erst in die Doppelseite.
    if (wide.matches && !spread) {
      const now = book.getBoundingClientRect();
      const lid = forward ? old[0] : current[0];
      if (forward) book.append(lid);
      lid.style.zIndex = '5';
      lid.style.width = (forward ? oldRect.width : now.width) + 'px';
      lid.style.transformOrigin = 'left center';
      const shift = Math.max(oldRect.width,now.width) / 2 - Math.min(oldRect.width,now.width) / 2;
      try {
        await lid.animate([
          {transform:'translateX('+(forward?shift:0)+'px) rotateY(0deg)'},
          {transform:'translateX('+(forward?shift:0)+'px) rotateY(-100deg)'}
        ],{duration:540,direction:forward?'normal':'reverse',easing:'ease-in-out'}).finished;
      } finally { flipping=false; draw(); }
      return;
    }
    const leaf = forward ? old.at(-1) : current.at(-1);
    const back = forward ? current[0] : old[0];
    const fixed = spread && (forward ? old[0] : current[0]);
    const under = forward ? current.at(-1) : old.at(-1);
    // Der Falz bleibt fest. Auf der Rückseite erscheint die nächste linke Buchseite.
    if (!forward) book.append(under);
    if (fixed) book.append(fixed);
    const flip = make('div','ab-flip');
    flip.setAttribute('aria-hidden','true');
    flip.inert = true;
    leaf.classList.add('ab-front');
    flip.append(leaf);
    if (spread) { back.classList.add('ab-back'); flip.append(back); }
    book.append(flip);
    const angle = spread ? -180 : -108;
    const duration = spread ? 740 : 610;
    // Filter auf den Flächen lassen den 3D-Raum der Bindung intakt.
    for (const side of flip.children) side.animate(
      {filter:['brightness(1)','brightness(.8)','brightness(1)']},{duration});
    const frames = [
      {transform:'rotateY(0deg)'},
      {transform:'rotateY(-77deg)',offset:spread ? .46 : .73},
      {transform:'rotateY('+angle+'deg)'}
    ];
    try {
      await flip.animate(frames,{duration,direction:forward?'normal':'reverse',easing:'cubic-bezier(.36,.03,.24,1)'}).finished;
    } catch (_) { /* Navigation während der Animation */ }
    finally { flipping=false; draw(); }
  }

  function mode(on, raster=false) {
    flush();
    edit=on;
    grid=on&&raster;
    if (!grid && host.classList.contains('sw-mode')) host.querySelector('[data-m=gal]')?.click();
    host.classList.toggle('ab-edit',edit);
    host.classList.toggle('ab-grid',grid);
    $('abEdit').setAttribute('aria-pressed',String(edit));
    $('abEdit').setAttribute('aria-label',edit?'Bearbeitung beenden':'Bearbeitungsmodus');
    $('abGrid').hidden=!edit;
    $('abGrid').textContent=grid?'Buch':'Raster';
    if (!drafts.size) status('');
    if (edit && page<0 && photos.length) page=0;
    draw();
  }
  $('abEdit').onclick=()=>mode(!edit);
  $('abGrid').onclick=()=>mode(true,!grid);
  $('abFolder').onchange=e=>{ flush(); choose(e.target.value); };
  $('abPrev').onclick=()=>turn(-1);
  $('abNext').onclick=()=>turn(1);
  $('abPage').onclick=()=>{ if (page<0) turn(1); else if(!flipping){flush();page=-1;draw();} };
  let down, ignoreClick = 0;
  book.addEventListener('pointerdown',e=>{
    down=e.isPrimary && !e.target.closest('textarea') ? [e.clientX,e.clientY] : null;
  });
  book.addEventListener('pointercancel',()=>{down=null;});
  book.addEventListener('pointerup',e=>{
    if(!down)return;
    const dx=e.clientX-down[0],dy=e.clientY-down[1];
    down=null;
    if(Math.abs(dx)>38 && Math.abs(dx)>1.3*Math.abs(dy)){
      ignoreClick = performance.now() + 350;
      turn(dx<0?1:-1);
    }
  });
  book.addEventListener('click',e=>{
    if(flipping || performance.now()<ignoreClick){e.preventDefault();e.stopPropagation();return;}
    if(e.target.closest('textarea'))return;
    if(page<0){turn(1);return;}
    const r=book.getBoundingClientRect(), x=e.clientX-r.left;
    if(e.detail && (x<37||x>r.width-37)){
      e.stopPropagation();
      turn(x<37?-1:1);
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(!host.classList.contains('active')||grid||e.target.closest('textarea,input,select')||document.querySelector('.sheet-wrap.open,.lightbox.show'))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(e.key==='ArrowRight'?1:-1);
  });
  wide.onchange=()=>{if(page>=0)page-=page%step();draw();};
  document.addEventListener('wir:show',e=>{
    if(e.detail!=='s-memories'&&edit)mode(false);
    if(e.detail==='s-memories')draw();
  });
  return {
    editing:()=>edit,
    first:()=>{showFirst=true;},
    update(list,folders,id){
      const current=photos[page]?.id;
      if(showFirst){page=0;showFirst=false;}
      else if(folder!==id)page=-1;
      else if(current){
        const index=list.findIndex(r=>r.id===current);
        if(index>=0)page=index-index%step();
      }
      photos=list;
      folder=id;
      $('abFolder').replaceChildren(new Option('Alle Fotos',''),...folders.map(f=>new Option(f.name,f.id)));
      $('abFolder').value=id;
      if(!flipping && !book.querySelector('textarea:focus'))draw();
    }
  };
};

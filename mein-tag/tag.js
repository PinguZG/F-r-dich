// Mein Tag – nur die statische Oberfläche darf im Offline-Cache landen.
(() => {
  const el = id => document.getElementById(id);
  const local = ['127.0.0.1','localhost'].includes(location.hostname);
  const pb = new PocketBase(local ? 'http://127.0.0.1:18092' : 'https://wir.geep-flops.ts.net');
  const users = pb.collection('users');
  const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
  const euros = n => (n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
  const short = row => row.day.slice(0,10).split('-').reverse().join('.');
  let money = [], busy = false;
  function dates(){
    document.querySelectorAll('[name=day]').forEach(input => input.value = today());
  }
  function logout(){
    pb.authStore.clear();
    location.reload();
  }
  el('logout').onclick = logout;
  pb.authStore.onChange(token => {
    if(!el('private').hidden && (!token || pb.authStore.record?.id !== owner)) location.reload();
  });
  let owner;
  async function run(action){
    if(busy) return;
    busy = true;
    el('status').textContent = 'Wird geladen …';
    el('private').inert = el('login').inert = true;
    try {
      await action();
      el('status').textContent = '';
    } catch(error) {
      if(error.status === 401 || error.status === 403 || el('private').hidden){
        el('private').hidden = true;
        el('login').hidden = false;
        el('logout').hidden = !pb.authStore.isValid;
        el('status').textContent = error.status === 0 ? 'Verbindung fehlgeschlagen.' : 'Anmeldung fehlgeschlagen oder kein Zugriff auf Mein Tag.';
      } else {
        el('status').textContent = 'Fehler beim Speichern oder Laden. Bitte aktualisieren und Eingaben prüfen.';
        await load().catch(()=>{});
      }
    } finally {
      busy = false;
      el('private').inert = el('login').inert = false;
    }
  }
  function list(id,rows,collection,format){
    const target = el(id);
    target.textContent = rows.length ? '' : 'Keine Einträge';
    for(const row of rows){
      const line = document.createElement('div');
      line.className = 'row';
      if(format){
        line.append(format(row));
      } else {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = row.done;
        box.onchange = () => run(async()=>{
          const done = box.checked;
          box.checked = row.done;
          await pb.collection(collection).update(row.id,{done});
          await load();
        });
        label.append(box,row.title || row.text);
        line.append(label);
      }
      if(collection !== 'home_todos'){
        const button = document.createElement('button');
        button.textContent = 'Löschen';
        button.onclick = () => {
          if(confirm('„'+row.title+'“ löschen?')) run(async()=>{
            await pb.collection(collection).delete(row.id);
            await load();
          });
        };
        line.append(button);
      }
      target.append(line);
    }
  }
  function finance(){
    const rows = money.filter(row=>row.day.startsWith(el('month').value || today().slice(0,7)));
    const total = kind => rows.reduce((sum,row)=>sum+(row.kind===kind ? row.cents : 0),0);
    el('balance').textContent = euros(total('in')-total('out'))+' Saldo';
    el('summary').textContent = euros(total('in'))+' Einnahmen · '+euros(total('out'))+' Ausgaben';
    list('ledger',rows,'tag_money',r=>short(r)+' · '+r.title+' · '+euros(r.kind==='in'?r.cents:-r.cents));
  }
  el('month').onchange = finance;
  async function load(){
    const [tasks,shared,ledger,training] = await Promise.all([
      pb.collection('tag_tasks').getFullList({sort:'done,-created'}),
      pb.collection('home_todos').getFullList({filter:'list="gemeinsam" && who!="i"',sort:'done,-created'}),
      pb.collection('tag_money').getFullList({sort:'-day'}),
      pb.collection('tag_training').getFullList({sort:'-day'})
    ]);
    const open = [...tasks,...shared].filter(t=>!t.done);
    document.querySelector('time').textContent = new Date().toLocaleDateString('de-DE',{dateStyle:'full',timeZone:'Europe/Berlin'});
    el('brief').textContent = open.length ? 'Offene Aufgaben: '+open.length+'. Als Nächstes: '+(open[0].title || open[0].text) : 'Keine offenen Aufgaben.';
    list('todo',tasks,'tag_tasks');
    list('shared',shared,'home_todos');
    list('history',training,'tag_training',r=>short(r)+' · '+r.title+' · '+r.sets+' × '+r.reps+' · '+(r.grams/1000).toLocaleString('de-DE')+' kg');
    money = ledger;
    finance();
  }
  for(const id of ['tasks','money','training']){
    const form = el(id);
    form.onsubmit = event=>{
      event.preventDefault();
      run(async()=>{
        const data = Object.fromEntries(new FormData(form));
        data.title = data.title.trim();
        if(data.day) data.day += ' 00:00:00.000Z';
        if(id==='money'){
          data.cents = Math.round(Number(data.amount)*100);
          delete data.amount;
        }
        if(id==='training'){
          data.grams = Math.round(Number(data.weight)*1000);
          data.sets = Number(data.sets);
          data.reps = Number(data.reps);
          delete data.weight;
        }
        await pb.collection('tag_'+id).create(data);
        if(id==='money') el('month').value = data.day.slice(0,7);
        form.reset();
        if(data.day) form.elements.day.value = today();
        await load();
      });
    };
  }
  async function enter(){
    const access = await pb.collection('tag_access').getFullList();
    if(!access.some(a=>a.owner===pb.authStore.record.id)){ pb.authStore.clear(); throw new Error('Zugriff verweigert'); }
    owner = pb.authStore.record.id;
    await load();
    el('login').hidden = true;
    el('private').hidden = el('logout').hidden = false;
  }
  el('auth').onsubmit = event=>{
    event.preventDefault();
    const form = event.target;
    run(async()=>{
      const {identity,password} = form.elements;
      const request = users.authWithPassword(identity.value.trim(),password.value);
      password.value = '';
      await request;
      await enter();
    });
  };
  dates();
  el('month').value = today().slice(0,7);
  el('refresh').onclick = ()=>run(load);
  if(pb.authStore.isValid) run(async()=>{ await users.authRefresh(); await enter(); });
  if(!local && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
})();

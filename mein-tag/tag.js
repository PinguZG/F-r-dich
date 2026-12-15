// Mein Tag – nur die statische Oberfläche darf im Offline-Cache landen.
(() => {
  const el = id => document.getElementById(id);
  const local = ['127.0.0.1','localhost'].includes(location.hostname);
  const pb = new PocketBase(local ? 'http://127.0.0.1:18092' : 'https://wir.geep-flops.ts.net');
  const users = pb.collection('users');
  const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
  const euros = n => (n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
  const short = row => row.day.slice(0,10).split('-').reverse().join('.');
  let statements = [], money = [], busy = false;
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
  // Live-Umsätze separat mit den vorhandenen Monatsdaten abgleichen.
  let bankTimer;
  async function bankRequest(action){
    const res = await fetch('/api/banking/'+action,{
      method:'POST',headers:{Authorization:pb.authStore.token},cache:'no-store'
    });
    if(!res.ok) throw Error('Bankdienst');
    return res.json();
  }
  el('connectBank').onclick = async()=>{
    const button = el('connectBank');
    button.disabled = true;
    try{
      const data = await bankRequest('start');
      location.assign(data.url);
    }catch{
      el('bankStatus').textContent = 'Freigabe konnte nicht gestartet werden. Bitte erneut anmelden und versuchen.';
      button.disabled = false;
    }
  };
  function renderUpdates(accounts){
    const target = el('bankUpdates');
    target.replaceChildren();
    const updates = [];
    for(const a of accounts){
      const label = ['CLAV','ITAV'].includes(a.kind)?' verfügbar':' gebucht';
      const line = node('div',a.name);
      line.className = 'row';
      line.append(node('b',a.balance===null?'Keine Saldoangabe':euros(a.balance)+label));
      target.append(line);
      const counts = new Map();
      for(const report of statements.filter(s=>s.name===a.name)){
        for(const entry of report.rows){
          const key = report.month+'-'+entry.day+'/'+entry.value;
          counts.set(key,(counts.get(key)||0)+1);
        }
      }
      for(const row of a.rows){
        const key = row.date+'/'+row.value;
        if(counts.get(key)){
          counts.set(key,counts.get(key)-1);
        }else updates.push({...row,account:a.name});
      }
    }
    if(!accounts.length) return;
    const details = node('details','');
    details.append(node('summary',updates.length+' weitere Buchungen seit dem Import'));
    for(const r of updates.sort((a,b)=>b.date.localeCompare(a.date))){
      const line = node('div','');
      line.className = 'row';
      const info = node('div',r.title);
      info.append(node('small',r.date+' · '+r.account+(r.internal?' · Umbuchung':'')));
      line.append(info,node('span',euros(r.value)));
      details.append(line);
    }
    target.append(details);
  }
  async function bankStatus(){
    clearTimeout(bankTimer);
    const status = el('bankStatus');
    try{
      const data = await bankRequest('status');
      const expired = Date.parse(data.until)<=Date.now();
      el('connectBank').textContent = data.until?'Freigabe erneuern':'C24 verbinden';
      const date = value=>new Date(value).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
      status.textContent = location.search.includes('bank=fehler')?'Freigabe fehlgeschlagen. Bitte erneut versuchen.':
        !data.until?'Nur Lesezugriff für bis zu 179 Tage. Die Bestätigung erfolgt über Enable Banking und C24.':
        expired?'Freigabe abgelaufen.':data.syncing?'Bankdaten werden abgerufen …':
        data.failed?'Letzter Abruf fehlgeschlagen.':'Freigabe bis '+date(data.until);
      if(data.at) status.textContent += ' · Letzter Stand '+date(data.at);
      renderUpdates(data.accounts);
      if(data.syncing) bankTimer=setTimeout(bankStatus,5000);
    }catch{status.textContent='Bankdienst aktuell nicht erreichbar.';}
  }

  function finance(){
    renderBank();
    const rows = money.filter(row=>row.day.startsWith(el('month').value || today().slice(0,7)));
    const total = kind => rows.reduce((sum,row)=>sum+(row.kind===kind ? row.cents : 0),0);
    el('balance').textContent = euros(total('in')-total('out'))+' Saldo';
    el('summary').textContent = euros(total('in'))+' Einnahmen · '+euros(total('out'))+' Ausgaben';
    list('ledger',rows,'tag_money',r=>short(r)+' · '+r.title+' · '+euros(r.kind==='in'?r.cents:-r.cents));
  }
  // Auszugssalden bleiben unabhängig von den manuellen Buchungen.
  let account = '', limit = 30;
  function route(){
    const active = location.pathname === '/finanzen/';
    el('homeView').hidden = active;
    el('financeView').hidden = !active;
    document.title = active ? 'Finanzen · Mein Tag' : 'Mein Tag';
    el('heading').textContent = active ? '◒ Finanzen' : '◒ Mein Tag';
    for(const id of ['homeTab','financeTab']){
      const link = el(id);
      if(link.pathname === location.pathname) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if(active && owner && !local) bankStatus();
    window.scrollTo(0,0);
  }
  for(const id of ['homeTab','financeTab']){
    el(id).onclick = event=>{
      if(event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      if(location.pathname!==el(id).pathname) history.pushState(null,'',el(id).pathname);
      route();
    };
  }
  window.addEventListener('popstate',route);
  route();
  function shiftMonth(delta){
    const [year,month] = (el('month').value || today().slice(0,7)).split('-').map(Number);
    el('month').value = new Date(Date.UTC(year,month-1+delta,1)).toISOString().slice(0,7);
    el('month').onchange();
  }
  el('prev').onclick = ()=>shiftMonth(-1);
  el('next').onclick = ()=>shiftMonth(1);
  function node(tag,text){
    const item = document.createElement(tag);
    item.textContent = text;
    return item;
  }
  function renderBank(){
    const month = el('month').value;
    const all = statements.filter(a=>a.month===month).sort((a,b)=>a.name.localeCompare(b.name,'de'));
    if(!all.some(a=>a.name===account)) account = '';
    const selected = all.filter(a=>!account || account===a.name);
    const sum = selected.reduce((n,a)=>n+a.closing,0);
    const rows = selected.flatMap(a=>a.rows.map(r=>({...r,account:a.name}))).sort((a,b)=>b.day-a.day);
    const category = r=>r.internal?'transfer':r.value>0?'in':'out';
    const total = kind=>rows.reduce((n,r)=>n+(category(r)===kind?r.value:0),0);
    el('asof').textContent = all.length ? 'C24 · '+(account||'Alle vorliegenden Konten')+' · Stand '+all[0].until : 'C24';
    el('total').textContent = all.length ? euros(sum) : 'Kein Auszug';
    el('cashflow').textContent = all.length ? 'Einnahmen '+euros(total('in'))+' · Ausgaben '+euros(-total('out'))+' (ohne Umbuchungen)' : 'Für diesen Monat liegen keine Bankdaten vor.';
    el('coverage').textContent = all.some(a=>a.source==='csv')
      ? 'Aus CSV berechnete Salden. Es zählen nur die vorliegenden Konten. Für einzelne Pockets können Buchungen fehlen.'
      : all.length ? 'Stand laut Kontoauszügen · kein Live-Bankabruf' : '';
    const accounts = el('accounts');
    accounts.replaceChildren();
    for(const a of all.length ? [{name:''},...all] : []){
      const button = node('button',a.name||'Alle Konten');
      button.setAttribute('aria-pressed',String(a.name===account));
      if(a.name) button.append(node('span',euros(a.closing)));
      button.onclick = ()=>{account=a.name;limit=30;renderBank();};
      accounts.append(button);
    }
    const query = el('search').value.trim().toLowerCase();
    const filtered = rows.filter(r=>(!el('kind').value || category(r)===el('kind').value) &&
      [r.title,r.account,r.type].join(' ').toLowerCase().includes(query));
    el('count').textContent = String(filtered.length);
    el('entries').textContent = filtered.length ? '' : 'Keine passenden Buchungen';
    for(const r of filtered.slice(0,limit)){
      const line = node('div','');
      line.className = 'row '+category(r);
      const info = node('div',r.title);
      info.append(node('small',r.day+'.'+month.slice(5)+'. · '+r.account+' · '+(r.internal?'Umbuchung':r.type)));
      line.append(info,node('span',euros(r.value)));
      el('entries').append(line);
    }
    el('more').hidden = filtered.length<=limit;
  }
  el('more').onclick = ()=>{limit+=30;renderBank();};
  el('search').oninput = el('kind').onchange = ()=>{limit=30;renderBank();};
  el('month').onchange = ()=>{limit=30;finance();};

  async function load(){
    const [tasks,shared,ledger,training,bank] = await Promise.all([
      pb.collection('tag_tasks').getFullList({sort:'done,-created'}),
      pb.collection('home_todos').getFullList({filter:'list="gemeinsam" && who!="i"',sort:'done,-created'}),
      pb.collection('tag_money').getFullList({sort:'-day'}),
      pb.collection('tag_training').getFullList({sort:'-day'}),
      pb.collection('tag_statements').getFullList()
    ]);
    const open = [...tasks,...shared].filter(t=>!t.done);
    document.querySelector('time').textContent = new Date().toLocaleDateString('de-DE',{dateStyle:'full',timeZone:'Europe/Berlin'});
    el('brief').textContent = open.length ? 'Offene Aufgaben: '+open.length+'. Als Nächstes: '+(open[0].title || open[0].text) : 'Keine offenen Aufgaben.';
    list('todo',tasks,'tag_tasks');
    list('shared',shared,'home_todos');
    list('history',training,'tag_training',r=>short(r)+' · '+r.title+' · '+r.sets+' × '+r.reps+' · '+(r.grams/1000).toLocaleString('de-DE')+' kg');
    statements = bank.map(row=>JSON.parse(row.payload));
    money = ledger;
    if(!local) bankStatus();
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

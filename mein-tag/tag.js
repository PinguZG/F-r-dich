// Mein Tag – nur die statische Oberfläche darf im Offline-Cache landen.
(() => {
  const el = id => document.getElementById(id);
  const scheme=matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(){
    const dark=(localStorage.getItem('tag-theme')|| (scheme.matches?'dark':'light'))==='dark';
    document.documentElement.dataset.mode=dark?'dark':'light';
    el('theme').textContent=dark?'☀':'☾';
    el('theme').title=dark?'Hellmodus':'Dunkelmodus';
    el('theme').setAttribute('aria-label',el('theme').title);
  }
  el('theme').onclick=()=>{
    localStorage.setItem('tag-theme',document.documentElement.dataset.mode==='dark'?'light':'dark');
    applyTheme();
  };
  scheme.addEventListener('change',applyTheme);
  applyTheme();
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
    extra=updates.map(r=>({...r,type:'C24'}));
    if(!chosen) el('month').value=payMonth(today());
    finance();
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
      lastSync=data.at?new Date(data.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}):'';
      if(data.failed||location.search.includes('bank=fehler')) el('connection').open=true;
      renderUpdates(data.accounts);
      if(data.syncing) bankTimer=setTimeout(bankStatus,5000);
    }catch{status.textContent='Bankdienst aktuell nicht erreichbar.';}
  }

  function finance(){
    renderBank();
    const {start,end}=period();
    const rows=money.filter(row=>row.day.slice(0,10)>=start&&row.day.slice(0,10)<end);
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
    el('heading').textContent = active ? 'Finanzen' : 'Mein Tag';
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
  el('jump').onclick = ()=>{
    const panel=document.querySelector('.transactions');
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  };
  el('prev').onclick = ()=>shiftMonth(-1);
  el('next').onclick = ()=>shiftMonth(1);
  function node(tag,text){
    const item = document.createElement(tag);
    item.textContent = text;
    return item;
  }
  // Am häufigsten wiederkehrender Absender zum Monatsende auf dem Hauptkonto.
  // Ohne bekannten Gehaltstag dient der letzte Kalendertag als sichtbare Schätzung.
  let extra = [], lastSync = '', chosen = false;
  const monthShift = (m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7);
  const previousDay = d=>new Date(Date.parse(d)-86400000).toISOString().slice(0,10);
  const pretty = d=>d.split('-').reverse().join('.');
  function payroll(){
    const dates = new Map(), senders = new Map();
    const income = statements.filter(a=>a.name==='Hauptkonto').flatMap(a=>a.rows.map(r=>({...r,date:a.month+'-'+r.day})))
      .concat(extra.filter(r=>r.account==='Hauptkonto'))
      .filter(r=>r.value>0&&!r.internal&&+r.date.slice(8)>=24&&!/zins/i.test(r.type)&&r.title!=='Bankbuchung');
    for(const r of income){
      const key = r.title.trim().toLowerCase();
      if(!senders.has(key)) senders.set(key,new Set());
      senders.get(key).add(r.date.slice(0,7));
    }
    const best = [...senders].sort((a,b)=>b[1].size-a[1].size)[0];
    if(best && best[1].size>=3){
      for(const row of income.filter(r=>r.title.trim().toLowerCase()===best[0]).sort((a,b)=>a.value-b.value)){
        dates.set(row.date.slice(0,7),row.date);
      }
    }
    return dates;
  }
  function payMonth(date){
    const m=date.slice(0,7);
    return date>=(payroll().get(m)||previousDay(monthShift(m,1)+'-01'))?monthShift(m,1):m;
  }
  function period(){
    const dates=payroll(),m=el('month').value||payMonth(today()),prev=monthShift(m,-1);
    const start=dates.get(prev)||previousDay(m+'-01');
    const end=dates.get(m)||previousDay(monthShift(m,1)+'-01');
    return {start,end,estimated:!dates.has(prev)||!dates.has(m),prev,m};
  }
  function charts(rows,start,end){
    const days=(Date.parse(end)-Date.parse(start))/86400000;
    const groups=Array.from({length:Math.ceil(days/5)},()=>0);
    const types=[0,0,0,0];
    const labels=['Karte','Lastschrift','Überweisung','Sonstige'];
    for(const r of rows.filter(r=>r.value<0&&!r.internal)){
      const type=/kart/i.test(r.type)?0:/lastschrift/i.test(r.type)?1:/überweisung/i.test(r.type)?2:3;
      types[type]-=r.value;
      groups[Math.floor((Date.parse(r.date)-Date.parse(start))/432000000)]-=r.value;
    }
    const total=types.reduce((a,b)=>a+b,0);
    el('spent').textContent=euros(total);
    el('bars').replaceChildren();
    el('barNote').textContent='Jeweils bis zu 5 Tage · ohne Umbuchungen';
    groups.forEach((value,i)=>{
      const date=n=>new Date(Date.parse(start)+n*86400000).toISOString().slice(0,10);
      const caption=pretty(date(i*5)).slice(0,5)+' – '+pretty(date(Math.min(days-1,i*5+4))).slice(0,5)+' · '+euros(value);
      const button=node('button','');
      button.setAttribute('aria-label',caption);
      button.title=caption;
      const bar=node('span','');
      bar.style.height=(value/Math.max(1,...groups)*78)+'%';
      button.append(bar,date(i*5).slice(8)+'.');
      button.onclick=()=>{el('barNote').textContent=caption;};
      el('bars').append(button);
    });
    let offset=0;
    const stops=[];
    el('legend').textContent=total?'':'Keine Ausgaben';
    types.forEach((value,i)=>{
      if(!value) return;
      const color='var(--slice'+i+')',percent=value/total*100;
      stops.push(color+' '+offset+'% '+(offset+percent)+'%');
      offset+=percent;
      const item=node('div',labels[i]);
      item.style.setProperty('--dot',color);
      item.append(node('b',Math.round(percent)+' %'));
      item.title=euros(value);
      el('legend').append(item);
    });
    el('ring').style.background=total?'conic-gradient('+stops.join(',')+')':'var(--soft)';
  }
  function renderBank(){
    const {start,end,estimated,prev,m}=period();
    const reports=statements.filter(a=>a.month===prev||a.month===m);
    const inside=date=>date>=start&&date<end;
    const names=new Set([...reports.map(a=>a.name),...extra.filter(r=>inside(r.date)).map(r=>r.account)]);
    const all=[...names].sort((a,b)=>a.localeCompare(b,'de')).map(name=>{
      const list=reports.filter(a=>a.name===name).sort((a,b)=>a.month.localeCompare(b.month));
      const last=list.at(-1)||statements.filter(a=>a.name===name&&a.month<prev).sort((a,b)=>a.month.localeCompare(b.month)).at(-1);
      const entries=list.flatMap(a=>a.rows.map(r=>({...r,date:a.month+'-'+r.day})));
      const more=extra.filter(r=>r.account===name);
      const until=last?.until.split('.').reverse().join('-');
      const closing=last?last.closing-entries.filter(r=>r.date>=end).reduce((s,r)=>s+r.value,0)
        +more.filter(r=>r.date>until&&r.date<end).reduce((s,r)=>s+r.value,0):null;
      return {name,closing,rows:entries.concat(more).filter(r=>inside(r.date)),until};
    });
    if(!names.has(account)) account='';
    const selected=all.filter(a=>!account||account===a.name);
    const rows=selected.flatMap(a=>a.rows.map(r=>({...r,account:a.name}))).sort((a,b)=>b.date.localeCompare(a.date));
    const category=r=>r.internal?'transfer':r.value>0?'in':'out';
    const total=kind=>rows.reduce((sum,r)=>sum+(category(r)===kind?r.value:0),0);
    const sum=selected.reduce((s,a)=>s+(a.closing||0),0);
    const hasData=all.length&&(rows.length||all.some(a=>a.until>=start)||lastSync>=start);
    el('asof').textContent=(account||'Alle Konten')+' · '+pretty(start)+' – '+pretty(previousDay(end));
    el('total').textContent=hasData?selected.some(a=>a.closing===null)?'Saldo offen':euros(sum):'Keine Daten';
    el('cashflow').replaceChildren();
    for(const [label,value] of [['↙ Einnahmen',total('in')],['↗ Ausgaben',-total('out')]]){
      const part=node('div',label);
      part.append(node('strong',euros(value||0)));
      el('cashflow').append(part);
    }
    const latest=[...selected.map(a=>a.until),lastSync].filter(Boolean).sort().at(-1);
    el('coverage').textContent=(hasData?'Aus vorhandenen Konten berechnet'+(latest&&latest<end?' · Stand '+pretty(latest):''):'Kein Auszug')+
      (estimated?' · Zeitraum vorläufig':'')+(reports.some(a=>a.source==='csv')?' · CSV teils unvollständig':'');
    charts(rows,start,end);
    const accounts = el('accounts');
    const scroll=accounts.scrollLeft;
    accounts.replaceChildren();
    for(const a of all.length ? [{name:''},...all] : []){
      const button = node('button',a.name||'Alle Konten');
      button.setAttribute('aria-pressed',String(a.name===account));
      button.append(node('span',a.name?(a.closing===null?'–':euros(a.closing)):euros(all.reduce((s,x)=>s+(x.closing||0),0))));
      button.onclick = ()=>{account=a.name;limit=30;renderBank();accounts.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};
      accounts.append(button);
    }
    accounts.scrollLeft=scroll;
    const query = el('search').value.trim().toLowerCase();
    const filtered = rows.filter(r=>(!el('kind').value || category(r)===el('kind').value) &&
      [r.title,r.account,r.type].join(' ').toLowerCase().includes(query));
    el('count').textContent = String(filtered.length);
    el('entries').textContent = filtered.length ? '' : 'Keine passenden Buchungen';
    for(const r of filtered.slice(0,limit)){
      const line = node('div','');
      line.className = 'row '+category(r);
      const info = node('div',r.title);
      info.append(node('small',pretty(r.date).slice(0,5)+' · '+r.account+' · '+(r.internal?'Umbuchung':r.type)));
      line.append(node('i',r.internal?'⇄':r.title.slice(0,1).toUpperCase()),info,node('span',(r.value>0?'+':'')+euros(r.value)));
      el('entries').append(line);
    }
    el('more').hidden = filtered.length<=limit;
  }
  el('more').onclick = ()=>{limit+=30;renderBank();};
  el('search').oninput = el('kind').onchange = ()=>{limit=30;renderBank();};
  el('month').onchange = ()=>{chosen=true;limit=30;finance();};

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
    if(!chosen) el('month').value=payMonth(today());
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
        if(id==='money'){chosen=true;el('month').value=payMonth(data.day.slice(0,10));}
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

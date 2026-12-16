// Mein Tag – nur die statische Oberfläche darf im Offline-Cache landen.
(() => {
  const el = id => document.getElementById(id);
  function applyTheme(){
    const dark=(localStorage.getItem('tag-theme')|| 'dark')==='dark';
    document.documentElement.dataset.mode=dark?'dark':'light';
    document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    el('theme').textContent=dark?'Hellmodus':'Dunkelmodus';
    el('theme').title=dark?'Hellmodus':'Dunkelmodus';
    el('theme').setAttribute('aria-label',el('theme').title);
  }
  el('theme').onclick=()=>{
    localStorage.setItem('tag-theme',document.documentElement.dataset.mode==='dark'?'light':'dark');
    applyTheme();
  };
  applyTheme();
  // Der Gateway prüft das Sitzungscookie, der Browser bekommt kein Wir-Token.
  const pb = new PocketBase(location.origin);
  pb.authStore.clear();
  async function auth(action,data){
    const res=await fetch('/auth/'+action,{method:data?'POST':'GET',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!res.ok) throw Object.assign(Error('Anmeldung'),{status:res.status});
    return res.json();
  }
  const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
  const euros = n => (n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
  const short = row => row.day.slice(0,10).split('-').reverse().join('.');
  let statements = [], money = [], busy = false;
  function dates(){
    document.querySelectorAll('[name=day]').forEach(input => input.value = today());
  }
  async function logout(){
    el('settings').close();
    el('private').hidden=true;
    try{ await auth('logout',{}); location.reload(); }
    catch{el('settings').showModal();el('status').textContent='Abmeldung fehlgeschlagen. Verbindung prüfen und erneut abmelden.';}
  }
  async function showDevices(){
    const target=el('devices');
    if(!el('settings').open) el('settings').showModal();
    target.textContent='Geräte werden geladen …';
    try{
      const {devices}=await auth('devices');
      const when=ms=>new Date(ms).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Berlin'});
      target.replaceChildren();
      for(const device of devices){
        const row=node('div','');
        row.className='device';
        row.append(node('b',device.name+(device.current?' · Dieses Gerät':device.active?' · Angemeldet':' · Abgemeldet')),
          node('small','Anmeldung '+when(device.created)+' · Zuletzt aktiv '+when(device.last)));
        if(device.active&&!device.current){
          const button=node('button','Gerät abmelden');
          button.onclick=async()=>{
            if(!confirm(device.name+' abmelden?'))return;
            button.disabled=true;
            try{await auth('revoke',{ref:device.ref});await showDevices();}
            catch{button.disabled=false;button.textContent='Erneut versuchen';}
          };
          row.append(button);
        }
        target.append(row);
      }
    }catch{target.textContent='Geräteliste konnte nicht geladen werden.';}
  }
  el('openSettings').onclick=showDevices;
  el('closeSettings').onclick=()=>el('settings').close();
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&owner) auth('session').then(()=>{
      if(!busy&&!el('private').hidden&&!document.querySelector('dialog[open]')) bankStatus();
    }).catch(error=>{if(error.status===401) location.reload();});
  });
  el('logout').onclick=logout;
  el('restart').onclick=logout;
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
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
        for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        el('heading').textContent='Mein Tag';
        el('private').hidden = true;
        el('login').hidden = false;
        el('openSettings').hidden = true;
        if(error.status===401){el('auth').hidden=false;el('factor').hidden=true;clearSetup();}
        el('status').textContent = error.status===429?'Zu viele Versuche. Bitte 15 Minuten warten.':error.status===400?'Code ungültig. Bitte prüfe die Eingabe.':error.status === 0 ? 'Verbindung fehlgeschlagen.' : 'Anmeldung fehlgeschlagen oder kein Zugriff auf Mein Tag.';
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
      method:'POST',cache:'no-store'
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
    liveAccounts=accounts;
    const target = el('bankUpdates');
    target.replaceChildren();
    const updates = [];
    // Ältere Bankzeilen dienen nur den Händlernamen, nicht als zusätzliche Buchungen.
    const recent = new Date(Date.now()-30*86400000).toISOString().slice(0,10);
    for(const a of accounts){
      const label = ['CLAV','ITAV'].includes(a.kind)?' verfügbar':' gebucht';
      const line = node('div',a.name);
      line.className = 'row';
      line.append(node('b',a.balance===null?'Keine Saldoangabe':euros(a.balance)+label));
      target.append(line);
      const counts = new Map();
      const known = new Map();
      for(const report of statements.filter(s=>s.name===a.name)){
        for(const entry of report.rows){
          const key = report.month+'-'+entry.day+'/'+entry.value;
          counts.set(key,(counts.get(key)||0)+1);
          if(!known.has(key)) known.set(key,[]);
          known.get(key).push(entry);
        }
      }
      for(const row of a.rows){
        const key = row.date+'/'+row.value;
        if(counts.get(key)){
          counts.set(key,counts.get(key)-1);
          // Händlername aus dem Bankabruf an die bereits importierte Buchung hängen.
          const entry = row.vendor&&known.get(key)?.find(e=>!e.vendor);
          if(entry) entry.vendor=row.vendor;
        }else if(row.date>=recent) updates.push({...row,account:a.name});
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
      const info = node('div',r.vendor?r.title+' · '+r.vendor:r.title);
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
      bankTime=data.at||0;
      bankWarning=data.failed?'Abruf fehlgeschlagen':(!data.until||expired)?'Keine aktive Freigabe':'';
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
    }catch{bankWarning=status.textContent='Bankdienst aktuell nicht erreichbar.';drawHome();}
  }

  function finance(){
    renderBank();
    drawHome();
    const {start,end}=period();
    const rows=money.filter(row=>row.day.slice(0,10)>=start&&row.day.slice(0,10)<end);
    const total = kind => rows.reduce((sum,row)=>sum+(row.kind===kind ? row.cents : 0),0);
    el('balance').textContent = euros(total('in')-total('out'))+' Saldo';
    el('summary').textContent = euros(total('in'))+' Einnahmen · '+euros(total('out'))+' Ausgaben';
    list('ledger',rows,'tag_money',r=>short(r)+' · '+r.title+' · '+euros(r.kind==='in'?r.cents:-r.cents));
  }
  // Auszugssalden bleiben unabhängig von den manuellen Buchungen.
  let account = '', limit = 30;
  // Pro Bereich nur eine Ansicht zeigen. Direkte Aktionen öffnen den passenden Abschnitt.
  function switchPanel(group,id){
    for(const button of el(group).querySelectorAll('button')){
      const panel=el(button.getAttribute('aria-controls'));
      panel.hidden=panel.id!==id;
      button.setAttribute('aria-pressed',String(!panel.hidden));
    }
    if(group==='gymSwitch'){
      const metrics=id==='metricsPage';
      document.querySelector('.gymPeriod').hidden=metrics;
      document.querySelector('.gymGrid').hidden=metrics;
      el('gymScore').hidden=metrics;
      el('gymMonthName').hidden=metrics;
    }
  }
  for(const group of document.querySelectorAll('.switcher')){
    for(const b of group.querySelectorAll('button')) b.onclick=()=>switchPanel(group.id,b.getAttribute('aria-controls'));
    group.querySelector('button').click();
  }
  const finNames={buchungen:'Buchungen',rechnungen:'Rechnungen',statistiken:'Statistiken'};
  function financePage(page){
    const path='/finanzen/'+(page?'#'+page:'');
    if(location.pathname+location.hash!==path) history.pushState(null,'',path);
    route();
  }
  for(const link of document.querySelectorAll('.finLinks a,#finBack a')){
    link.onclick=event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
      event.preventDefault();
      financePage(link.hash.slice(1));
    };
  }
  function route(){
    const active = location.pathname === '/finanzen/';
    const gym=location.pathname==='/gym/';
    el('homeView').hidden=active||gym;
    el('gymView').hidden=!gym;
    el('financeView').hidden = !active;
    const key=location.hash.slice(1);
    const page=active&&Object.hasOwn(finNames,key)?key:'';
    el('finOverview').hidden=!!page;
    el('finBack').hidden=!page;
    for(const id of Object.keys(finNames)) el(id).hidden=id!==page;
    const title=gym?'Gym':active?(finNames[page]||'Finanzen'):'Mein Tag';
    el('heading').textContent=!active&&!gym&&owner?'Hallo, '+owner:title;
    document.title=active?title+' · Mein Tag':title;
    for(const id of ['homeTab','financeTab','gymTab']){
      const link = el(id);
      if(link.pathname === location.pathname) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    if(active && owner && (!page||page==='rechnungen')) bankStatus();
    window.scrollTo(0,0);
  }
  for(const id of ['homeTab','financeTab','gymTab']){
    el(id).onclick = event=>{
      if(event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      if(location.pathname!==el(id).pathname||location.hash) history.pushState(null,'',el(id).pathname);
      route();
    };
  }
  window.addEventListener('popstate',route);
  // Horizontale Gesten abseits von Eingaben, Kontenkarussell und Sortiergriffen.
  let swipeStart=null;
  const tabs=['homeTab','financeTab','gymTab'];
  el('private').addEventListener('touchstart',event=>{
    swipeStart=null;
    if(event.touches.length!==1||event.target.closest('input,select,button,a,dialog,summary,#accounts,[draggable]')) return;
    const touch=event.touches[0];
    if(touch.clientX>32&&touch.clientX<innerWidth-32) swipeStart=touch;
  },{passive:true});
  el('private').addEventListener('touchcancel',()=>{swipeStart=null;});
  el('private').addEventListener('touchend',event=>{
    const from=swipeStart;
    swipeStart=null;
    if(!from||event.touches.length||busy||el('settings').open) return;
    const to=event.changedTouches[0],dx=to.clientX-from.clientX,dy=to.clientY-from.clientY;
    if(Math.abs(dx)<80||Math.abs(dx)<Math.abs(dy)*2.5) return;
    const next=tabs[tabs.findIndex(id=>el(id).hasAttribute('aria-current'))-Math.sign(dx)];
    if(next) el(next).click();
  },{passive:true});
  route();
  el('goGym').onclick=()=>{switchPanel('gymSwitch','trainingPage');el('gymPerson').value=owner;el('gymNow').click();el('gymTab').click();};
  function shiftMonth(delta){
    const [year,month] = (el('month').value || today().slice(0,7)).split('-').map(Number);
    el('month').value = new Date(Date.UTC(year,month-1+delta,1)).toISOString().slice(0,7);
    el('month').onchange();
  }
  el('finAccount').onchange=()=>{
    account=el('finAccount').value;
    limit=30;
    renderBank();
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
  function period(month){
    const dates=salaryDates,m=month||el('month').value||payMonth(today()),prev=monthShift(m,-1);
    const start=dates.get(prev)||previousDay(m+'-01');
    const end=dates.get(m)||previousDay(monthShift(m,1)+'-01');
    return {start,end,estimated:!dates.has(prev)||!dates.has(m),prev,m};
  }
  // Zahlungstermine werden nur in der Planung reserviert, nie als Bankumsatz gebucht.
  // Vor dem Stichtag gelten Fälligkeiten als erledigt. Bankumsätze bleiben unverändert.
  const settledBefore='2026-11-15';
  let deferred=[],editingDue='';
  const dueForm=el('dueForm');
  const dueCollection=pb.collection('tag_deferred');
  const owed=list=>list.reduce((sum,r)=>sum+r.cents,0);
  function openDue(item){
    editingDue=item?.id||'';
    const f=dueForm.elements;
    const names=new Set([...statements.map(a=>a.name),...liveAccounts.map(a=>a.name)]);
    if(item) names.add(item.pocket);
    f.pocket.replaceChildren(...[...names].map(name=>new Option(name,name)));
    f.pocket.value=item?.pocket||account||(names.has('Hauptkonto')?'Hauptkonto':f.pocket.value);
    f.title.value=item?.title||'';
    f.amount.value=item?item.cents/100:'';
    f.due.value=item?.due.slice(0,10)||'';
    f.provider.value=item?.provider||'Klarna';
    dueForm.hidden=false;
    dueForm.scrollIntoView({block:'nearest'});
  }
  el('newDue').onclick=()=>openDue();
  el('cancelDue').onclick=()=>{dueForm.hidden=true;};
  dueForm.onsubmit=event=>{
    event.preventDefault();
    const {provider,title,amount,due,pocket}=Object.fromEntries(new FormData(dueForm));
    const data={provider,title:title.trim(),pocket,cents:Math.round(Number(amount)*100),due:due+' 00:00:00.000Z'};
    run(async()=>{
      if(editingDue) await dueCollection.update(editingDue,data);
      else await dueCollection.create(data);
      dueForm.hidden=true;
      account='';
      chosen=true;
      el('month').value=payMonth(due<today()?today():due);
      await load();
    });
  };
  function dueRow(item){
    const row=node('div','');
    row.className='dueRow';
    const date=item.due.slice(0,10);
    const caption=node('strong',item.title+' · '+euros(item.cents));
    const note=node('small',item.provider+' · '+item.pocket+' · '+pretty(date));
    if(!item.paid&&date<=today()){
      note.append(date===today()?' · Heute fällig':' · Überfällig');
      note.className='urgent';
    }
    const actions=node('div','');
    const paid=node('button',item.paid?'Wieder öffnen':'Bezahlt');
    paid.onclick=()=>run(async()=>{
      await dueCollection.update(item.id,{paid:!item.paid});
      if(editingDue===item.id) dueForm.hidden=true;
      await load();
    });
    const edit=node('button','Ändern');
    edit.onclick=()=>openDue(item);
    const remove=node('button','Löschen');
    remove.onclick=()=>{
      if(confirm('Vormerkung „'+item.title+'“ löschen?')) run(async()=>{
        await dueCollection.delete(item.id);
        if(editingDue===item.id) dueForm.hidden=true;
        await load();
      });
    };
    if(date>=settledBefore) actions.append(paid);
    actions.append(edit,remove);
    row.append(caption,note,actions);
    return row;
  }
  // Monatsserien getrennt von gebuchten Umsätzen führen. Vorschläge sind unverbindlich.
  let bills=[],paidBills=[],editingBill='';
  const billForm=el('billForm');
  const billStore=pb.collection('tag_bills'),paymentStore=pb.collection('tag_billpaid');
  const normalized=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  const dayNumber=d=>Date.parse(d)/86400000;
  function billDate(month,day){
    const last=previousDay(monthShift(month,1)+'-01');
    return month+'-'+String(Math.min(day,+last.slice(8))).padStart(2,'0');
  }
  // Händlerbezeichnungen variieren je nach Bankexport. PayPal allein identifiziert keinen Händler.
  function billMerchant(name){
    const text=normalized(name).replace(/[^a-zäöüß0-9]+/g,' ');
    const brands=[/\bfit ?x\b/,/\b(db vertrieb|deutsche bahn)\b/,/\banthropics?\b/,
      /\b(klarmobil|happy ?sim)\b/,/\b(rundfunk(beitrag)?|beitragsservice|ard zdf)\b/,
      /\b(ver di|verdi|vereinte dienstleistungsgewerkschaft)\b/,/\b(microsoft|msft)\b/];
    return brands.findIndex(pattern=>pattern.test(text));
  }
  function samePayee(b,r){
    const name=b.payee||b.title;
    const merchant=billMerchant(name);
    if(merchant!==-1) return merchant===billMerchant(r.vendor||r.title);
    if(/^paypal\b/i.test(name)&&billMerchant(b.title)!==-1) return billMerchant(b.title)===billMerchant(r.title);
    return normalized(name)===normalized(r.title);
  }
  function recurring(rows){
    const groups=new Map(),now=today().slice(0,7);
    for(const r of rows){
      const month=r.date.slice(0,7);
      if(month<monthShift(now,-5)||month>now||!r.title||/paypal|klarna|^bankbuchung$|^bargeld/i.test(r.title)) continue;
      const key=JSON.stringify([r.account,normalized(r.title),r.value]);
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(r);
    }
    const result=[];
    for(const series of groups.values()){
      const latest=series[0];
      if(series.length<3||latest.date.slice(0,7)<monthShift(now,-1)) continue;
      if(new Set(series.map(r=>r.date.slice(0,7))).size!==series.length) continue;
      const days=series.map(r=>+r.date.slice(8)).sort((a,b)=>a-b);
      if(days.at(-1)-days[0]>6) continue;
      const payee=latest.title,pocket=latest.account,cents=-latest.value;
      if(bills.some(b=>b.pocket===pocket&&samePayee(b,latest)&&b.cents===cents)) continue;
      const day=series.every(r=>dayNumber(billDate(r.date.slice(0,7),31))-dayNumber(r.date)<=2)?31:days[Math.floor(days.length/2)];
      const category=classify(latest);
      const kind=/miete|vermiet/i.test(payee)||(/Wohnen/.test(category)&&/überweisung/i.test(latest.type))?'Miete':
        /versicher/i.test(payee)?'Versicherung':/freizeit|unterhaltung|^abos$/i.test(category)?'Abo':'Vertrag';
      result.push({title:payee.slice(0,120),payee,pocket,cents,kind,day,start:series.at(-1).date.slice(0,7),hits:series.length});
    }
    return result.sort((a,b)=>b.cents-a.cents);
  }
  function openBill(item){
    editingBill=item?.id||'';
    const f=billForm.elements;
    const names=new Set([...statements.map(a=>a.name),...liveAccounts.map(a=>a.name)]);
    if(item) names.add(item.pocket);
    f.pocket.replaceChildren(...[...names].map(name=>new Option(name,name)));
    f.pocket.value=item?.pocket||account||(names.has('Hauptkonto')?'Hauptkonto':f.pocket.value);
    f.title.value=item?.title||'';
    f.payee.value=item?.payee||'';
    f.amount.value=item?item.cents/100:'';
    f.day.value=item?.day||1;
    f.quarterly.value=item?.quarterly?'yes':'no';
    f.start.value=item?.start||el('month').value;
    f.kind.value=item?.kind||'Vertrag';
    billForm.hidden=false;
    billForm.scrollIntoView({block:'nearest'});
  }
  el('newBill').onclick=()=>openBill();
  el('cancelBill').onclick=()=>{billForm.hidden=true;};
  billForm.onsubmit=event=>{
    event.preventDefault();
    const {amount,day,title,payee,quarterly,...rest}=Object.fromEntries(new FormData(billForm));
    const data={...rest,quarterly:quarterly==='yes',cents:Math.round(Number(amount)*100),day:Number(day),title:title.trim(),payee:payee.trim()};
    run(async()=>{
      if(editingBill) await billStore.update(editingBill,data);
      else await billStore.create(data);
      billForm.hidden=true;
      await load();
    });
  };
  function instances(start,end,history,filterAccount=account){
    const list=[],used=new Set();
    for(const b of bills){
      if(filterAccount&&filterAccount!==b.pocket) continue;
      const startMonth=+b.start.slice(0,4)*12+Number(b.start.slice(5));
      for(let month=monthShift(start.slice(0,7),-1);month<=end.slice(0,7);month=monthShift(month,1)){
        if(month<b.start) continue;
        const offset=+month.slice(0,4)*12+Number(month.slice(5))-startMonth;
        if(b.quarterly&&offset%3!==0) continue;
        const due=billDate(month,b.day);
        const possible=history.filter(r=>r.account===b.pocket&&r.value===-b.cents&&
          Math.abs(dayNumber(r.date)-dayNumber(due))<=5&&samePayee(b,r)&&!used.has(r.key));
        const matched=possible.length===1?possible[0]:null;
        if(matched) used.add(matched.key);
        // Ein früher Zahlungseingang verschiebt die Fälligkeit nicht in einen anderen Monat.
        const date=due;
        if(date<start||date>=end) continue;
        const manual=paidBills.find(p=>p.bill===b.id&&p.month===month);
        list.push({...b,month,date,manual,matched,settled:due<settledBefore,paid:due<settledBefore||!!(matched||manual)});
      }
    }
    return list.sort((a,b)=>a.date.localeCompare(b.date));
  }
  function billRow(b,mode){
    if(mode==='month'){
      const line=node('div','');
      line.className='fixedLine';
      const check=node('button',b.paid?'✓':'');
      check.className='billCheck';
      check.setAttribute('aria-pressed',String(b.paid));
      check.setAttribute('aria-label',b.title+(b.paid?' wieder öffnen':' als bezahlt markieren'));
      check.disabled=!!b.matched||b.settled;
      check.onclick=()=>run(async()=>{
        if(b.manual) await paymentStore.delete(b.manual.id);
        else await paymentStore.create({bill:b.id,month:b.month});
        await load();
      });
      const edit=node('button','');
      edit.className='billInfo';
      const caption=node('span',b.title);
      const note=b.matched?'Gebucht am '+pretty(b.matched.date).slice(0,6):b.paid?'Bezahlt':(b.date<today()?'Überfällig · ':'')+pretty(b.date).slice(0,6);
      caption.append(node('small',note+(b.quarterly?' · Quartal':'')));
      edit.append(caption,node('span',euros(b.cents)));
      edit.onclick=()=>openBill(b);
      line.append(check,edit);
      return line;
    }
    const row=node('div','');
    row.className='dueRow';
    const title=node('strong',b.title+' · '+euros(b.cents));
    const info=node('small',b.kind+(b.quarterly?' · Quartal':'')+' · '+b.pocket+' · '+(b.date?pretty(b.date):b.day===31?'Monatsende':'Tag '+b.day));
    const actions=node('div','');
    function action(text,fn){
      const button=node('button',text);
      button.onclick=fn;
      actions.append(button);
    }
    if(mode==='suggest'){
      info.append(' · '+b.hits+' Treffer');
      action('Prüfen und übernehmen',()=>openBill(b));
    }else if(mode==='manage'){
      action('Ändern',()=>openBill(b));
      action('Entfernen',()=>{
        if(confirm('Serie „'+b.title+'“ und ihre Markierungen entfernen? Bankbuchungen bleiben erhalten.')) run(async()=>{
          await billStore.delete(b.id);
          billForm.hidden=true;
          await load();
        });
      });
    }
    row.append(title,info,actions);
    return row;
  }
  function showBills(start,end,net,hasData,later,history){
    const list=instances(start,end,history);
    const open=owed(list.filter(b=>!b.paid));
    const suggestions=recurring(history);
    const paid=list.filter(b=>b.paid),total=owed(list);
    el('billTotal').textContent=euros(open);
    el('billSummary').textContent=list.length?paid.length+' von '+list.length+' bezahlt · '+euros(total)+' gesamt':'Keine Fixkosten in diesem Zeitraum';
    el('billProgress').value=total?100*(total-open)/total:0;
    el('billProgress').hidden=!total;
    const remaining=net-open-later;
    el('budget').textContent=hasData?'Monatsrest nach offenen Posten · '+euros(remaining):'Monatsrest unbekannt';
    el('budget').title='Einnahmen minus Ausgaben, offene Fixkosten und geplante spätere Zahlungen';
    el('afterDues').textContent='Monatsüberschuss nach Vormerkungen: '+euros(remaining);
    el('afterDues').hidden=!hasData||!(open+later);
    el('billList').replaceChildren(...list.filter(b=>!b.paid).map(b=>billRow(b,'month')));
    if(!open) el('billList').textContent='Keine offenen Fixkosten';
    el('settledTitle').textContent='Bezahlt · '+paid.length;
    el('settledBills').hidden=!paid.length;
    el('settledList').replaceChildren(...paid.map(b=>billRow(b,'month')));
    el('suggestions').hidden=!suggestions.length;
    el('allBills').replaceChildren(...bills.map(b=>billRow(b,'manage')));
    if(!bills.length) el('allBills').textContent='Noch keine Serien angelegt.';
    el('suggestionTitle').textContent='Vorschläge prüfen ('+suggestions.length+')';
    el('suggestionList').replaceChildren(...suggestions.map(b=>billRow(b,'suggest')));
    if(!suggestions.length) el('suggestionList').textContent='Keine weiteren regelmäßigen Zahlungen erkannt.';
  }
  function showDues(start,end){
    const now=today(),current=now>=start&&now<end;
    const open=deferred.filter(r=>!r.paid);
    const selected=open.filter(r=>{
      const date=r.due.slice(0,10);
      return (!account||account===r.pocket)&&date<end&&(current||date>=start);
    });
    const overdue=open.filter(r=>r.due.slice(0,10)<now);
    const paid=deferred.filter(r=>r.paid);
    const reserved=owed(selected);
    el('reserved').textContent=euros(owed(open))+' insgesamt offen · '+open.length+' Käufe';
    el('forecast').textContent=euros(reserved)+' im gewählten Gehaltsmonat'+(current?' inkl. Überfälligem':'')+
      (account?' · '+account:'')+' · '+euros(owed(overdue))+' insgesamt überfällig';
    el('dueList').replaceChildren(...open.map(dueRow));
    el('paidTitle').textContent='Bezahlt ('+paid.length+')';
    el('paidList').replaceChildren(...paid.map(dueRow));
    el('paidList').parentNode.hidden=!paid.length;
    return reserved;
  }
  // Sparziel ist unabhängig vom betrachteten historischen Gehaltsmonat.
  let budgets=[], budgetCtx=null, goal, liveAccounts=[], overrides=new Map(), focusGroup=null;
  function showGoal(){
    const form=el('goalForm');
    const names=[...new Set([...statements.map(a=>a.name),...liveAccounts.map(a=>a.name)])];
    if(!form.elements.pocket.options.length){
      for(const name of names) form.elements.pocket.add(new Option(name,name));
    }
    el('goalView').hidden=!goal;
    el('editGoal').textContent=goal?'Anpassen':'Ziel anlegen';
    if(!goal) return;
    const bank=liveAccounts.find(a=>a.name===goal.pocket&&Number.isInteger(a.balance));
    const report=statements.filter(a=>a.name===goal.pocket).sort((a,b)=>b.month.localeCompare(a.month))[0];
    const current=bank?.balance??report?.closing;
    const deadline=goal.deadline.slice(0,10),now=today();
    el('goalName').textContent=goal.pocket+' · bis '+pretty(deadline);
    el('target').textContent='von '+euros(goal.cents);

    const commitments=owed(deferred.filter(r=>!r.paid&&r.pocket===goal.pocket&&r.due.slice(0,10)<=deadline));
    el('saved').textContent=current==null?'Stand fehlt':euros(current-commitments);
    const pct=Math.max(0,Math.min(100,((current??0)-commitments)/goal.cents*100));
    el('progress').value=pct;
    const gap=Math.max(0,goal.cents-(current??0)+commitments);
    el('goalInfo').textContent=current==null?'':Math.floor(pct)+' % erreicht · '+euros(gap)+' fehlen';
    const days=(Date.parse(deadline)-Date.parse(now))/86400000;
    let paydays=0;
    for(let m=now.slice(0,7);m<deadline.slice(0,7);m=monthShift(m,1)){
      if(previousDay(monthShift(m,1)+'-01')>=now && !salaryDates.has(m)) paydays++;
    }
    el('plan').textContent=current==null?'Kein Kontostand verfügbar.':!gap?'Ziel erreicht!':days<=0?'Zieldatum erreicht.':
      (paydays?euros(Math.ceil(gap/paydays))+' je Gehalt bei '+paydays+' erwarteten Gehaltseingängen. ':'')+
      'Im Schnitt '+euros(Math.ceil(gap/days))+' pro Tag.';
    el('source').textContent=(commitments?euros(commitments)+' für offene Käufe bis zum Ziel reserviert. ':'')+(bank?'C24 · '+pretty(lastSync):'Auszug · '+(report?.until||'unbekannt'))+
      ' · Gesamtes Konto zählt. Geplant zum Monatsende, ohne Zinsen.';
  }
  el('editGoal').onclick=()=>{
    const form=el('goalForm');
    form.hidden=!form.hidden;
    if(!form.hidden&&goal){
      form.elements.amount.value=goal.cents/100;
      form.elements.deadline.value=goal.deadline.slice(0,10);
      form.elements.pocket.value=goal.pocket;
    }
  };
  el('goalForm').onsubmit=event=>{
    event.preventDefault();
    const form=event.target;
    const data=Object.fromEntries(new FormData(form));
    const body={slot:'main',cents:Math.round(Number(data.amount)*100),deadline:data.deadline+' 00:00:00.000Z',pocket:data.pocket};
    run(async()=>{
      const goals=pb.collection('tag_goal');
      goal=goal?await goals.update(goal.id,body):await goals.create(body);
      form.hidden=true;
      showGoal();
      drawHome();
    });
  };
  function classify(r){
    const manual=overrides.get(r.key)?.label;
    if(manual) return manual;
    const category=(r.category||'').trim();
    if(category&&!/^(nicht zugeordnet|ohne kategorie|unkategorisiert)$/i.test(category)) return category;
    // Nur bisher unbeschriftete Ausgaben ergänzen, keine Überträge oder Gutschriften.
    if(r.value<0&&!r.internal){
      const name=normalized(r.title+' '+(r.vendor||'')).replace(/[^a-zäöüß0-9]+/g,' ');
      if(/\b(norma|edeka|lidl|lidel|aldi|rewe)\b/.test(name)) return 'Lebensmittel';
      if(/\b(rossmann|roßmann|dm)\b/.test(name)) return 'Wohnen & Haushalt';
      if(/\bapple\b(?! pay\b)/.test(name)) return 'Abos';
    }
    return 'Nicht zugeordnet';
  }
  function expenses(rows){
    return rows.filter(r=>!r.internal&&r.value<0);
  }
  function groupRows(rows,field,target,max){
    const groups=new Map();
    const total=rows.reduce((s,r)=>s-r.value,0);
    for(const row of rows){
      const label=field==='category'?classify(row):(row.vendor||row.title);
      groups.set(label,(groups.get(label)||0)-row.value);
    }
    const container=el(target);
    container.textContent=total?'':'Keine Ausgaben erfasst';
    for(const [label,value] of [...groups].sort((a,b)=>b[1]-a[1]).slice(0,max)){
      const button=node('button','');
      button.type='button';
      button.className='breakdown';
      button.append(node('span',label),node('b',euros(value)),node('small',Math.round(value/total*100)+' %'));
      const bar=node('progress','');
      bar.max=total;bar.value=value;
      button.append(bar);
      button.onclick=()=>{
        allTime=false;
        focusGroup={field,label};
        el('search').value='';
        el('kind').value='out';
        limit=30;
        renderBank();
        financePage('buchungen');
      };
      container.append(button);
    }
  }
  // Auf größeren Bildschirmen dieselben Gehaltsmonate wie im Statistikbereich zeigen.
  const largeScreen=matchMedia('(min-width:760px)');
  function sizePockets(){document.querySelector('.pockets').open=largeScreen.matches;}
  sizePockets();
  largeScreen.addEventListener('change',sizePockets);
  el('compareLink').onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    financePage('statistiken');
    switchPanel('statsSwitch','historyPage');
  };
  function overviewTrend(data,peak){
    const bars=el('trendBars'),axis=el('trendAxis');
    const unit=10**Math.floor(Math.log10(peak));
    const max=Math.ceil(peak/unit*2)*unit/2;
    const label=n=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:max<400?2:0}).format(n/100)+' €';
    axis.replaceChildren(...[1,.5,0].map(factor=>node('span',label(max*factor))));
    bars.replaceChildren();
    function select(button){
      for(const b of bars.children) b.setAttribute('aria-pressed',String(b===button));
      el('trendValues').textContent=button.title;
    }
    for(const entry of data){
      const date=new Date(entry.month+'-15T12:00Z');
      const caption=date.toLocaleDateString('de-DE',{month:'short'});
      const button=node('button','');
      const pair=node('span',entry.known?'':'–');
      if(entry.known) for(const amount of [entry.income,entry.spending]){
        const bar=node('i','');
        bar.style.height=amount/max*100+'%';
        pair.append(bar);
      }
      button.title=caption+' '+entry.month.slice(0,4)+' · '+(entry.known?euros(entry.income)+' rein · '+euros(entry.spending)+' raus':'Keine Daten');
      button.setAttribute('aria-label',button.title);
      button.append(pair,caption);
      button.onfocus=button.onclick=()=>select(button);
      button.onpointerenter=event=>{if(event.pointerType==='mouse') select(button);};
      bars.append(button);
    }
    select(bars.lastElementChild);
  }
  function stats(rows,net,m){
    const out=expenses(rows);
    showGoal();
    el('net').textContent='Einnahmen minus Ausgaben · '+euros(net);
    groupRows(out,'category','categories',Infinity);
    groupRows(out,'title','recipients',8);
    const unknown=out.filter(r=>classify(r)==='Nicht zugeordnet');
    el('accuracy').textContent=(out.length-unknown.length)+' von '+out.length+' Ausgaben zugeordnet. '+
      'Offen: '+euros(unknown.reduce((s,r)=>s-r.value,0))+'. Kategorien antippen, um Buchungen zu prüfen. Ohne Umbuchungen und manuelle Einträge. Erstattungen zählen als Einnahmen.';
    const list=statements.filter(a=>!account||a.name===account);
    const items=list.flatMap(a=>a.rows.map(r=>({...r,date:a.month+'-'+r.day}))).concat(extra.filter(r=>!account||r.account===account));
    budgetCtx={items,m};
    drawBudgets(out);
    const data=[];
    for(let i=-5;i<=0;i++){
      const month=monthShift(m,i);
      const {start,end}=period(month);
      const part=items.filter(r=>r.date>=start&&r.date<end&&!r.internal);
      const income=part.reduce((s,r)=>s+Math.max(0,r.value),0);
      const spending=part.reduce((s,r)=>s+Math.max(0,-r.value),0);
      const known=part.length>0||list.some(a=>a.month===month&&a.until.split('.').reverse().join('-')>=start);
      data.push({month,income,spending,known});
    }
    const peak=Math.max(1,...data.flatMap(r=>[r.income,r.spending]));
    overviewTrend(data,peak);
    el('months').replaceChildren();
    for(const r of data){
      const button=node('button','');
      const pair=node('div',r.known?'':'–');
      if(r.known) for(const amount of [r.income,r.spending]){
        const bar=node('i','');
        bar.style.height=amount/peak*100+'%';
        pair.append(bar);
      }
      const label=new Date(r.month+'-15').toLocaleString('de-DE',{month:'short'});
      button.title=r.month+' · '+(r.known?euros(r.income)+' rein · '+euros(r.spending)+' raus':'Keine Daten');
      button.setAttribute('aria-label',button.title);
      button.append(pair,label);
      button.onclick=()=>{el('month').value=r.month;el('month').onchange();};
      el('months').append(button);
    }
    const last=data.at(-1),before=data.at(-2);
    el('comparison').textContent=last.known&&before.known?
      'Ausgaben gegenüber dem Vormonat: '+(last.spending>before.spending?'+':'')+euros(last.spending-before.spending):'';
  }
  // Monatsbudgets: Ausgaben der Kategorie im gewählten Gehaltsmonat gegen das Limit.
  function drawBudgets(out){
    const spent=new Map();
    for(const r of out) spent.set(classify(r),(spent.get(classify(r))||0)-r.value);
    const list=el('budgetList'),short=el('ovBudgetList');
    list.replaceChildren();
    short.replaceChildren();
    let limit=0,used=0;
    const rows=[...budgets].sort((a,c)=>a.category.localeCompare(c.category,'de')).map(b=>{
      const value=spent.get(b.category)||0;
      limit+=b.cents;used+=value;
      return {b,value,ratio:value/b.cents};
    });
    const row=({b,value,ratio},onclick)=>{
      const left=b.cents-value;
      const button=node('button','');
      button.type='button';
      button.className='breakdown budget'+(ratio>1?' over':ratio>.8?' warn':'');
      button.append(node('span',b.category),node('b',euros(value)+' von '+euros(b.cents)),
        node('small',left<0?euros(-left)+' drüber':euros(left)+' frei'));
      const bar=node('progress','');
      bar.max=b.cents;bar.value=Math.min(value,b.cents);
      button.append(bar);
      button.onclick=onclick;
      return button;
    };
    for(const item of rows) list.append(row(item,()=>editBudget(item.b)));
    // Startseite: die drei am stärksten ausgeschöpften Budgets.
    for(const item of [...rows].sort((a,c)=>c.ratio-a.ratio).slice(0,3)) short.append(row(item,openBudgets));
    const sum=budgets.length?
      'Gesamt '+euros(used)+' von '+euros(limit)+(used>limit?' · '+euros(used-limit)+' drüber':' · '+euros(limit-used)+' frei'):
      'Noch keine Budgets. Mit „+ Neu“ ein Monatslimit für eine Kategorie festlegen.';
    el('budgetSum').textContent=sum;
    el('ovBudget').hidden=!budgets.length;
    el('ovBudgetSum').textContent=sum;
  }
  function openBudgets(event){
    event?.preventDefault();
    financePage('statistiken');
    switchPanel('statsSwitch','spending');
  }
  el('budgetLink').onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
    openBudgets(event);
  };
  function averageSpend(category){
    if(!budgetCtx) return 0;
    let sum=0,months=0;
    for(let i=-3;i<=-1;i++){
      const {start,end}=period(monthShift(budgetCtx.m,i));
      const part=budgetCtx.items.filter(r=>r.date>=start&&r.date<end&&!r.internal&&r.value<0&&classify(r)===category);
      if(part.length){sum-=part.reduce((s,r)=>s+r.value,0);months++;}
    }
    return months?Math.round(sum/months):0;
  }
  function editBudget(existing){
    const form=el('budgetForm');
    form.reset();
    form.elements.category.readOnly=!!existing;
    form.elements.category.value=existing?.category||'';
    form.elements.amount.value=existing?(existing.cents/100).toFixed(2):'';
    el('budgetTitle').textContent=existing?existing.category:'Neues Budget';
    el('removeBudget').hidden=!existing;
    const hint=()=>{
      const avg=averageSpend(form.elements.category.value.trim());
      el('budgetHint').textContent=avg?'Schnitt der letzten Monate: '+euros(avg):'';
      if(avg&&!form.elements.amount.value) form.elements.amount.placeholder=(Math.ceil(avg/500)*5).toFixed(0);
    };
    form.elements.category.oninput=hint;
    hint();
    form.onsubmit=async event=>{
      event.preventDefault();
      const category=form.elements.category.value.trim();
      const cents=Math.round(Number(form.elements.amount.value)*100);
      if(!category||!Number.isInteger(cents)||cents<1) return;
      const store=pb.collection('tag_budgets');
      const old=existing||budgets.find(b=>b.category===category);
      const saved=old?await store.update(old.id,{cents}):await store.create({category,cents});
      budgets=old?budgets.map(b=>b.id===saved.id?saved:b):[...budgets,saved];
      el('budgetDialog').close();
      finance();
    };
    el('removeBudget').onclick=async()=>{
      await pb.collection('tag_budgets').delete(existing.id);
      budgets=budgets.filter(b=>b.id!==existing.id);
      el('budgetDialog').close();
      finance();
    };
    el('budgetDialog').showModal();
  }
  el('newBudget').onclick=()=>editBudget();
  el('cancelBudget').onclick=()=>el('budgetDialog').close();
  function categoryEditor(row,info){
    const edit=node('button',classify(row)+' ✎');
    edit.className='editCategory';
    edit.onclick=()=>{
      const dialog=el('categoryDialog');
      el('categoryTitle').textContent=(row.vendor?row.title+' · '+row.vendor:row.title)+' · '+euros(row.value);
      el('categoryValue').value=classify(row)==='Nicht zugeordnet'?'':classify(row);
      el('categoryForm').onsubmit=event=>{
        event.preventDefault();
        const label=el('categoryValue').value.trim();
        if(!label) return;
        dialog.close();
        run(async()=>{
          await setLabel(row,label);
          renderBank();
        });
      };
      dialog.showModal();
    };
    info.append(edit);
  }
  // Gleiche Buchungen am selben Tag behalten getrennte Vorkommen.
  function identify(rows){
    const occurrences=new Map();
    for(const r of rows){
      const fingerprint=JSON.stringify([r.account,r.date,r.value,r.title.slice(0,200)]);
      const index=occurrences.get(fingerprint)||0;
      r.key=fingerprint+':'+index;
      occurrences.set(fingerprint,index+1);
    }
    return rows;
  }
  function allExpenses(){
    return identify(expenses(statements.flatMap(a=>a.rows.map(r=>({...r,account:a.name,date:a.month+'-'+r.day}))).concat(extra)))
      .sort((a,b)=>b.date.localeCompare(a.date));
  }
  function labels(){
    const choices=new Set(['Lebensmittel','Wohnen & Haushalt','Mobilität','Shopping','Freizeit & Unterhaltung','Restaurant/ Café/ Bar','Gesundheit','Reisen & Urlaub','Abos','Versicherungen','Sonstige']);
    for(const a of statements) for(const row of a.rows) if(row.category) choices.add(row.category);
    for(const row of overrides.values()) choices.add(row.label);
    return [...choices].sort((a,b)=>a.localeCompare(b,'de'));
  }
  let pendingRows=[],picked=null,drag=null,undo=null,saving=false;
  const sorter=el('sortDialog');
  async function setLabel(row,label){
    const col=pb.collection('tag_categories'),old=overrides.get(row.key);
    if(!label){
      if(old) await col.delete(old.id);
      overrides.delete(row.key);
    }else{
      const changed=old?await col.update(old.id,{label}):await col.create({booking:row.key,label});
      overrides.set(row.key,changed);
    }
  }
  async function assign(row,label,reverse=false){
    if(!row||saving) return;
    saving=true;
    const previous=overrides.get(row.key)?.label;
    sorter.setAttribute('aria-busy','true');
    try{
      await setLabel(row,label);
      undo=reverse?null:{row,previous};
      el('undoSort').disabled=!undo;
      el('sortStatus').textContent=reverse?'Zuordnung zurückgenommen':label+' · gespeichert';
      renderBank();
      drawBoard();
    }catch{el('sortStatus').textContent='Speichern fehlgeschlagen. Bitte erneut versuchen.';}
    finally{saving=false;sorter.removeAttribute('aria-busy');}
  }
  function finishDrag(){
    if(!drag) return;
    drag.ghost?.remove();
    drag.zone?.classList.remove('over');
    cancelAnimationFrame(drag.frame);
    drag=null;
  }
  function moveDrag(){
    if(!drag?.ghost) return;
    const {x,y}=drag,box=el('zones').getBoundingClientRect();
    if(x>=box.left&&x<=box.right){
      if(y>box.bottom-30) el('zones').scrollTop+=5;
      if(y<box.top+30) el('zones').scrollTop-=5;
    }
    drag.zone?.classList.remove('over');
    drag.zone=document.elementFromPoint(x,y)?.closest('#zones button');
    drag.zone?.classList.add('over');
    drag.frame=requestAnimationFrame(moveDrag);
  }
  function draggable(button,row){
    button.onclick=()=>{
      if(button.dataset.moved){delete button.dataset.moved;return;}
      picked=row;
      for(const b of el('queue').children) b.setAttribute('aria-pressed',String(b===button));
      el('sortStatus').textContent='Kategorie auswählen';
    };
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||saving||(e.pointerType!=='mouse'&&!e.target.closest('i'))) return;
      delete button.dataset.moved;
      button.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    };
    button.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId) return;
      if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
      drag.x=e.clientX;drag.y=e.clientY;
      if(!drag.ghost){
        button.dataset.moved='1';
        drag.ghost=node('div',euros(row.value));
        drag.ghost.className='ghost';
        sorter.append(drag.ghost);
        moveDrag();
      }
      drag.ghost.style.left=e.clientX+'px';
      drag.ghost.style.top=e.clientY+'px';
    };
    button.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId) return;
      const zone=drag.ghost&&document.elementFromPoint(e.clientX,e.clientY)?.closest('#zones button');
      finishDrag();
      if(zone) assign(row,zone.textContent);
    };
    button.onpointercancel=finishDrag;
  }
  function drawBoard(){
    finishDrag();
    picked=null;
    const queue=el('queue'),zones=el('zones');
    const pending=(el('sortRange').value==='all'?allExpenses():pendingRows).filter(r=>classify(r)==='Nicht zugeordnet');
    queue.textContent=pending.length?'':'Alles zugeordnet';
    el('sortHint').textContent=pending.length+' offen · Am Griff ziehen oder Buchung und Kategorie antippen.';
    for(const row of pending){
      const button=node('button','');
      const info=node('span',row.vendor?row.title+' · '+row.vendor:row.title);
      info.append(node('small',pretty(row.date)+' · '+row.account),node('b',euros(row.value)));
      button.append(node('i','⠿'),info);
      draggable(button,row);
      queue.append(button);
    }
    zones.replaceChildren();
    for(const label of labels()){
      const zone=node('button',label);
      zone.onclick=()=>{if(picked) assign(picked,label);else el('sortStatus').textContent='Erst eine Buchung auswählen';};
      zones.append(zone);
    }
  }
  el('openSort').onclick=()=>{
    el('sortRange').value=pendingRows.length?'month':'all';
    drawBoard();
    sorter.showModal();
  };
  el('bookingSort').onclick=()=>{
    if(!allTime) return el('openSort').click();
    el('sortRange').value='all';
    drawBoard();
    sorter.showModal();
  };
  el('finBot').onclick=()=>{
    if(!el('finBot').classList.contains('pending')){
      financePage('statistiken');
      return;
    }
    el('sortRange').value='all';
    drawBoard();
    sorter.showModal();
  };
  el('sortRange').onchange=drawBoard;
  el('closeSort').onclick=()=>sorter.close();
  sorter.onclose=finishDrag;
  el('undoSort').onclick=()=>{if(undo) assign(undo.row,undo.previous,true);};
  el('cancelCategory').onclick=()=>el('categoryDialog').close();
  el('clearGroup').onclick=()=>{focusGroup=null;el('kind').value='';renderBank();};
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
  let salaryDates=new Map();
  let allTime=false,monthRows=[],archive=null;
  const bookingKind=r=>r.internal?'transfer':r.value>0?'in':'out';
  function renderBank(){
    salaryDates=payroll();
    const {start,end,estimated,prev,m}=period();
    const reports=statements.filter(a=>a.month===prev||a.month===m);
    const inside=date=>date>=start&&date<end;
    const names=new Set([...reports.map(a=>a.name),...extra.filter(r=>inside(r.date)).map(r=>r.account)]);
    const current=inside(today());
    if(current) for(const a of liveAccounts) names.add(a.name);
    const all=[...names].sort((a,b)=>a.localeCompare(b,'de')).map(name=>{
      const list=reports.filter(a=>a.name===name).sort((a,b)=>a.month.localeCompare(b.month));
      const last=list.at(-1)||statements.filter(a=>a.name===name&&a.month<prev).sort((a,b)=>a.month.localeCompare(b.month)).at(-1);
      const entries=list.flatMap(a=>a.rows.map(r=>({...r,date:a.month+'-'+r.day})));
      const more=extra.filter(r=>r.account===name);
      const until=last?.until.split('.').reverse().join('-');
      const live=current&&liveAccounts.find(a=>a.name===name);
      const closing=Number.isInteger(live?.balance)&&lastSync>=start&&(!until||lastSync>=until)?live.balance:last?last.closing-entries.filter(r=>r.date>=end).reduce((s,r)=>s+r.value,0)
        +more.filter(r=>r.date>until&&r.date<end).reduce((s,r)=>s+r.value,0):null;
      return {name,closing,rows:entries.concat(more).filter(r=>inside(r.date)),until};
    });
    if(!names.has(account)) account='';
    const selected=all.filter(a=>!account||account===a.name);
    const rows=selected.flatMap(a=>a.rows.map(r=>({...r,account:a.name}))).sort((a,b)=>b.date.localeCompare(a.date));
    const category=bookingKind;
    const total=kind=>rows.reduce((sum,r)=>sum+(category(r)===kind?r.value:0),0);
    const sum=selected.reduce((s,a)=>s+(a.closing||0),0);
    const hasData=all.length&&(rows.length||all.some(a=>a.until>=start)||lastSync>=start);
    el('asof').textContent=(account||'Alle Konten')+' · '+pretty(start)+' – '+pretty(previousDay(end));
    el('total').textContent=hasData?selected.some(a=>a.closing===null)?'Saldo offen':euros(sum):'Keine Daten';
    el('cashflow').replaceChildren();
    for(const [key,label,value] of [['in','↙ Einnahmen',total('in')],['out','↗ Ausgaben',-total('out')]]){
      const part=node('button',label);
      part.title='Buchungen anzeigen';
      part.onclick=()=>{
        allTime=false;
        focusGroup=null;
        el('search').value='';
        el('kind').value=key;
        limit=30;
        drawEntries();
        financePage('buchungen');
      };
      part.append(node('strong',euros(value||0)));
      el('cashflow').append(part);
    }
    const latest=[...selected.map(a=>a.until),lastSync].filter(Boolean).sort().at(-1);
    el('dataLabel').textContent=(account||'Alle Konten')+(latest?' · Stand '+pretty(latest):' · Details');
    el('coverage').textContent=(hasData?'Aus vorhandenen Konten berechnet'+(latest&&latest<end?' · Stand '+pretty(latest):''):'Kein Auszug')+
      (estimated?' · Zeitraum vorläufig':'')+(reports.some(a=>a.source==='csv')?' · CSV teils unvollständig':'');
    identify(expenses(rows));
    pendingRows=expenses(rows).filter(r=>classify(r)==='Nicht zugeordnet');
    const historyRows=allExpenses();
    const remaining=historyRows.filter(r=>classify(r)==='Nicht zugeordnet').length;
    el('finBot').classList.toggle('pending',remaining>0);
    el('botTitle').textContent=remaining===0?'Alles zugeordnet':remaining===1?'1 Ausgabe offen':remaining+' Ausgaben offen';
    el('botText').textContent=remaining?'Alle Monate · Jetzt sortieren':'Statistiken ansehen';
    el('openSort').textContent=pendingRows.length?'Sortieren · '+pendingRows.length+' offen':'Buchungen sortieren';
    // Ausgänge sind bereits negativ. Nur offene Vormerkungen separat abziehen.
    const net=total('in')+total('out');
    const later=showDues(start,end);
    showBills(start,end,net,hasData,later,historyRows);
    stats(rows,net,m);
    charts(rows,start,end);
    const accounts = el('accounts');
    const scroll=accounts.scrollLeft;
    accounts.replaceChildren();
    for(const a of all.length ? [{name:''},...all] : []){
      const button = node('button',a.name||'Alle Konten');
      button.setAttribute('aria-pressed',String(a.name===account));
      button.append(node('span',a.name?(a.closing===null?'–':euros(a.closing)):all.some(x=>x.closing===null)?'–':euros(all.reduce((s,x)=>s+x.closing,0))));
      button.onclick = ()=>{account=a.name;limit=30;renderBank();accounts.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};
      accounts.append(button);
    }
    accounts.scrollLeft=scroll;
    el('finAccount').replaceChildren(new Option('Alle Konten',''),...all.map(a=>new Option(a.name,a.name)));
    el('finAccount').value=account;
    monthRows=rows;
    archive=null;
    drawEntries();
  }
  // Eingaben filtern nur die Liste, nicht bei jedem Buchstaben alle Diagramme neu aufbauen.
  function drawEntries(){
    if(allTime&&!archive){
      archive=statements.flatMap(a=>a.rows.map(r=>({...r,account:a.name,date:a.month+'-'+r.day})))
        .concat(extra).filter(r=>!account||r.account===account).sort((a,b)=>b.date.localeCompare(a.date));
      identify(expenses(archive));
    }
    const rows=allTime?archive:monthRows;
    const category=bookingKind;
    const query=normalized(el('search').value);
    const number=query.replace(/[\s€]/g,'').replace(/\.(?=\d{3}(?:,|$))/g,'').replace(',','.');
    const cents=/^[+-]?\d+(?:\.\d{1,2})?$/.test(number)?Math.round(Number(number)*100):null;
    el('allTime').setAttribute('aria-pressed',String(allTime));
    el('allTime').textContent=allTime?'✓ Alle Monate':'Alle Monate';
    const active=!!(query||allTime||focusGroup||el('kind').value);
    el('clearSearch').hidden=!active;
    el('searchTotal').hidden=!active;
    el('clearGroup').hidden=!focusGroup;
    if(focusGroup) el('clearGroup').textContent=focusGroup.label+' ×';
    const filtered = rows.filter(r=>(!focusGroup||(focusGroup.field==='category'?classify(r):(r.vendor||r.title))===focusGroup.label)&&(!el('kind').value || category(r)===el('kind').value) &&
      (cents!==null?(/^[+-]/.test(number)?r.value===cents:Math.abs(r.value)===cents):
        !query||normalized([r.title,r.vendor,r.account,r.type,pretty(r.date),category(r)==='out'?classify(r):''].join(' ')).includes(query)));
    const sums={in:0,out:0,transfer:0};
    for(const r of filtered) sums[category(r)]+=r.value;
    const totals=[];
    if(sums.in) totals.push(euros(sums.in)+' eingegangen');
    if(sums.out) totals.push(euros(-sums.out)+' ausgegeben');
    if(filtered.some(r=>r.internal)) totals.push(euros(sums.transfer)+' Umbuchungssaldo');
    el('searchTotal').textContent=totals.join(' · ');
    el('count').textContent = String(filtered.length);
    el('entries').textContent = filtered.length ? '' : 'Keine passenden Buchungen';
    for(const r of filtered.slice(0,limit)){
      const line = node('div','');
      line.className = 'row '+category(r);
      const info = node('div',r.vendor?r.title+' · '+r.vendor:r.title);
      info.append(node('small',(allTime?pretty(r.date):pretty(r.date).slice(0,5))+' · '+r.account+' · '+(r.internal?'Umbuchung':r.type)));
      if(r.value<0&&!r.internal) categoryEditor(r,info);
      line.append(node('i',r.internal?'⇄':(r.vendor||r.title).slice(0,1).toUpperCase()),info,node('span',(r.value>0?'+':'')+euros(r.value)));
      el('entries').append(line);
    }
    el('more').hidden = filtered.length<=limit;
  }
  el('more').onclick = ()=>{limit+=30;drawEntries();};
  el('allTime').onclick=()=>{allTime=!allTime;limit=30;drawEntries();};
  el('clearSearch').onclick=()=>{
    allTime=false;
    focusGroup=null;
    el('kind').value=el('search').value='';
    limit=30;
    drawEntries();
  };
  el('search').oninput = el('kind').onchange = ()=>{limit=30;drawEntries();};
  el('month').onchange = ()=>{chosen=true;limit=30;finance();};

  // Zwei Kalender je Profil. Für einzelne Haken nur das geänderte Feld übertragen.
  const gymStore=pb.collection('tag_gym');
  const metrics={weight:['Gewicht','kg'],fat:['KFA','%'],waist:['Taille','cm']};
  let gymDays=[],gymMonth=today().slice(0,7),metric='weight',gymBusy=false;
  const gymRows=()=>gymDays.filter(r=>r.person===el('gymPerson').value);
  const gymDay=date=>gymRows().find(r=>r.day.startsWith(date));
  const metricValue=(n,key)=>n?(n/10).toLocaleString('de-DE',{maximumFractionDigits:1})+' '+metrics[key][1]:'–';
  async function saveGym(date,data,person=el('gymPerson').value){
    if(gymBusy||date>today()) return;
    gymBusy=true;
    const old=gymDays.find(r=>r.person===person&&r.day.startsWith(date));
    el('status').textContent='';
    el('gymView').setAttribute('aria-busy','true');
    try{
      const changed=old?await gymStore.update(old.id,data):
        await gymStore.create({person,day:date+' 00:00:00.000Z',...data});
      gymDays=gymDays.filter(r=>r.id!==changed.id).concat(changed);
      if(!('workout' in data)&&!('nutrition' in data)) el('measureForm').hidden=true;
      drawGym();
      if(person===owner&&date===today()&&(data.workout||data.nutrition)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        el('companion').querySelector('.bot').animate([{transform:'translateY(0)'},{transform:'translateY(-13px) rotate(7deg)'},{transform:'none'}],{duration:480});
      }
    }catch(error){
      if(error.status===401) return location.reload();
      el('status').textContent='Speichern fehlgeschlagen. Bitte aktualisieren und erneut versuchen.';
      el('status').scrollIntoView();
    }finally{gymBusy=false;el('gymView').removeAttribute('aria-busy');}
  }
  // Gleiche Wochentage vergleichen, auch über Monats- und Jahresgrenzen hinweg.
  function drawWeek(now){
    const todayIndex=dayNumber(now),start=todayIndex-(new Date(now+'T12:00Z').getUTCDay()+6)%7;
    const rows=gymRows().map(r=>({...r,index:dayNumber(r.day.slice(0,10))}));
    const box=el('weekRows');
    box.replaceChildren();
    for(const [key,title] of [['workout','Training'],['nutrition','Ernährung']]){
      const count=offset=>rows.filter(r=>r[key]&&r.index>=start-offset&&r.index<=todayIndex-offset).length;
      const line=node('div',title);
      line.append(node('b',count(0)+' / '+(todayIndex-start+1)),node('small','Vorwoche '+count(7)));
      box.append(line);
    }
    const shortDate=n=>pretty(new Date(n*86400000).toISOString().slice(0,10)).slice(0,6);
    el('weekRange').textContent=shortDate(start)+' – '+shortDate(todayIndex)+' · Vorwoche bis zum gleichen Wochentag';
  }
  function drawGym(){
    const first=new Date(gymMonth+'-01T12:00:00Z');
    const days=+previousDay(monthShift(gymMonth,1)+'-01').slice(8);
    const offset=(first.getUTCDay()+6)%7;
    const now=today();
    el('gymWeek').hidden=gymMonth!==now.slice(0,7);
    drawWeek(now);
    el('gymNext').disabled=gymMonth>=now.slice(0,7);
    el('gymMonthName').textContent=first.toLocaleDateString('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});
    const own=gymDays.find(r=>r.person===owner&&r.day.startsWith(now));
    el('doWorkout').setAttribute('aria-pressed',String(!!own?.workout));
    el('doNutrition').setAttribute('aria-pressed',String(!!own?.nutrition));
    el('assistWorkout').querySelector('span').textContent=own?.workout?'Training zurücknehmen':'Training abhaken';
    const both=gymRows().filter(r=>r.day.startsWith(gymMonth)&&r.workout&&r.nutrition).length;
    el('gymScore').textContent=both===1?'1 Tag mit beiden Haken':both+' Tage mit beiden Haken';
    for(const key of ['workout','nutrition']){
      const box=el(key);
      box.replaceChildren(...['Mo','Di','Mi','Do','Fr','Sa','So'].map(day=>node('small',day)));
      for(let i=0;i<offset;i++) box.append(node('span',''));
      let count=0;
      for(let i=1;i<=days;i++){
        const date=gymMonth+'-'+String(i).padStart(2,'0');
        const done=!!gymDay(date)?.[key];
        if(done) count++;
        const button=node('button',String(i));
        button.disabled=date>now;
        if(date===now) button.setAttribute('aria-current','date');
        button.setAttribute('aria-pressed',String(done));
        button.setAttribute('aria-label',(key==='workout'?'Training ':'Ernährung ')+pretty(date));
        button.onclick=()=>saveGym(date,{[key]:!done});
        box.append(button);
      }
      el(key+'Sum').textContent=count+(count===1?' Tag':' Tage');
    }
    drawMetrics();
  }
  function drawMetrics(){
    const data=gymRows().filter(r=>Object.keys(metrics).some(key=>r[key])).sort((a,b)=>a.day.localeCompare(b.day));
    el('metricTabs').replaceChildren();
    for(const [key,[label]] of Object.entries(metrics)){
      const button=node('button',label);
      button.append(node('strong',metricValue(data.filter(r=>r[key]).at(-1)?.[key],key)));
      button.setAttribute('aria-pressed',String(key===metric));
      button.onclick=()=>{metric=key;drawMetrics();};
      el('metricTabs').append(button);
    }
    const points=data.filter(r=>r[metric]);
    const chart=el('trend');
    chart.textContent=points.length?'':'Noch keine Messung. Trage deinen ersten Wert ein.';
    el('metricNote').textContent='';
    if(points.length){
      const values=points.map(r=>r[metric]),low=Math.min(...values),high=Math.max(...values);
      const delta=values.at(-1)-values[0];
      const begin=dayNumber(shortISO(points[0])),duration=dayNumber(shortISO(points.at(-1)))-begin;
      const coords=points.map(r=>[duration?12+576*(dayNumber(shortISO(r))-begin)/duration:300,high===low?79:140-122*(r[metric]-low)/(high-low)]);
      function svg(tag,attrs){
        const part=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for(const [key,v] of Object.entries(attrs)) part.setAttribute(key,v);
        return part;
      }
      const graph=svg('svg',{viewBox:'0 0 600 158','aria-hidden':'true'});
      graph.append(svg('polyline',{points:coords.map(c=>c.join(',')).join(' '),fill:'none',stroke:'currentColor','stroke-width':4}));
      coords.forEach(([cx,cy],i)=>{
        const dot=svg('circle',{cx,cy,r:6,fill:'currentColor'});
        const tip=svg('title',{});
        tip.textContent=short(points[i])+' · '+metricValue(values[i],metric);
        dot.append(tip);graph.append(dot);
      });
      chart.append(graph);
      el('metricNote').textContent=points.length===1?'Erste Messung am '+short(points[0]):
        short(points[0])+' – '+short(points.at(-1))+' · '+(delta?(delta>0?'+':'')+metricValue(delta,metric):'Unverändert');
    }
    const list=el('measureList');
    list.textContent=data.length?'':'Keine Messungen';
    for(const r of data.reverse()){
      const button=node('button',short(r)+' · '+Object.keys(metrics).map(k=>metricValue(r[k],k)).join(' / '));
      button.onclick=()=>openMeasure(shortISO(r));
      list.append(button);
    }
  }
  const shortISO=r=>r.day.slice(0,10);
  const measures=el('measureForm');
  function openMeasure(date){
    const row=gymDay(date);
    measures.hidden=false;
    measures.elements.day.value=date;
    measures.elements.day.max=today();
    for(const key of Object.keys(metrics)) measures.elements[key].value=row?.[key]?row[key]/10:'';
    measures.scrollIntoView({block:'nearest'});
  }
  measures.elements.day.onchange=e=>{if(e.target.value) openMeasure(e.target.value);};
  measures.onsubmit=e=>{
    e.preventDefault();
    const date=measures.elements.day.value;
    const data=Object.fromEntries(Object.keys(metrics).map(k=>[k,Math.round(Number(measures.elements[k].value)*10)]));
    if(!Object.values(data).some(Boolean)&&(!gymDay(date)||!confirm('Messwerte für diesen Tag entfernen?'))) return;
    saveGym(date,data);
  };
  el('measureNew').onclick=()=>openMeasure(today());
  el('cancelMeasure').onclick=()=>{measures.hidden=true;};
  el('gymPerson').onchange=()=>{measures.hidden=true;drawGym();};
  el('gymNow').onclick=()=>{gymMonth=today().slice(0,7);drawGym();};
  el('gymBack').onclick=()=>{gymMonth=monthShift(gymMonth,-1);drawGym();};
  el('gymNext').onclick=()=>{gymMonth=monthShift(gymMonth,1);drawGym();};
  // Die Startseite rechnet immer mit dem aktuellen Tag, unabhängig vom Finanzfilter.
  let bankTime=0, bankWarning='', dashboardDay='', expandedPayments=false;
  // Eine gemeinsame Zeichnung für Start, Aktionsmenü und Sortierhilfe.
  for(const stage of document.querySelectorAll('.stage,.miniFriend')){
    stage.append(el('friendArt').content.cloneNode(true));
  }
  for(const close of document.querySelectorAll('.dismiss')) close.onclick=()=>close.closest('dialog').close();
  el('companion').onclick=()=>el('assistant').showModal();
  el('moneyDetails').onclick=()=>el('budgetSheet').showModal();
  el('assistTasks').onclick=el('settingsTasks').onclick=()=>{
    el('assistant').close();
    el('settings').close();
    el('taskSheet').showModal();
  };
  el('assistSort').onclick=()=>{
    el('assistant').close();
    el('sortRange').value='all';
    drawBoard();
    sorter.showModal();
  };
  el('assistBudget').onclick=()=>{el('assistant').close();el('moneyDetails').click();};
  el('assistBill').onclick=()=>{openFinance('bills');el('newBill').click();};
  el('assistWorkout').onclick=()=>{el('assistant').close();quickCheck('workout');};
  function openFinance(target,date){
    account='';
    chosen=true;
    el('month').value=payMonth(date||today());
    finance();
    financePage(target==='goalCard'?'statistiken':'rechnungen');
    if(target==='goalCard') switchPanel('statsSwitch','goalCard');
    else switchPanel('billSwitch',target==='later'?'later':'bills');
    if(target==='suggestions') el(target).open=true;
    el(target).scrollIntoView({block:'start'});
  }
  el('managePayments').onclick=()=>openFinance('bills');
  el('reviewBills').onclick=()=>openFinance('suggestions');
  el('goalLink').onclick=()=>openFinance('goalCard');
  el('morePayments').onclick=()=>{expandedPayments=!expandedPayments;drawHome();};
  function budgetFor(balances,payments,end){
    const held=new Map();
    for(const row of payments){
      if(row.date>=end) continue;
      held.set(row.pocket,(held.get(row.pocket)||0)+row.cents);
    }
    const parts=[];
    for(const [name,value] of held){
      const cover=name==='Hauptkonto'?0:Math.min(value,Math.max(0,balances.get(name)||0));
      parts.push({name,value,cover});
    }
    const hold=parts.reduce((sum,p)=>sum+p.value-p.cover,0);
    const main=balances.get('Hauptkonto');
    return {hold,parts,main,free:main==null?null:main-hold};
  }
  // Reines Rechenbeispiel. Der Betrag verlässt das Gerät nicht.
  let trialBalance=null,trialDays=0;
  function showTrial(){
    const price=el('trialPrice'),out=el('trialResult');
    if(!price.validity.valid){out.textContent='Gib einen positiven Betrag mit höchstens zwei Nachkommastellen ein.';return;}
    if(!price.value){out.textContent='';return;}
    if(trialBalance===null){out.textContent='Kontostand fehlt';return;}
    const rest=trialBalance-Math.round(price.valueAsNumber*100);
    out.textContent=rest<0?euros(-rest)+' über dem Budget':euros(rest)+' übrig'+
      (trialDays?' · '+euros(Math.floor(rest/trialDays))+' pro Tag':'');
  }
  el('trialPrice').oninput=showTrial;
  el('clearTrial').onclick=()=>{el('trialPrice').value='';showTrial();el('trialPrice').focus();};
  el('budgetSheet').onclose=()=>{
    el('trialPrice').value='';
    el('trial').open=false;
    showTrial();
  };
  function drawHome(){
    const now=today();
    dashboardDay=now;
    const month=now.slice(0,7);
    const next=salaryDates.has(month)&&salaryDates.get(month)<=now?monthShift(month,1):month;
    const end=previousDay(monthShift(next,1)+'-01');
    const days=Math.max(0,dayNumber(end)-dayNumber(now));
    const history=allExpenses();
    const since=bills.reduce((start,b)=>b.start<start?b.start:start,month);
    const scheduled=instances(since+'-01',monthShift(month,3)+'-01',history,'').filter(r=>!r.paid);
    const items=scheduled.concat(deferred.filter(d=>!d.paid).map(d=>({...d,date:d.due.slice(0,10)})))
      .sort((a,b)=>a.date.localeCompare(b.date));
    const balances=new Map(liveAccounts.filter(a=>Number.isInteger(a.balance)).map(a=>[a.name,a.balance]));
    let stamp=bankTime?new Date(bankTime).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Berlin'}):'';
    const latest=statements.filter(s=>s.name==='Hauptkonto').sort((a,b)=>b.month.localeCompare(a.month))[0];
    if(!balances.has('Hauptkonto')&&latest){
      stamp='laut Auszug vom '+latest.until;
      for(const report of statements.filter(a=>a.until===latest.until)) balances.set(report.name,report.closing);
    }
    // Am erwarteten Zahltag heutige Posten bis zum erkannten Eingang einplanen.
    const {hold,parts,main,free}=budgetFor(balances,items,days?end:monthShift(month,1)+'-01');
    trialBalance=free;
    trialDays=days;
    showTrial();
    el('available').textContent=free===null?'Stand fehlt':euros(free);
    el('available').classList.toggle('wideSum',el('available').textContent.length>10);
    el('payday').textContent=days?'Noch '+days+(days===1?' Tag':' Tage')+' · voraussichtlich '+pretty(end):'Gehalt heute erwartet';
    el('daily').textContent=free===null||!days?'–':euros(Math.floor(Math.max(0,free)/days));
    el('hold').textContent=euros(hold);
    const detail=el('breakdown');
    detail.replaceChildren(node('div','Hauptkonto · '+(main==null?'kein Stand':euros(main))));
    for(const part of parts){
      detail.append(node('div',part.name+' · '+euros(part.value)+' offen'+(part.name==='Hauptkonto'?'':', davon '+euros(part.cover)+' gedeckt')));
    }
    detail.append(node('p','Reserviert sind bestätigte Rechnungen und offene Käufe vor dem erwarteten Gehalt, inklusive Rückständen. Andere Pockets decken nur ihre eigenen Zahlungen. Sparraten und unbestätigte Vorschläge sind nicht abgezogen.'));
    el('asAt').textContent=(stamp?'Stand '+stamp:'Kein Kontostand')+(bankWarning?' · '+bankWarning:'');
    el('perDay').textContent=free===null||!days?el('payday').textContent:el('daily').textContent+' pro Tag';
    el('standWarning').hidden=!bankWarning&&(!stamp||lastSync===now);
    el('standWarning').textContent=bankWarning||el('asAt').textContent;
    const nextDue=items[0],button=el('nextDue');
    const due=nextDue?.date;
    const when=due<now?'Überfällig':due===now?'Heute':due&&dayNumber(due)-dayNumber(now)===1?'Morgen':due?pretty(due).slice(0,5):'';
    button.querySelector('span').textContent=nextDue?when+' · '+nextDue.title:'Keine Fälligkeiten';
    button.querySelector('b').textContent=nextDue?euros(nextDue.cents):'';
    button.classList.toggle('late',!!due&&due<now);
    el('companion').classList.toggle('reminder',!!due&&dayNumber(due)-dayNumber(now)<=1);
    button.onclick=()=>openFinance(nextDue?.provider?'later':'bills',due);
    const preview=el('duePreview');
    preview.textContent=items.length?'':'Keine offenen Termine in den nächsten Wochen.';
    for(const item of items.slice(0,expandedPayments?items.length:4)){
      const late=item.date<now;
      const button=node('button','');
      button.className='dueLink'+(late?' late':'');
      const date=node('span',item.date.slice(8));
      date.append(node('small',new Date(item.date+'T12:00Z').toLocaleDateString('de-DE',{month:'short'})));
      const info=node('span',item.title);
      const when=late?'Überfällig':item.date===now?'Heute':dayNumber(item.date)-dayNumber(now)===1?'Morgen':item.pocket;
      info.append(node('small',(item.provider||item.kind)+' · '+when));
      button.append(date,info,node('strong',euros(item.cents)));
      button.onclick=()=>openFinance(item.provider?'later':'bills',item.date);
      preview.append(button);
    }
    el('morePayments').hidden=items.length<=4;
    el('morePayments').textContent=expandedPayments?'Weniger anzeigen':'Alle '+items.length+' Termine anzeigen';
    const proposals=recurring(history).length;
    el('reviewBills').hidden=!proposals;
    el('reviewBills').textContent=proposals+' mögliche Fixkosten prüfen ↗';
    document.querySelector('.homeGoal').hidden=!goal;
    if(goal){
      el('homeSaved').textContent=el('saved').textContent+' '+el('target').textContent;
      el('homeBar').value=el('progress').value;
      el('homePlan').textContent=el('goalInfo').textContent;
    }
  }
  function quickCheck(field){
    const date=today();
    const row=gymDays.find(r=>r.person===owner&&r.day.startsWith(date));
    saveGym(date,{[field]:!row?.[field]},owner);
  }
  el('doWorkout').onclick=()=>quickCheck('workout');
  el('doNutrition').onclick=()=>quickCheck('nutrition');
  function refreshDate(){
    if(owner&&dashboardDay&&dashboardDay!==today()&&!busy&&!gymBusy) run(load);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refreshDate();});
  setInterval(refreshDate,60000);

  async function load(){
    const [tasks,shared,ledger,training,bank,goals,labelsData,dues,series,marks,gym,budgetData] = await Promise.all([
      pb.collection('tag_tasks').getFullList({sort:'done,-created'}),
      pb.collection('home_todos').getFullList({filter:'list="gemeinsam"',sort:'done,-created'}),
      pb.collection('tag_money').getFullList({sort:'-day'}),
      pb.collection('tag_training').getFullList({sort:'-day'}),
      pb.collection('tag_statements').getFullList(),
      pb.collection('tag_goal').getFullList(),pb.collection('tag_categories').getFullList(),dueCollection.getFullList({sort:'due'}),
      billStore.getFullList(),paymentStore.getFullList(),gymStore.getFullList(),
      pb.collection('tag_budgets').getFullList().catch(()=>[])
    ]);
    const open = [...tasks,...shared].filter(t=>!t.done);
    el('brief').textContent=open.length+' offen';
    list('todo',tasks,'tag_tasks');
    list('shared',shared,'home_todos');
    gymDays=gym;
    drawGym();
    el('oldTraining').hidden=!training.length;
    list('history',training,'tag_training',r=>short(r)+' · '+r.title+' · '+r.sets+' × '+r.reps+' · '+(r.grams/1000).toLocaleString('de-DE')+' kg');
    statements = bank.map(row=>JSON.parse(row.payload));
    deferred=dues.map(d=>d.due.slice(0,10)<settledBefore?{...d,paid:true}:d);
    bills=series;
    paidBills=marks;
    goal=goals[0];
    budgets=budgetData;
    overrides=new Map(labelsData.map(item=>[item.booking,item]));
    el('knownLabels').replaceChildren(...labels().map(name=>new Option(name,name)));
    money = ledger;
    if(!chosen) el('month').value=payMonth(today());
    bankStatus();
    finance();
  }
  for(const id of ['tasks','money']){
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

        await pb.collection('tag_'+id).create(data);
        if(id==='money'){chosen=true;el('month').value=payMonth(data.day.slice(0,10));}
        form.reset();
        if(data.day) form.elements.day.value = today();
        await load();
      });
    };
  }
  // Nur für kurze otpauth-Adressen: QR-Version 6, Fehlerkorrektur M, Maske 0.
  // Keine Schlüssel in Bild-URLs, Netzwerkanfragen oder persistenten Speichern.
  function drawSetupCode(secret){
    if(!/^[A-Z2-7]{32}$/.test(secret)) throw Error('Ungültiger Schlüssel');
    const label=el('auth').elements.identity.value.trim().split('@')[0]
      .replace(/[^a-zA-Z0-9._-]/g,'').slice(0,18)||'Wir';
    const uri='otpauth://totp/Mein%20Tag:'+label+'?secret='+secret+'&issuer=Mein%20Tag';
    const payload=new TextEncoder().encode(uri);
    if(payload.length>106) throw Error('QR-Inhalt zu lang');
    // Byte-Modus, acht Längenbits, vier Abschlussbits und Füllwörter.
    const bytes=[0x40|(payload.length>>4)];
    let prev=payload.length;
    for(const value of payload){
      bytes.push(((prev&15)<<4)|(value>>4));
      prev=value;
    }
    bytes.push((prev&15)<<4);
    for(let i=0;bytes.length<108;i++) bytes.push(i%2?17:236);

    // Vier Reed-Solomon-Blöcke mit je 27 Daten- und 16 Prüfwörtern.
    function mul(a,b){
      let product=0;
      while(b){
        if(b&1) product^=a;
        a=(a<<1)^((a&128)?0x11d:0);
        b>>=1;
      }
      return product;
    }
    const poly=[1];
    for(let i=0,root=1;i<16;i++,root=mul(root,2)){
      poly.push(0);
      for(let j=poly.length-1;j>0;j--) poly[j]^=mul(poly[j-1],root);
    }
    const words=[];
    for(let i=0;i<4;i++){
      const data=bytes.slice(i*27,i*27+27);
      const block=data.concat(Array(16).fill(0));
      for(let j=0;j<27;j++){
        const lead=block[j];
        for(let k=0;k<=16;k++) block[j+k]^=mul(lead,poly[k]);
      }
      data.concat(block.slice(27)).forEach((value,k)=>{words[k*4+i]=value;});
    }
    const size=41,grid=Array.from({length:size},()=>Array(size).fill(null));
    function marker(x,y,radius){
      for(let j=-radius;j<=radius;j++) for(let i=-radius;i<=radius;i++){
        const d=Math.max(Math.abs(i),Math.abs(j));
        if(grid[y+j]&&x+i>=0&&x+i<size) grid[y+j][x+i]=radius===4?d===3||d<2:d!==1;
      }
    }
    marker(3,3,4);marker(37,3,4);marker(3,37,4);marker(34,34,2);
    for(let i=8;i<33;i++) grid[i][6]=grid[6][i]=i%2===0;
    for(let i=0;i<15;i++){
      const bit=!!(0x5412&(1<<i));
      grid[i<6?i:i<8?i+1:i+26][8]=bit;
      grid[8][i<8?40-i:i===8?7:14-i]=bit;
    }
    grid[33][8]=true;
    let pos=0,up=true;
    for(let x=40;x>0;x-=2){
      if(x===6) x--;
      for(let step=0;step<size;step++){
        const y=up?40-step:step;
        for(const col of [x,x-1]){
          if(grid[y][col]!==null) continue;
          const bit=((words[pos>>3]||0)>>(7-pos%8))&1;
          grid[y][col]=Boolean(bit)!==((y+col)%2===0);
          pos++;
        }
      }
      up=!up;
    }
    const canvas=el('setupQR'),ctx=canvas.getContext('2d');
    ctx.fillStyle='white';
    ctx.fillRect(0,0,490,490);
    ctx.fillStyle='black';
    grid.forEach((row,y)=>row.forEach((dark,x)=>{
      if(dark) ctx.fillRect((x+4)*10,(y+4)*10,10,10);
    }));
  }
  function clearSetup(){
    el('setupQR').width=490;
    el('setupQR').hidden=true;
    el('setupKey').textContent='';
    el('manualKey').open=false;
    el('manualKey').hidden=true;
  }
  window.addEventListener('pagehide',clearSetup);
  async function enter(){
    const profile=await auth('session');
    owner=profile.name;
    el('gymPerson').value=owner;
    if(!el('homeView').hidden) el('heading').textContent='Hallo, '+owner;
    el('connectBank').hidden=owner!=='Daniel';
    clearSetup();
    el('factor').hidden=true;
    await load();
    el('login').hidden=true;
    el('private').hidden=el('openSettings').hidden=false;
  }
  el('auth').onsubmit=event=>{
    event.preventDefault();
    const form=event.target;
    run(async()=>{
      const values=Object.fromEntries(new FormData(form));
      form.elements.password.value='';
      const {setup}=await auth('login',values);
      el('auth').hidden=true;
      el('factor').hidden=false;
      el('inviteLabel').hidden=!setup;
      el('codeLabel').hidden=setup;
      clearSetup();
      el('stepInfo').textContent=setup?'Einmalig den persönlichen Einrichtungscode eingeben.':'Gib den aktuellen sechsstelligen Code aus deiner Authenticator-App ein.';
    });
  };
  el('factor').onsubmit=event=>{
    event.preventDefault();
    run(async()=>{
      const request=auth('verify',{invite:el('invite').value,code:el('otp').value});
      el('invite').value=el('otp').value='';
      const result=await request;
      if(result.setupKey){
        el('inviteLabel').hidden=true;
        el('setupKey').textContent=result.setupKey;
        el('manualKey').hidden=el('codeLabel').hidden=false;
        try{
          drawSetupCode(result.setupKey);
          el('setupQR').hidden=false;
          el('stepInfo').textContent='Öffne in der Authenticator-App „Konto hinzufügen“ und scanne den QR-Code. Gib danach den sechsstelligen Code ein. Halte den QR-Code geheim.';
        }catch{
          el('manualKey').open=true;
          el('stepInfo').textContent='Füge den Schlüssel in der Authenticator-App als zeitbasiertes Konto hinzu.';
        }
      }else await enter();
    });
  };
  dates();
  el('month').value=today().slice(0,7);
  el('refresh').onclick=()=>{el('budgetSheet').close();run(load);};
  run(async()=>{try{await enter();}catch(e){if(e.status!==401) throw e;}});
  // Auch eine bereits geöffnete PWA soll neue Versionen bemerken.
  if('serviceWorker' in navigator){
    const sw=navigator.serviceWorker;
    let controlled=!!sw.controller, pending=false, reloading=false, checking=false;
    let retry, registration, lastCheck=0;
    function hasDraft(){
      if(!el('login').hidden){
        return !el('factor').hidden||Array.from(el('auth').querySelectorAll('input')).some(field=>field.value);
      }
      return ['billForm','dueForm','goalForm','measureForm'].some(id=>!el(id).hidden)||
        !!el('tasks').elements.title.value||!!el('money').elements.title.value||!!el('money').elements.amount.value;
    }
    function applyUpdate(){
      clearTimeout(retry);
      if(!pending||reloading||document.hidden||!navigator.onLine) return;
      if(busy||gymBusy||saving||hasDraft()||document.querySelector('dialog[open]')){
        retry=setTimeout(applyUpdate,1000);
        return;
      }
      reloading=true;
      location.reload();
    }
    sw.addEventListener('controllerchange',()=>{
      if(!sw.controller) return;
      // Bei der Erstinstallation ist die geladene Seite bereits aktuell.
      if(controlled) pending=true;
      controlled=true;
      applyUpdate();
    });
    async function checkUpdate(){
      if(document.hidden||!navigator.onLine) return;
      if(pending) return applyUpdate();
      if(checking||Date.now()-lastCheck<3000) return;
      checking=true;
      lastCheck=Date.now();
      try{
        if(!registration) registration=await sw.register('/sw.js',{updateViaCache:'none'});
        else await registration.update();
      }
      catch{lastCheck=0;} // Bei Netzfehlern die geladene Version weiterverwenden.
      finally{checking=false;}
    }
    checkUpdate();
    document.addEventListener('visibilitychange',checkUpdate);
    window.addEventListener('focus',checkUpdate);
    window.addEventListener('online',checkUpdate);
    setInterval(checkUpdate,60000);
  }
})();

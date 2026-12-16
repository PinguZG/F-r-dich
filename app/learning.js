// Learning · Fachabi 2027, lokaler Lernstand je Konto, Wiederholung nach 1/3/7 Tagen.
(() => {
  const root = document.getElementById('lyApp');
  const data = window.WIR_LEARNING;
  const lp = 'https://www.lehrplanplus.bayern.de/';
  const sources = {
    ma: [
      ['ISB · Aufgaben und Materialien', lp+'serviceinformation/l344131'],
      ['LehrplanPLUS · Jahrgangsprofil', lp+'jahrgangsstufenprofil/fos/12'],
      ['Studyflix · Binomialverteilung üben', 'https://studyflix.de/wirtschaftsingenieurwesen/binomialverteilung-ubung-1588/aufgaben'],
      ['Studyflix · Kreuzprodukt üben', 'https://studyflix.de/mathematik/kreuzprodukt-vektorprodukt-2254/aufgaben'],
      ['StudySmarter · Kurvendiskussion', 'https://www.studysmarter.de/schule/mathe/analysis/kurvendiskussion/'],
      ['StudySmarter · Funktionsscharen', 'https://www.studysmarter.de/schule/mathe/analysis/kurvendiskussion-funktionsschar/']
    ],
    de: [
      ['ISB · Aufgaben für Deutsch', lp+'serviceinformation/l446463'],
      ['LehrplanPLUS · Deutsch', lp+'fachlehrplan/fos/12/deutsch/gueltig_bis_26_27'],
      ['StudySmarter · Sachtextanalyse', 'https://www.studysmarter.de/schule/deutsch/textproduktion/sachtextanalyse/'],
      ['Studyflix · Erörterung am Beispiel', 'https://studyflix.de/deutsch/erorterung-beispiel-2793']
    ],
    en: [
      ['LehrplanPLUS · Englisch', lp+'fachlehrplan/fos/12/englisch'],
      ['StudySmarter · Comment', 'https://www.studysmarter.de/schule/englisch/englische-texte-schreiben/comment-schreiben-englisch/'],
      ['Studyflix · Reading-Aufgaben', 'https://studyflix.de/englisch/englische-texte-4381/aufgaben'],
      ['Studyflix · Mediation', 'https://studyflix.de/englisch/mediation-englisch-2688/video']
    ]
  };
  const names = {ma:'Mathematik', de:'Deutsch', en:'Englisch'};
  const icons = {ma:'∑', de:'Aa', en:'En'};
  const day = () => new Date().toLocaleDateString('sv-SE', {timeZone:'Europe/Berlin'});
  let key, state, subject, topic, deck, view, until, remaining, tick;
  const button = (action, label, cls='') => `<button type="button" class="${cls}" data-ly="${action}">${label}</button>`;
  const ids = group => data[group].map((_,i) => group+'-'+i);
  function topics(s) {
    return s === 'ma' ? [...ids(s), ...(state.path ? ids(state.path) : [])] : ids(s);
  }
  const all = () => Object.keys(names).flatMap(topics);
  const lesson = id => {
    const [group,i] = id.split('-');
    return data[group][i];
  };
  const known = id => !!state.cards[id]?.level;
  const due = id => !(state.cards[id]?.next > Date.now());
  const pending = () => all().filter(due).sort((a,b) => !!state.cards[b] - !!state.cards[a]);
  const bar = (n,total) => `<progress value="${n}" max="${total}" aria-label="${n} von ${total}"></progress>`;
  function save() {
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch { state.error = true; }
  }
  function home() {
    const done = state.day === day() ? state.today.filter(id=>all().includes(id)).length : 0;
    return `<div class="ly-hero">
      <img src="/advent/heartcat.png" alt=""><small>✦ FOS 12 · Bayern 2026/27</small>
      <h3>Tagesziel · ${Math.min(done,5)} / 5</h3>${bar(Math.min(5,done),5)}
      <div>${done>=5?'Ziel erreicht!': 'Fünf Karten für heute'}</div>
    </div>
    ${button('review',pending().length ? 'Karten lernen · '+pending().length+' offen →' : 'Alle Karten wiederholen →','ly-main')}
    <h3>Deine Fächer</h3>
    ${Object.entries(names).map(([s,name])=>{
      const list=topics(s), count=list.filter(known).length;
      return button('subject:'+s,`<i>${icons[s]}</i><span><b>${name}</b><small>${count} von ${list.length} Themen sicher</small>${bar(count,list.length)}</span>›`,'ly-row ly-'+s);
    }).join('')}
    <div class="ly-panel"><b>Mathe nach Ausbildungsrichtung</b>
      <div class="ly-flex">${[['','Basis'],['t','Technik'],['nt','Alle übrigen']].map(([p,label])=>button('path:'+p,label,p===state.path?'ly-main':'')).join('')}</div>
      <small>${state.path ? 'Analysis + '+(state.path==='t'?'Raumgeometrie':'Stochastik') : 'Basis enthält nur Analysis. Wähle deine Richtung für die weiteren Themen.'}</small>
    </div>
    <small>Auswahl zum Lehrplan der FOS 12 ohne viertes Prüfungsfach. Eigene Übungen mit Lösungen. Lernstand nur auf diesem Gerät.</small>`;
  }
  function plan() {
    const done = state.day===day() ? state.today.filter(id=>all().includes(id)) : [];
    const queue = pending().filter(id=>!done.includes(id));
    const groups = Object.keys(names).map(s=>queue.filter(id=>topics(s).includes(id)));
    const list = [...done];
    while(list.length<5 && groups.some(g=>g.length)) {
      for(const group of groups) if(group.length && list.length<5) list.push(group.shift());
    }
    return '<h3>Dein Tag</h3><p>Beantworte die Karte im Thema. Auch ein Versuch zählt zum Tagesziel.</p>'+
      list.map(id=>button('open:'+id,`<i>${done.includes(id)?'✓':'○'}</i><span>${lesson(id)[0]}</span>›`,'ly-row')).join('')+
      (list.length<5?'<small>Keine weiteren Karten fällig. Du kannst Themen frei wiederholen.</small>':'');
  }
  function overview() {
    return button('home','‹ Alle Fächer')+`<h3>${names[subject]}</h3>`+
      topics(subject).map((id,i)=>{
        const group=id.split('-')[0];
        const heading = subject==='ma' && id.endsWith('-0') ? `<h4>${({ma:'Analysis',t:'Raumgeometrie',nt:'Stochastik'})[group]}</h4>` : '';
        return heading+button('open:'+id,`<i>${known(id)?'✓':i+1}</i><span>${lesson(id)[0]}</span>›`,'ly-row');
      }).join('')+`<h3>Material & Übungen online</h3>`+
      sources[subject].map(([label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('');
  }
  function detail() {
    const [title,info,q,a,task,solution]=lesson(topic);
    const reviewing=view==='review';
    const list=reviewing ? [] : topics(subject);
    const next=list[list.indexOf(topic)+1];
    return (reviewing ? button('home','‹ Runde beenden')+`<small>Noch ${deck.length} Karten</small>` : button('subject:'+subject,'‹ '+names[subject]))+
      `<h3>${title}</h3>
      ${reviewing?'':`<div class="ly-panel"><b>Überblick</b><p>${info}</p></div>`}
      <div class="ly-panel ly-flip"><small>✦ Karteikarte</small><h3>${q}</h3>
      <details><summary>Antwort zeigen</summary><p>${a}</p>
      <div class="ly-flex">${button('again','Nochmal')}${button('yes','Gewusst ✓','ly-main')}</div></details></div>
      ${reviewing?'':`<div class="ly-panel"><b>Übungsaufgabe</b><p>${task}</p>
      <textarea aria-label="Deine Lösung" placeholder="Deine Lösung · nur für diese Ansicht"></textarea>
      <details><summary>Musterlösung</summary><p>${solution}</p></details></div>
      ${button(next?'open:'+next:'subject:'+subject,next?'Weiter zum nächsten Thema →':'Zur Themenliste','ly-main')}`}`;
  }
  function clockFace() {
    const time=until ? Math.max(0,Math.ceil((until-Date.now())/1000)) : remaining;
    return time ? String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0') : 'Geschafft!';
  }
  function render() {
    clearInterval(tick);
    let html;
    if(view==='home') html=home();
    else if(view==='plan') html=plan();
    else if(view==='subject') html=overview();
    else if(view==='timer') {
      html=`<div class="ly-panel ly-flip"><h3>Fokuszeit</h3><div class="ly-clock"><img src="/advent/heartcat.png" alt=""><strong>${clockFace()}</strong></div>
        <div class="ly-flex">${button('toggle',until?'Pause':'Start','ly-main')}${button('reset','Zurücksetzen')}</div>
        ${button('break','5 Minuten Pause')}</div>`;
      tick=setInterval(()=>{
        root.querySelector('strong').textContent=clockFace();
        if(until && until<=Date.now()){ until=0; remaining=0; render(); }
      },500);
    } else html=detail();
    root.innerHTML=`<nav class="ly-flex">${[['home','Übersicht'],['plan','Plan'],['review','Karten'],['timer','Fokus']].map(([v,label])=>button(v,label,view===v?'ly-main':'')).join('')}</nav>`+
      (state.error?'<small>Speichern auf diesem Gerät fehlgeschlagen.</small>':'')+html;
    root.closest('.screen').scrollTop=0;
    window.scrollTo(0,0);
  }
  root.addEventListener('click', e=>{
    const btn=e.target.closest('[data-ly]');
    if(!btn) return;
    const [act,arg]=btn.dataset.ly.split(':');
    if(act==='subject') { subject=arg; view=act; }
    else if(act==='path') { state.path=arg; save(); }
    else if(act==='open') { topic=arg; subject=Object.keys(names).find(s=>topics(s).includes(topic)); view=act; }
    else if(act==='review') {
      deck=pending();
      if(!deck.length) deck=all();
      topic=deck[0]; view=act;
    } else if(act==='yes'||act==='again') {
      const level=act==='yes'?Math.min(3,(state.cards[topic]?.level||0)+1):0;
      state.cards[topic]={level,next:Date.now()+[0,1,3,7][level]*86400000};
      if(state.day!==day()){state.day=day(); state.today=[];}
      if(!state.today.includes(topic)) state.today.push(topic);
      save();
      if(view!=='review') {
        btn.parentElement.textContent=level?'✓ Wiederholung in '+[0,1,3,7][level]+' Tag(en)':'Zum Wiederholen vorgemerkt';
        return;
      }
      deck.shift();
      if(!level && deck.length) deck.push(topic);
      topic=deck[0];
      if(!topic) view='home';
    } else if(act==='toggle') {
      if(until) { remaining=Math.max(0,Math.ceil((until-Date.now())/1000)); until=0; }
      else until=Date.now()+(remaining||1500)*1000;
    } else if(act==='reset'||act==='break') { until=0; remaining=act==='break'?300:1500; }
    else view=act;
    render();
  });
  document.addEventListener('wir:show',e=>{
    clearInterval(tick);
    if(e.detail!=='s-learning') return;
    const auth=window.WIR_PB.authStore;
    const id=(auth.record || auth.model)?.id;
    if(!id) return;
    if(key!=='learning:'+id) {
      key='learning:'+id;
      state={cards:{},path:'',today:[]};
      try { Object.assign(state,JSON.parse(localStorage.getItem(key))); } catch { state.error=true; }
      remaining=1500; until=0;
    }
    view='home'; render();
  });
})();

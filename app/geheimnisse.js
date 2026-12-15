// Kleine Geheimnisse – gemeinsame Handlung, eigene Kamera und Nahansichten.
(() => {
  const $=id=>document.getElementById('kg'+id);
  const pb=window.WIR_PB, canvas=$('Canvas'), stage=$('Stage');
  const rooms=['Der Musiksalon','Der Wintergarten','Die Sternwarte'];
  const names={book:'Bücherregal',desk:'Schreibschatulle',score:'Notenheft',piano:'Klavier',door:'Gartentür',pot:'Rosmarintopf',flowers:'Blütentisch',fountain:'Brunnen',safe:'Tresor',scope:'Fernrohr',stars:'Sternenuhr',map:'Himmelskarte'};
  const goals=[
    'Miras Brief an Leo endet mitten im Satz. „Den Rest findest du zwischen meinen Büchern …“',
    'Welcher Code öffnet die Schatulle am Schreibtisch?',
    'Das Sonnenrelief am Klavier hat dieselbe Form wie euer Fund.',
    'Im Notenheft entspricht die unterste Linie der ersten Taste, die oberste der vierten.',
    'Der Weg durch die grüne Tür ist frei, wenn ihr den passenden Schlüssel findet.',
    'Hinter der Tür duftet es nach Rosmarin. Etwas glänzt zwischen den Blättern.',
    'Dem Brunnen fehlt das Rad für den Wasserzulauf.',
    'Aus dem Wasser steigt eine Treppe zur Sternwarte. Dort wartet ein Tresor.',
    'Im Fernrohr ist eine runde Fassung leer.',
    'Wie wandern die Sterne über die Uhr? Die Himmelskarte kennt ihre Namen.'
  ];
  const inventory=[[],['note'],['sun'],[],['fern'],[],['wheel'],['order'],['lens'],['sky'],['letter']];
  const objects={
    note:['Lesezeichen','Drei goldene Monde, eine Sonne, vier kleine Sterne. Darunter steht „Zähle sie der Reihe nach.“'],
    sun:['Sonnenschlüssel','Ein winziger Schlüssel mit vier Strahlen. Er passt zum Klavier.'],
    fern:['Farnschlüssel','Am Bart ist ein Blatt eingraviert, genau wie an der Gartentür.'],
    wheel:['Messingrad','Das Ventil am Brunnen hat eine vierkantige Achse.'],
    order:['Emailleplakette','„Für den Tresor zähle die Blüten in dieser Reihenfolge.“ Rot · Weiß · Violett.'],
    lens:['Mondlinse','Geschliffenes Glas für das Fernrohr.'],
    sky:['Sternenfolge','Schwan → Bär → Fuchs → Hase'],
    letter:['Miras letzter Satz','„… denn als du im dunklen Garten meine Hand gesucht hast, wusste ich, wo ich zu Hause bin.“ Im Umschlag liegen zwei Fahrkarten. Ziel unbekannt.']
  };
  // Miniaturen für die Fundstücke. Alle Pfade sind lokale Illustrationen.
  function illustration(id){
    const paths={
      note:'<path fill="#9d4754" d="M37 4h26v56L50 49 37 60Z"/><path d="M42 8v42m16-42v42"/><path fill="#ffdc8c" d="m50 14 2 9 6 2-6 2-2 9-2-9-6-2 6-2Z"/>',
      sun:'<circle cx="32" cy="31" r="13"/><circle cx="32" cy="31" r="7"/><path stroke-width="5" d="M45 31h38m-4 0v11m-9-11v8"/>'+Array.from({length:8},(_,i)=>'<path transform="rotate('+45*i+' 32 31)" d="m29 15 3-7 3 7Z"/>').join(''),
      fern:'<path stroke-width="4" d="M27 32h55m-4 0v11m-10-11v7"/><path fill="#417e67" d="M46 32Q39 9 13 14Q16 42 46 32Z"/><path d="m18 18 27 14m-17-9v-6m7 10v-6m-8 2-5 3m12 1-5 4"/>',
      wheel:'<circle cx="50" cy="32" r="23" stroke-width="5"/><path stroke-width="3" d="M27 32h46M50 9v46M34 16l32 32m0-32L34 48"/><rect x="44" y="26" width="12" height="12" fill="#36283a"/>',
      order:'<rect x="6" y="15" rx="8" width="88" height="34" fill="#296960"/><path d="M10 32h6m68 0h6"/>'+['#ff696c','#fff4d5','#c597ef'].map((col,i)=>'<circle cx="'+(29+i*21)+'" cy="32" r="8" fill="'+col+'"/>').join(''),
      lens:'<circle cx="50" cy="32" r="26" fill="#25436a"/><circle cx="50" cy="32" r="21" fill="#43849a"/><path stroke="#bafcff" stroke-width="4" d="M35 32q1-12 14-15m10 27 4-5"/>',
      sky:'<path d="m6 45 21-24 23 14 16-21 27 22" stroke="#90acd9"/>'+[[6,45],[27,21],[50,35],[66,14],[93,36]].map(([x,y])=>'<path transform="translate('+x+' '+y+')" fill="#fff1bc" d="M0-6 2-1 6 0 2 1 0 6-2 1-6 0-2-1Z"/>').join(''),
      letter:'<path fill="#d6a168" d="M12 19 50 2 88 19v39H12Z"/><path fill="#fff1bc" d="M20 11h60v40H20Z"/><path stroke="#a97357" d="M30 19h40m-40 6h32m-32 6h25"/><path fill="#d69a60" d="M12 19 50 43 88 19v39H12Z"/><path fill="#f3c98b" d="M12 58 50 33 88 58Z"/><circle cx="50" cy="40" r="8" fill="#ad3d4c"/>'
    };
    return paths[id]?'<svg aria-hidden="true" width="100" height="64" viewBox="0 0 100 64" fill="none" stroke="#ffd681" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>':'';
  }
  const defaultTilt=.535;
  const clampTilt=value=>Math.max(.28,Math.min(1.22,value));
  let tilt=defaultTilt;
  let n=0,revision=-1,room=0,focus='',panel='',digits='',angle=.61,zoom=1,active=false,busy=false;
  let sound=true,audio,frame,timer,unsubscribe,epoch=0,anim=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function chime(i){
    if(!sound)return;
    try{
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      audio.resume();
      for(const harmonic of [1,2,3]){
        const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
        osc.frequency.value=[261.63,329.63,392,493.88,523.25][i]*harmonic;
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(.082/harmonic,t+.018);
        gain.gain.exponentialRampToValueAtTime(.0001,t+1.6/harmonic);
        osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+1.65);
      }
    }catch(_){}
  }
  $('Sound').onclick=()=>{sound=!sound;$('Sound').textContent=sound?'♪':'×';chime(1);};
  function draw(){
    frame=0;if(!active||!stage.clientWidth)return;
    const d=Math.min(2,devicePixelRatio),w=stage.clientWidth,h=stage.clientHeight;
    canvas.width=w*d;canvas.height=h*d;
    const hits=window.kgScene(canvas,room,angle,zoom,focus,n,tilt);
    const pins=$('Pins');
    pins.replaceChildren();
    if(focus||panel||revision<0||n===10)return;
    for(const [id,x,y] of hits){
      const b=document.createElement('button');
      b.dataset.action=id;b.ariaLabel=names[id];
      b.style.left=x/d+'px';b.style.top=y/d+'px';pins.append(b);
    }
  }
  function paint(){if(!frame)frame=requestAnimationFrame(draw);}
  new ResizeObserver(paint).observe(stage);
  function camera(a,z,targetTilt=tilt){
    cancelAnimationFrame(anim);
    const initialTilt=tilt,from=angle,start=zoom,t=performance.now();
    function tick(now){
      const f=reduced.matches?1:1-Math.pow(1-Math.min(1,(now-t)/340),3);
      tilt=initialTilt+(targetTilt-initialTilt)*f;angle=from+(a-from)*f;zoom=start+(z-start)*f;paint();
      if(f<1)anim=requestAnimationFrame(tick);
    }
    anim=requestAnimationFrame(tick);
  }
  const btn=(id,label,primary=false)=>`<button data-action="${id}" class="${primary?'kgMain':''}">${label}</button>`;
  // Lesbare Doppelseiten mit Falz und eigener Notenschrift.
  let spread=0;
  function paper(id,actions){
    const sheet=(a,b)=>'<div class="kgBinding"><article>'+a+'</article><article>'+b+'</article></div>';
    const heading=t=>'<h3>'+t+'</h3>';
    const para=t=>'<p>'+t+'</p>';
    let content='';
    if(id==='score'){
      const staff='<svg viewBox="0 0 160 108" role="img" aria-label="Vier Noten auf den Linien zwei, vier, eins und drei von unten" stroke="currentColor" fill="none"><path d="M5 32H155M5 50H155M5 68H155M5 86H155M6 32V86M151 32V86M155 32V86"/>'+
        [68,32,86,50].map((y,i)=>'<g transform="translate('+(21+37*i)+' '+y+')"><ellipse rx="8" ry="5.5" fill="currentColor" transform="rotate(-20)"/><path d="M7 0v-29" stroke-width="2"/></g>').join('')+'</svg>';
      content=spread===0?sheet(
        heading('Für Leo')+para('Vier Töne, die du im Halbschlaf gesummt hast.')+'<em>Mira</em>',
        heading('Abendlied')+'<i>Andante</i>'+staff+para('Leise, wie damals.')):
        sheet(heading('Am Klavier')+para('Vier Linien für vier Tasten. Die unterste singt am tiefsten.'),
        heading('Noch einmal')+staff+para('Links beginnt die Tiefe. Lies die Noten von links nach rechts.'));
      actions=btn('turn',spread?'‹ Vorherige Seiten':'Umblättern ›',true)+actions;
    }else if(id==='book'){
      content=sheet(heading('Tagebuch')+para('12. September')+para('Leo hat mir heute das kleine Band geschenkt.'),heading('Später')+para('Ich habe den Himmel darauf gestickt. So vergesse ich die Zahlen der Schatulle nie.')+(!n?'<b class="kgRibbon">☾<br>✦</b>':'<em>M.</em>'));
    }else if(id==='map'){
      const animals=['Fuchs','Hase','Bär','Schwan'];
      const paths=[[[8,16],[31,6],[43,26],[58,8],[87,21]],[[16,7],[37,32],[44,6],[54,29],[85,36]],[[6,9],[30,11],[47,22],[69,32],[84,9],[58,5],[47,22]],[[6,33],[36,18],[79,5],[36,18],[26,4],[36,18],[55,38]]];
      content='<article class="kgChart">'+heading('Atlas der Sternenuhr')+'<div>'+animals.map((name,i)=>'<figure><svg viewBox="0 0 94 44"><polyline points="'+paths[i].map(p=>p.join(',')).join(' ')+'" fill="none" stroke="currentColor"/>'+paths[i].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="currentColor"/>').join('')+'</svg><figcaption>'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i]+' · '+name+'</figcaption></figure>').join('')+'</div></article>';
    }else if(id==='note'){
      content='<article class="kgBookmark">'+heading('Miras Band')+'<div aria-label="Drei Monde, eine Sonne, vier Sterne">☾ ☾ ☾<br>☀<br>✦ ✦ ✦ ✦</div>'+para('Zähle von oben nach unten.')+'</article>';
    }else if(id==='letter'){
      content='<article class="kgLetter">'+heading('Mein lieber Leo,')+para('… denn als du im dunklen Garten meine Hand gesucht hast, wusste ich, wo ich zu Hause bin.')+'<em>Deine Mira</em><footer>2 Fahrkarten · Ziel unbekannt</footer></article>';
    }
    if(!content)return false;
    $('Panel').classList.add('kgReading');
    $('Panel').innerHTML='<div class="kgPaper">'+content+'</div><div>'+actions+'</div>';
    $('Panel').scrollTop=0;
    return true;
  }
  function show(){
    const bag=inventory[n];
    $('Title').innerHTML='<small>Kapitel '+(n<5?'I · Die Melodie':'II · Unter Sternen')+'</small><strong>'+rooms[room]+'</strong>';
    $('Controls').innerHTML=btn('left','↶')+btn('up','↑')+btn('minus','−')+btn('center','⌂')+btn('plus','＋')+btn('down','↓')+btn('right','↷');
    [...$('Controls').children].forEach((b,i)=>b.ariaLabel=['Links drehen','Mehr Draufsicht','Verkleinern','Ansicht zurücksetzen','Vergrößern','Flacher ansehen','Rechts drehen'][i]);
    let title='',text=n<5?'Miras Brief an Leo bricht mitten im Satz ab. Wo ist der Rest?':n<7?'Auf der anderen Seite der Tür riecht es nach Regen und Rosmarin.':'Über dem Haus geht der Mond auf.',actions='',extra='',label='Gemeinsame Spur',keys=false;
    const use=(id,verb)=>{actions=btn('use-'+id,verb,true);};
    if(revision<0){text='Spielstand wird geladen …';actions=btn('retry','Erneut laden');}
    else if(panel==='reset'){title='Von vorn beginnen?';text='Das startet für euch beide eine neue Geschichte.';actions=btn('use-reset','Gemeinsam neu starten',true);}
    else if(n===10){actions=btn('reset','Noch einmal');}
    else if(panel==='hint'){title='Ein kleiner Hinweis';text=goals[n];}
    else if(panel==='bag'){
      title='Inventar';extra=illustration(bag[0]);text=bag.length?'Wählt euren Fund aus.':'Ihr tragt gerade nichts bei euch.';
      actions=bag.map(id=>btn('read-'+id,objects[id][0],true)).join('')+btn('hint','Hinweis zeigen');
    }else if(panel){[title,text]=objects[panel];label='Inventar';extra=illustration(panel);}
    else if(focus){
      title=names[focus];label='Nahansicht';
      const code=(len,labels)=>{
        keys=!!labels;
        extra='<output>'+digits.padEnd(len,'·')+'</output>';
        actions=(labels||[1,2,3,4,5,6,7,8,9,0]).map((v,i)=>btn('key-'+(labels?i+1:v),v)).join('')+btn('clear','⌫');
      };
      switch(focus){
        case 'book':
          text=n?'Zwischen den Büchern ist nur noch ein schmaler Spalt.':'Ein besticktes Band hängt aus Miras Tagebuch.';
          if(!n)use('take','Lesezeichen nehmen');break;
        case 'desk':
          text=n>=2?'Im Samt ist der Abdruck einer Sonne.':!n?'Ein dreistelliges Schloss. Mira liebte es, in ihren Büchern Spuren zu hinterlassen.':objects.note[1];
          if(n===1){text='Drei kleine Räder, daneben ein Mond, eine Sonne und ein Stern.';code(3);}break;
        case 'score':break;
        case 'piano':
          text=n<3?'Der Deckel ist mit einem goldenen Sonnenschloss gesichert.':n===3?'Vier Elfenbeintasten. Spielt die Folge aus dem Notenheft.':'Das Geheimfach unter den Tasten steht offen.';
          if(n===2)use('sun','Sonnenschlüssel drehen');
          if(n===3)code(4,['Ⅰ','Ⅱ','Ⅲ','Ⅳ']);break;
        case 'door':text='Ein Farn windet sich um das Schlüsselloch.';if(n===4)use('fern','Gartentür öffnen');break;
        case 'pot':text=n===5?'Unter den Zweigen steckt ein kleines Rad.':'Der Duft erinnert an Sommerregen.';if(n===5)use('take','Messingrad nehmen');break;
        case 'fountain':text=n<7?'Auf der Achse fehlt das Ventilrad.':'Auf dem Rand steht „Rot · Weiß · Violett“.';if(n===6)use('wheel','Ventil aufdrehen');break;
        case 'flowers':text='Die drei Sorten blühen nur bei Mondschein.';extra='<output class="kgPetals"><span>Rot　✿✿✿✿✿</span><span>Weiß　✿✿</span><span>Violett　✿✿✿✿✿✿✿</span></output>';break;
        case 'safe':text=n===7?'Die Plakette nennt die Reihenfolge. Zählt die Blüten im Wintergarten.':'Im leeren Tresor liegt ein Stück dunkelblauer Samt.';if(n===7)code(3);break;
        case 'scope':text=n===9?objects.sky[1]:'Das Mondlicht fällt durch eine leere Fassung.';if(n===8)use('lens','Linse einsetzen');break;
        case 'map':break;
        case 'stars':text=n===9?'Folgt dem Weg aus dem Fernrohr. Die Karte übersetzt ihn in Tasten.':'Das Zifferblatt wartet auf Mondlicht.';if(n===9)code(4,['Ⅰ','Ⅱ','Ⅲ','Ⅳ']);break;
      }
    }else{
      actions=btn('bag',bag.length?'◇ '+objects[bag[0]][0]:'◇ Inventar');
      if(n>=7)actions+=btn('travel',room===1?'Zur Sternwarte':'Zum Garten',true);
    }
    if(panel||focus)actions+=btn('back','Zurück');
    $('Panel').classList.remove('kgReading');
    if(paper(panel||(n===10?'letter':focus),actions)){paint();return;}
    $('Panel').innerHTML='<small>'+label+'</small>'+(title?'<strong>'+title+'</strong>':'')+'<p>'+text+'</p>'+extra+'<div class="'+(keys?'kgKeys':'')+'">'+actions+'</div>';
    paint();
  }
  function resetView(){
    panel=focus=digits='';angle=.61;zoom=1;tilt=defaultTilt;cancelAnimationFrame(anim);
  }
  function apply(r){
    if(!active||r.revision<=revision)return;
    const peer=revision>=0&&r.author!==pb.authStore.record.id;
    n=r.step;revision=r.revision;resetView();room=n<5?0:n<7?1:2;
    $('Status').textContent=peer?'Gemeinsam weiter · Neuer Zug empfangen':n===0?'Wischen dreht und neigt · Zwei Finger zoomen':'✓ Für euch beide gespeichert';
    show();
    stage.classList.remove('kgEnter');
    void stage.offsetWidth;
    stage.classList.add('kgEnter');
    if(n>0){chime(2);setTimeout(()=>{if(active)chime(4);},170);}
  }
  async function load(){
    try{
      const r=await pb.collection('kg_story').getFirstListItem('',{requestKey:null});
      apply(r);
      if(active&&$('Status').textContent.startsWith('Verbindung'))$('Status').textContent='Wieder verbunden';
    }catch(_){$('Status').textContent='Verbindung unterbrochen · Neuer Versuch folgt';}
  }
  async function move(answer){
    if(busy)return;
    busy=true;
    const v=revision;
    try{
      apply(await pb.send('/api/wir/geheimnisse',{method:'POST',body:{revision:v,target:answer==='reset'?'again':focus,answer}}));
    }catch(e){
      if(revision===v){
        digits='';show();
        $('Status').textContent=e.status===400?'Das passt noch nicht. Versucht es erneut.':'Verbindung prüfen und erneut versuchen';
        await load();
      }
    }finally{busy=false;}
  }
  function act(id){
    if(!id||busy)return;
    if(id==='retry')return load();
    if(id==='up'||id==='down')return camera(angle,zoom,clampTilt(tilt+(id==='up'?.16:-.16)));
    if(id==='left'||id==='right')return camera(angle+(id==='left'?-1:1)*Math.PI/2,zoom);
    if(id==='plus'||id==='minus')return camera(angle,Math.max(.7,Math.min(4,zoom*(id==='plus'?1.3:1/1.3))));
    if(id==='center')return camera(.61,focus?2.45:1,defaultTilt);
    if(id.startsWith('use-'))return move(id.slice(4));
    if(id.startsWith('key-')){
      digits+=id.slice(4);chime(+id.slice(4)%5);show();
      if(digits.length===(n===3||n===9?4:3))move(digits);
      return;
    }
    if(id==='clear')digits=digits.slice(0,-1);
    if(id==='back'){panel=focus=digits='';camera(angle,1);}
    if(id==='bag'||id==='reset'||id==='hint')panel=id;
    if(id.startsWith('read-'))panel=id.slice(5);
    if(id==='travel'){room=room===1?2:1;resetView();}
    if(id==='turn'){spread=1-spread;chime(spread?2:1);}
    if(names[id]){spread=0;focus=id;digits='';camera(angle,2.55);chime(1);}
    show();
  }
  $('Game').onclick=e=>{if(!stage.contains(e.target)||e.detail===0)act(e.target.closest('button')?.dataset.action);};
  const touches=new Map();
  let start,drag,distance;
  stage.onpointerdown=e=>{
    cancelAnimationFrame(anim);
    touches.set(e.pointerId,e);stage.setPointerCapture(e.pointerId);
    start={x:e.clientX,y:e.clientY,a:angle,t:tilt,z:zoom,id:!focus&&!panel&&n<10&&revision>=0?canvas.kgTarget?.(e.clientX,e.clientY):null};
    drag=touches.size>1;distance=span();
  };
  function span(){
    const [a,b]=touches.values();
    return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0;
  }
  stage.onpointermove=e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,e);
    if(touches.size>1)zoom=Math.max(.7,Math.min(4,start.z*span()/(distance||1)));
    else{
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.hypot(dx,dy)>6)drag=true;
      if(!drag)return;
      angle=start.a-dx*.011;
      tilt=clampTilt(start.t-dy*.0045);
    }
    paint();
  };
  stage.onpointerup=stage.onpointercancel=e=>{
    if(!touches.delete(e.pointerId))return;
    if(!drag&&e.type==='pointerup')act(start.id);
    const [a]=touches.values();
    if(a)start={x:a.clientX,y:a.clientY,a:angle,t:tilt,z:zoom};
  };
  stage.onwheel=e=>{e.preventDefault();act(e.deltaY>0?'minus':'plus');};
  document.addEventListener('wir:show',async e=>{
    const token=++epoch;
    active=e.detail==='s-geheimnisse';
    clearInterval(timer);unsubscribe?.();unsubscribe=null;
    if(!active){touches.clear();cancelAnimationFrame(anim);return;}
    revision=-1;n=room=0;resetView();show();
    timer=setInterval(load,12000);load();
    try{
      const off=await pb.collection('kg_story').subscribe('*',ev=>{if(token===epoch)apply(ev.record);});
      if(token!==epoch)off();else{unsubscribe=off;load();}
    }catch(_){/* Der regelmäßige Abruf bleibt aktiv. */}
  });
})();

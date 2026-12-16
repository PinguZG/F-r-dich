(()=>{
const open=()=>{
const pb=window.WIR_PB, uid=pb?.authStore?.record?.id||pb?.authStore?.model?.id
const box=document.createElement('dialog')
box.style.cssText='padding:0;border:0;max-width:none;max-height:none;width:100vw;height:100dvh;background:#191828;margin:0'
document.body.append(box)
const root=box.appendChild(document.createElement('div')).attachShadow({mode:'open'})
root.innerHTML=`<style>
*{box-sizing:border-box;user-select:none;-webkit-tap-highlight-color:transparent}
main{position:absolute;inset:0;overflow:hidden;color:#fff4e6;background:#1f2333;font:600 14px system-ui;touch-action:none}
canvas{position:absolute;image-rendering:pixelated}
header,footer{position:absolute;left:50%;transform:translateX(-50%);width:min(100%,680px);display:flex;align-items:center;justify-content:space-between;padding:10px 14px;gap:8px}
header{top:env(safe-area-inset-top);background:#201c31ed;border-bottom:2px solid #55425d}
footer{bottom:env(safe-area-inset-bottom);pointer-events:none}
button{pointer-events:auto;font:inherit;color:inherit;background:#443453;border:2px solid #725778;border-radius:8px;box-shadow:0 3px #1a1529;min-height:40px;padding:8px 13px;cursor:pointer}
button:active{transform:translateY(2px)}button:disabled{opacity:.55;cursor:default}
strong,h1{color:#ffce90}h1{font:bold 26px Georgia;margin:4px 0 10px}p{line-height:1.55;margin:9px 0;color:#e4d3e2}
section{position:absolute;bottom:max(4%,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(92%,365px);background:#281f37f7;border:2px solid #94677b;padding:15px;box-shadow:0 0 0 4px #211728,0 16px 40px #150f2599;border-radius:10px;text-align:center;max-height:76%;overflow:auto;touch-action:pan-y}
section button{margin:4px}.go{background:#ffbf84;color:#392039;border-color:#ffe0a6}
.item{display:flex;width:100%;margin:7px 0;align-items:center;justify-content:space-between;text-align:left}small{display:block;color:#d9b8cb;font-size:12px}
#pad,#skill{border-radius:50%;background:#261e38aa;border:2px solid #ffebd477;width:94px;height:94px;display:grid;place-items:center;pointer-events:auto}
#skill{width:76px;height:76px}i{width:38px;height:38px;background:#ffddbb99;border-radius:50%}#msg{position:absolute;top:calc(68px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#231b32de;text-align:center;border-radius:8px;width:max-content;max-width:90%;padding:5px 10px}#msg:empty,[hidden]{display:none!important}
@media(max-height:520px){section{bottom:3%;max-height:80%}header{padding:3px 8px}footer{padding:5px}}
</style><main><canvas></canvas><header><button id="exit" aria-label="Schließen">×</button><span id="hp"></span><strong id="clock"></strong><button id="pause">Ⅱ</button></header><footer><div id="pad"><i></i></div><button id="skill"></button></footer><div id="msg"></div><section></section></main>`
box.showModal()
const $=q=>root.querySelector(q), cv=$('canvas'), ctx=cv.getContext('2d'), panel=$('section'), pad=$('#pad'), msg=$('#msg')
const key='wir-ember-1:'+ (uid||'demo')
let save=JSON.parse(localStorage.getItem(key)||'null')||{gold:0,level:1,r:[0,0,0,0,0,0]}
const items=[['Mondstein','+1 Schaden',14,3],['Herzmedaillon','+2 Leben',12,3],['Windstiefel','+12 % Tempo',10,2],['Funkenring','Zweiter Schuss',28,1,2],['Frostnova','Sprint friert Gegner ein',35,1,3],['Seelenband','Heilt beide alle 12 s',48,1,5]]
const persist=()=>localStorage.setItem(key,JSON.stringify(save))
let role=0,mode='menu',remote=null,live=false,ready=false,paused=false,level=save.level,world,ended='',lastPeer=0,token=crypto.getRandomValues(new Uint32Array(1))[0],epoch=0
let keys={},joy=[0,0],dash=0,round=0
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function hero(i,r){return {x:106+i*28,y:99,i,r,h:6+r[1]*2,max:6+r[1]*2,cd:0,inv:0,fire:0,step:0,face:i?-1:1,rev:0}}
function fresh(l,rs){return {l,t:0,end:35+l*5,spawn:1,p:rs.map((r,i)=>hero(i,r)),e:[],b:[],fx:[],loot:[],gold:0,kills:0,id:token+'-'+(++round)}}
world=fresh(1,[save.r,save.r])
function show(html,actions){panel.hidden=false;panel.innerHTML=html;for(const [id,f] of Object.entries(actions))$('#'+id)?.addEventListener('click',f)}
const btn=(id,label,c='')=>'<button id="'+id+'" class="'+c+'">'+label+'</button>'
function menu(){
 mode='menu';epoch++;role=0;remote=null;live=ready=paused=false;msg.textContent='';world=fresh(level,[save.r,save.r])
 show('<small>W I R　 /　 K O O P</small><h1>Glut & Schatten</h1><p>Überlebt gemeinsam sechs Kammern. Ihr feuert automatisch. Bleib bei deinem gefallenen Partner, um ihn wiederzubeleben.</p>'+btn('prev','−')+' Kammer '+level+' / 6 '+btn('next','+')+'<br>'+btn('duo','Zu zweit','go')+btn('solo','Allein üben')+btn('shop','Shop · '+save.gold+' ◆')+'<small>WASD / Pfeile · Leertaste oder Sprint</small>',{prev:()=>{level--;menu()},next:()=>{level++;menu()},duo:join,solo:()=>{mode='solo';start()},shop})
 $('#prev').disabled=level<=1;$('#next').disabled=level>=save.level;$('#duo').disabled=!uid
 if(!uid)panel.insertAdjacentHTML('beforeend','<small>Online-Koop über die Wir-App</small>')
}
function shop(){
 let html='<h1>Glutladen · '+save.gold+' ◆</h1><small>Dauerhaft für deine Figur auf diesem Gerät</small>',actions={back:menu}
 items.forEach(([name,desc,cost,max,min=1],i)=>{
 const n=save.r[i],price=cost*(n+1),lock=save.level<min
 html+='<button class="item" id="buy'+i+'" '+(lock||n>=max||price>save.gold?'disabled':'')+'><span>'+name+' '+n+'/'+max+'<small>'+desc+'</small></span><strong>'+(lock?'Ab '+min:n>=max?'Max.':price+' ◆')+'</strong></button>'
 actions['buy'+i]=()=>{save.gold-=price;save.r[i]++;persist();shop()}
 });show(html+btn('back','Zurück'),actions)
}
function start(){
 world=fresh(level,mode==='solo'?[save.r]:[save.r,remote.r]);world.guest=remote?.token;world.host=token
 live=true;paused=ready=false;panel.hidden=true;msg.textContent='';dash=0
}
function finish(){
 if(ended===world.id)return
 if(mode==='duo'&&!role)pb.send('/api/games/ember/sync',{method:'POST',body:{world,token,r:save.r,max:save.level,level},requestKey:null}).catch(()=>{})
 ended=world.id;live=ready=false;paused=false
 const won=world.result==='win',gain=world.gold+(won?10+world.l*3:0)
 save.gold+=gain;if(won)save.level=Math.min(6,Math.max(save.level,world.l+1))
 persist();level=won?Math.min(6,world.l+1):world.l
 show('<h1>'+(won?world.l===6?'Gewölbe befreit':'Kammer geschafft':'Gefallen')+'</h1><p>'+world.kills+' besiegt · +'+gain+' ◆</p>'+btn('back','Weiter','go')+btn('shop','Shop'),{back:menu,shop:()=>{menu();shop()}})
}
function input(){return {x:joy[0]+(+!!(keys.KeyD||keys.ArrowRight))-(+!!(keys.KeyA||keys.ArrowLeft)),y:joy[1]+(+!!(keys.KeyS||keys.ArrowDown))-(+!!(keys.KeyW||keys.ArrowUp)),dash}}
function join(){
 token=crypto.getRandomValues(new Uint32Array(1))[0];mode='duo';const run=++epoch;let label=''
 show('<p>Verbindung wird aufgebaut …</p>'+btn('back','Zurück'),{back:menu})
 async function sync(){
 if(run!==epoch)return
 try{
 const body={token,ready,paused,r:save.r,level,max:save.level,...(role?{input:input()}:{world:live||world.result?world:null})}
 const res=await pb.send('/api/games/ember/sync',{method:'POST',body,requestKey:null})
 if(run!==epoch)return
 role=res.role;remote=res.peer
 if(remote)lastPeer=performance.now()
 if(role&&remote?.world?.guest===token&&remote.world.id!==ended&&(live||ready)){
 const latest=remote.world
 if(live&&latest.id===world.id)latest.p.forEach((p,i)=>{p.sx=world.p[i].sx??world.p[i].x;p.sy=world.p[i].sy??world.p[i].y})
 world=latest;live=true;panel.hidden=true;ready=false
 if(world.result)finish()
 }
 if(!live&&!world.result){
 if(remote)level=role?Math.min(save.level,remote.level):Math.min(level,remote.max)
 const txt=(role?'Schwarz':'Weiß')+' · Kammer '+level+'<p>'+(!remote?'Warte auf dein Gegenüber …':remote.ready?'Partner bereit':'Partner verbunden')+'</p>'
 if(label!==txt+ready){label=txt+ready;show('<h1>'+txt.split('<p>')[0]+'</h1><p>'+txt.split('<p>')[1]+(remote?btn('ready',ready?'Bereit ✓':'Bereit','go'):'')+btn('back','Zurück'),{ready:()=>{ready=!ready},back:menu})}
 if(!role&&remote?.ready&&ready&&remote.input&&remote.level===level){start();world.p[1].seen=remote.input.dash}
 }
 }catch{if(run!==epoch)return;remote=null;if(!live&&!world.result){label='';show('<p>Koop nicht erreichbar. Neuer Versuch läuft …</p>'+btn('back','Zurück'),{back:menu})}}
 if(run===epoch&&!world.result)setTimeout(sync,live?45:250)
 }
 sync()
}

const crates=[[34,112],[206,112],[47,239],[193,239]]
function move(a,x,y){
 const ok=(x,y)=>!crates.some(([u,v])=>Math.abs(x-u)<14&&Math.abs(y-v)<13)
 if(ok(a.x+x,a.y))a.x=clamp(a.x+x,15,225)
 if(ok(a.x,a.y+y))a.y=clamp(a.y+y,82,278)
}
function tick(dt){
 const w=world,l=w.l
 w.t+=dt;w.spawn-=dt
 const alive=w.p.filter(a=>a.h>0)
 if(!alive.length){w.result='lost';finish();return}
 function spawn(boss=false){
 const side=Math.floor(Math.random()*4),kind=boss?3:l>=2&&Math.random()<.23?2:Math.random()<.35?1:0
 const h=boss?l*5*w.p.length:Math.ceil(l/2)+(kind===1?2:1)
 w.e.push({x:side<2?16+side*208:20+Math.random()*200,y:side<2?86+Math.random()*188:side===2?83:276,h,max:h,k:kind,cd:1,warn:.75,step:0,ice:0})
 }
 if(w.spawn<=0&&w.t<w.end-1&&w.e.length<32){
 spawn();w.spawn=(1.68-l*.155)/(w.p.length===2?1.65:1)
 }
 if(l%3===0&&!w.boss&&w.t>w.end-18){spawn(true);w.boss=true}
 function shoot(a,b,speed,d,red=false,angle=0){
 const t=Math.atan2(b.y-a.y,b.x-a.x)+angle
 w.b.push({x:a.x,y:a.y,vx:Math.cos(t)*speed,vy:Math.sin(t)*speed,d,red,life:2.7})
 }
 function hurt(a){if(a.inv<=0&&a.h>0){a.h--;a.inv=1.1;w.fx.push({x:a.x,y:a.y,t:.25,c:'#ff8080'})}}
 const nearest=(a,arr)=>arr.reduce((best,b)=>!best||dist(a,b)<dist(a,best)?b:best,null)
 for(const a of w.p){
 if(a.h<=0){a.rev=alive.some(b=>dist(a,b)<24)?a.rev+dt:0;if(a.rev>=1.8){a.h=3;a.inv=2;a.rev=0}continue}
 const u=a.i?remote.input:input()
 a.inv-=dt;a.cd-=dt;a.fire-=dt
 let x=u?.x||0,y=u?.y||0,n=Math.max(1,Math.hypot(x,y))
 if(x)a.face=Math.sign(x)
 if(u&&u.dash!==a.seen){a.seen=u.dash;if(u.dash&&a.cd<=0){
 a.cd=3;a.inv=.43;a.burst=.15;a.dx=(x||y?x:a.face)/n;a.dy=y/n
 if(a.r[4]){w.e.forEach(e=>{if(dist(e,a)<70)e.ice=2});w.fx.push({x:a.x,y:a.y,c:'#9deaff',t:.4})}
 }}
 const v=65*(1+.12*a.r[2])
 if(a.burst>0){a.burst-=dt;move(a,a.dx*dt*240,a.dy*dt*240)}
 else move(a,x*dt*v/n,y*dt*v/n)
 if(x||y)a.step+=dt*13;else a.step=0
 if(a.r[5]&&Math.floor(w.t/12)>Math.floor((w.t-dt)/12))alive.forEach(b=>b.h=Math.min(b.max,b.h+1))
 const targets=w.e.filter(e=>e.warn<=0&&dist(a,e)<104),b=nearest(a,targets)
 if(b&&a.fire<=0){a.fire=.53;shoot(a,b,163,1+a.r[0]);if(a.r[3])shoot(a,nearest(a,targets.filter(e=>e!==b))||b,142,1)}
 }
 for(const e of w.e){
 e.warn-=dt;e.ice-=dt;if(e.warn>0||e.ice>0)continue
 const a=nearest(e,alive),n=dist(e,a)||1,s=(e.k===1?14:e.k===3?19:20)+l*2.7
 e.step+=dt*9;e.face=Math.sign(a.x-e.x);e.cd-=dt
 if(e.k!==2||n>78){e.x+=(a.x-e.x)*dt*s/n;e.y+=(a.y-e.y)*dt*s/n}
 if(n<(e.k===3?17:11))hurt(a)
 if(e.k>=2&&e.cd<=0){e.cd=e.k===3?1.65:2.6;shoot(e,a,57,1,true);if(e.k===3)for(let j of [-.42,.42])shoot(e,a,57,1,true,j)}
 }
 w.b=w.b.filter(b=>{
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt
 const hit=(b.red?alive:w.e).find(a=>a.h>0&&!(a.warn>0)&&dist(a,b)<(a.k===3?14:8))
 if(hit){if(b.red)hurt(hit);else{hit.h-=b.d;hit.flash=.09}return false}
 return b.life>0&&b.x>8&&b.x<232&&b.y>72&&b.y<285
 })
 w.e=w.e.filter(e=>{e.flash=(e.flash||0)-dt;if(e.h>0)return true
 w.kills++;w.loot.push({x:e.x,y:e.y});w.fx.push({x:e.x,y:e.y,t:.24,c:'#ffc27d'});return false})
 w.loot=w.loot.filter(b=>{const a=nearest(b,alive),n=dist(a,b);if(n<10){w.gold++;return false}if(n<43){b.x+=(a.x-b.x)*dt*6;b.y+=(a.y-b.y)*dt*6}return true})
 w.fx=w.fx.filter(f=>(f.t-=dt)>0)
 if(!w.p.some(a=>a.h>0))w.result='lost'
 else if(w.t>=w.end&&!w.e.some(e=>e.k===3))w.result='win'
 if(w.result)finish()
}
// Pixel art in a fixed logical coordinate system
cv.width=240;cv.height=300
let g=ctx
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function glow(x,y,r,c){const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+'00');rect(x-r,y-r,2*r,2*r,grad)}
const ink='#272036'
function tile(x,y,w,h,c,light='#a66a80'){
 rect(x-1,y-1,w+2,h+3,ink);rect(x,y,w,h,c);rect(x,y,w,1,light);rect(x,y+h-2,w,2,'#38243d77');rect(x,y,1,h,'#fdb49b42')
}
function shadow(x,y,r){rect(x-r,y-1,r*2,3,'#20162e69');rect(x-r+2,y-2,r*2-4,5,'#24183155')}
const bg=document.createElement('canvas');bg.width=240;bg.height=300;g=bg.getContext('2d')
let seed=21;function rng(n){seed=seed*16807%2147483647;return Math.floor(seed% n)}
rect(0,0,240,300,'#201f33');rect(5,35,230,252,'#694d70')
for(let i=0;i<115;i++){
 let x=rng(219)+7,y=rng(198)+74
 for(let j=0;j<7;j++){let u=x+rng(20)-10,v=y+rng(16)-8;rect(u,v,rng(7)+1,1+rng(2),'#38244335');rect(u,v+2,4,1,'#a97b902e')}
}
for(let i=0;i<3;i++){
 let x=57+i*45;tile(x,182,36,36,'#424062','#77789a')
 for(let j=0;j<8;j++)for(let k=0;k<8;k++){rect(x+2+j*4,184+k*4,3,3,'#2b2947');rect(x+2+j*4,184+k*4,2,1,'#181f39')}
 for(let j=0;j<9;j++){rect(x+j*4,182,1,36,'#61688b');rect(x,182+j*4,36,1,'#65658b')}
 rect(x+23,190,7,5,ink);rect(x+26,188,5,3,'#80556a')
}
rect(5,9,230,65,'#53385e')
for(let i=0;i<100;i++)rect(7+rng(216),17+rng(51),rng(11)+2,4,rng(2)?'#76496455':'#36244233')
for(let x=0;x<240;x+=24){tile(x,4,23,8,'#634462');tile(x,69,23,5,'#75506c')}
for(let y=4;y<287;y+=16)for(let x of [0,233])tile(x,y,6,15,'#543957','#83526a')
for(let x=0;x<240;x+=16)tile(x,286,15,7,'#513654')
rect(100,47,40,29,ink)
for(let x of [97,132]){tile(x,46,10,27,'#82546d');tile(x-1,69,12,6,'#946078')}
for(let i=0;i<4;i++)tile(94+i*13,41,12,9,'#945970')
for(let i=0;i<3;i++)rect(108-i*2,69+i*3,24+i*4,3,['#523855','#78506b','#98617a'][i])
for(let x of [102,126]){
 tile(x-1,16,16,2,'#866076');rect(x,18,14,19,'#802c51')
 for(let i=0;i<7;i++){rect(x+i,36-i,1,3,'#ed996e');rect(x+13-i,36-i,1,3,'#ed996e')}
 for(let j of [1,12])rect(x+j,18,1,18,'#d77965')
}
for(let x of [26,44,194,211])for(let i=0;i<6;i++)tile(x,21+i*5+x%9,4,5,i%2?'#696183':'#36304b','#9290ad')
for(let i=0;i<80;i++){let x=108,w=24;if(i>44&&i%19<7){x+=4;w-=4}if(i>33&&i%25<6)w-=3;if(i>70&&i%6<3)x+=2;rect(x,76+i,w,1,'#672e55');rect(x+2,76+i,1,1,'#ae6057');rect(x+w-2,76+i,1,1,'#ae6057')}
for(let [x,y] of crates){
 shadow(x+1,y+1,12);tile(x-9,y-17,18,17,'#905e68','#de9980')
 for(let j=1;j<4;j++)rect(x-8,y-j*4,16,1,'#613c51')
 for(let j=0;j<15;j++)rect(x-8+j,y-3-j,3,2,'#c38470')
 rect(x-8,y-17,16,3,'#c48678')
}
g=ctx

const hood=['   ooooooo   ','  oaaaaabbo  ',' oacaaaaabbo ',' oaaaaaaabbo ','oabooooooobbo','oaofffffffoao','oaofofffofoao','obofofffofobo',' obofffffobo ','  oooooooo o ','  odddddddo  ',' oaboddaaboo ',' ofboaaabbfo ',' oooobbbbooo ','   ooooooo   ']
const skull=['   ooooooo   ','  oaaaaabbo  ',' oacaaaaabbo ',' oaaaaaaaabo ',' oaoooaooobo ',' oaoooaooobo ',' ooaababaaoo ','   oaoaoao   ','  ooooooooo  ',' oadddddaboo ',' oboaaaabobo ',' oaoobboooao ',' ooaaaaabbo o','   obbbbbo   ']
function actor(a,t){
 let x=Math.round(a.x),y=Math.round(a.y),player=a.i!=null
 shadow(x,y,9)
 if(a.warn>0){rect(x-6,y,13,1,'#ff9877');rect(x,y-6,1,13,'#ff9877');return}
 if(!a.h){rect(x-5,y-7,11,3,'#fd9d96');rect(x-1,y-11,3,11,'#fd9d96');rect(x-8,y+2,Math.floor(16*a.rev/1.8),2,'#90efbf');return}
 const colors=player?(a.i?['#29283c','#181828','#77778b','#ff8679']:['#fff2e1','#bbaec4','#ffffff','#76cbef']):[['#c6aec0','#886780','#f7ded1','#ac4763'],['#9b7896','#5e435f','#d3acaa','#a03555'],['#4456a1','#32336a','#96ace4','#74bafa'],['#cd636b','#733450','#ffce98','#fed179']][a.k]
 const [main,b,c,d]=colors,pal={a:main,b,c,d,o:player&&a.i?'#151425':ink,f:player?'#ffbf9e':'#92809b'}
 g.save();g.translate(x,y);if(a.face<0)g.scale(-1,1);if(a.k===3)g.scale(1.6,1.6)
 if(a.inv>0&&Math.floor(t*13)%2)g.globalAlpha=.55
 const step=Math.round(Math.sin(a.step)*2),top=-17+Math.abs(step%2)
 if(player&&a.i){rect(-7,top+2,15,7,'#c0a0b6');rect(-4,top-1,9,2,'#c0a0b6')}
 for(let j of [-1,1]){rect(j*3-2,-4+step*j,4,4,ink);rect(j*3-2,-4+step*j,3,2,b)}
 if(player)rect(-10,top+10,7,2,d)
 ;(player||a.k===2?hood:skull).forEach((row,i)=>{for(let j=0;j<row.length;j++)if(pal[row[j]])rect(j-6,top+i,1,1,a.flash>0?'#ffeac9':a.ice>0?'#94ddff':pal[row[j]])})
 if(a.k===2||player){rect(7,top+7,2,10,'#57344a');rect(6,top+6,4,4,ink);rect(7,top+6,2,3,d);rect(7,top+6,1,1,'white')}
 if(a.k===1)tile(-8,-9,6,8,'#9b345a')
 g.restore()
 if(!player){let v=a.k===3?33:22;rect(x-7,y-v,15,3,ink);rect(x-6,y-v+1,Math.ceil(13*a.h/a.max),1,'#ff726d')}
 else if(live&&a.i===role){rect(x-2,y-23,5,1,'#ffda88');rect(x-1,y-22,3,1,'#ffda88');rect(x,y-21,1,1,'#ffda88')}
}
function draw(t){
 g.drawImage(bg,0,0)
 for(let [x,y] of [[81,54],[159,54],[10,161],[229,161],[87,278],[153,278]]){
 tile(x-3,y-3,6,8,'#7c4755');glow(x,y-4,38+Math.sin(t*5+x)*3,'#ff826ca1');glow(x,y-5,17,'#ff7146bd')
 rect(x-2,y-8,5,7,'#ff815e');rect(x-1,y-6,3,5,'#ffdfa1')
 for(let j=0;j<4;j++)rect(x+Math.sin(t*6+j)*2,y-7-(t*12+j*4)%10,1,2,'#ff9b72')
 }
 for(const b of [...world.loot,...world.b]){
 const y=b.y-(b.life?7:4+Math.sin(t*4+b.x)*2)
 glow(b.x,y,10,b.red?'#ff5a58cc':'#398bffff');rect(b.x-2,y-2,5,5,b.red?'#ff7667':'#58adff');rect(b.x-1,y-1,2,2,'#e1fbff')
 }
 for(const a of [...world.e,...world.p].sort((a,b)=>a.y-b.y)){
 if(role&&live&&a.i!=null){a.sx=(a.sx??a.x)*.56+a.x*.44;a.sy=(a.sy??a.y)*.56+a.y*.44;actor({...a,x:a.sx,y:a.sy},t)}
 else actor(a,t)
 }
 for(const f of world.fx)for(let i=0;i<16;i++){let d=f.c==='#9deaff'?70-f.t*140:16-55*f.t;rect(f.x+Math.cos(i*2)*d,f.y-6+Math.sin(i*2)*d,2,2,f.c)}
}
function size(){
 const w=box.clientWidth,h=box.clientHeight,s=Math.min(w/240,(h-(h>520?105:28))/300)
 cv.style.cssText='width:'+240*s+'px;height:'+300*s+'px;left:'+(w-240*s)/2+'px;top:'+(live?Math.max(h>520?52:24,(h-300*s)/2):Math.max(0,(h-300*s)*.14))+'px'
}
let prev=0,before
function frame(ms){
 if(!box.open)return
 if(before!==live){size();before=live;$('footer').hidden=!live;$('#pause').hidden=!live}
 const wait=mode==='duo'&&(!remote||ms-lastPeer>2100||(!role&&remote.token!==world.guest)||(role&&remote.token!==world.host))
 const stop=paused||remote?.paused||wait
 if(live){
 if(!stop&&!role){let dt=Math.min(.09,(ms-prev)/1000);while(dt>0&&live){tick(Math.min(dt,.016));dt-=.016}}
 msg.textContent=wait?'Verbindung unterbrochen · Pause':paused?'Pause · ▶ zum Fortsetzen':remote?.paused?'Partner pausiert':world.t>=world.end?'Besiegt den Wächter':world.p.some(a=>!a.h)?'Zum Wiederbeleben daneben stehen':''
 $('#pause').textContent=paused?'▶':'Ⅱ'
 $('#skill').textContent=world.p[role].cd>0?world.p[role].cd.toFixed(1):'Sprint'
 }
 $('#hp').textContent=live?world.p.map(a=>(a.i?'● ':'○ ')+a.h+'/'+a.max).join('   '):'Glut & Schatten'
 $('#clock').textContent=live?'K'+world.l+' · '+Math.max(0,Math.ceil(world.end-world.t))+' s · '+world.gold+' ◆':'◆ '+save.gold
 draw(ms/1000);prev=ms;requestAnimationFrame(frame)
}
const ac=new AbortController(),on=(el,event,fn)=>el.addEventListener(event,fn,{signal:ac.signal})
on(window,'resize',size)
on(window,'keydown',e=>{if(!live)return;e.stopPropagation();keys[e.code]=1;if(e.code==='Space'){e.preventDefault();if(!e.repeat)dash++}})
on(window,'keyup',e=>keys[e.code]=0)
const reset=()=>{joy=[0,0];$('i').style.transform='none';keys={}}
on(document,'visibilitychange',()=>{if(document.hidden&&live){paused=true;reset()}})
function steer(e){let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,n=Math.max(26,Math.hypot(x,y));joy=[x/n,y/n];$('i').style.transform='translate('+joy[0]*26+'px,'+joy[1]*26+'px)'}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)}
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)}
pad.onlostpointercapture=reset
$('#skill').onpointerdown=()=>dash++
$('#pause').onclick=()=>paused=!paused
$('#exit').onclick=()=>box.close()
box.onclose=()=>{epoch++;ac.abort();box.remove()}
menu();requestAnimationFrame(frame)
}
window.WIR_EMBER=open
const trigger=document.getElementById('emberOpen')
if(trigger)trigger.addEventListener('click',open)
else if(document.body.hasAttribute('data-ember')){open();document.querySelector('#restart').onclick=open}
})()

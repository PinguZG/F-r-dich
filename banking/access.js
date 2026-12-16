// Privater Zugang für Mein Tag. Keine Anmeldewerte oder Anfrage-URLs protokollieren.
'use strict';
const fs=require('node:fs');
const http=require('node:http');
const crypto=require('node:crypto');
const path=require('node:path');
const dir=process.env.TAG_PRIVATE||path.join(require('node:os').homedir(),'.mein-tag-bank');
const root=process.env.TAG_ROOT||path.join(require('node:os').homedir(),'wir-dashboard');
const pb='http://127.0.0.1:'+(process.env.TAG_PB_PORT||8090);
const origin='https://wir.geep-flops.ts.net:8443';
const load=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const gate=load('gate.json');
const accounts=load('factors.json');
const ttl=90*86400000;
const deviceFile=path.join(dir,'devices.json');
const sessions=new Map(fs.existsSync(deviceFile)?load('devices.json'):[]);
const challenges=new Map();
function saveDevices(){
  fs.writeFileSync(deviceFile+'.new',JSON.stringify([...sessions]),{mode:0o600});
  fs.renameSync(deviceFile+'.new',deviceFile);
}
function deviceName(ua){
  const system=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'Mac / iPad':/Linux/.test(ua)?'Linux':'Gerät';
  const browser=/Edg/.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'App';
  return system+' · '+browser;
}
function revoke(key){
  const s=sessions.get(key);
  if(!s||s.ended) return;
  s.ended=Date.now();
  delete s.token;
  saveDevices();
}
function active(s){return !!s?.token&&!s.ended&&s.until>Date.now();}
const refreshing=new Set();
// Ein einzelnes 401/403 (z. B. während eines PocketBase-Neustarts) beendet die Sitzung nicht sofort.
const denied=new Map();
const deniedLimit=3;
async function maintain(){
  for(const [key,s] of sessions){
    if(!active(s)){
      if(!s.ended) revoke(key);
      if(s.ended<Date.now()-30*86400000){sessions.delete(key);saveDevices();}
      continue;
    }
    if(s.refreshAt>Date.now()||refreshing.has(key)) continue;
    refreshing.add(key);
    try{
      const response=await request(pb+'/api/collections/users/auth-refresh','POST',{Authorization:s.token},{});
      if(!active(s)) continue;
      if(response.status===401||response.status===403){
        const count=(denied.get(key)||0)+1;
        if(count>=deniedLimit){denied.delete(key);revoke(key);} else denied.set(key,count);
        continue;
      }
      if(!response.ok) continue;
      denied.delete(key);
      const result=await response.json();
      if(active(s)&&result.record?.id===s.id&&result.token){
        s.token=result.token;
        s.refreshAt=Date.now()+2*86400000;
        saveDevices();
      }
    }catch{ /* Bei vorübergehender Nichterreichbarkeit später erneut prüfen. */ }
    finally{refreshing.delete(key);}
  }
}
setInterval(maintain,3600000).unref();
setImmediate(maintain);

const failures=new Map();
const random=()=>crypto.randomBytes(32).toString('hex');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');

function persist(){
  const file=path.join(dir,'factors.json');
  fs.writeFileSync(file+'.new',JSON.stringify(accounts),{mode:0o600});
  fs.renameSync(file+'.new',file);
}
function base32(bytes){
  const bits=[...bytes].map(b=>b.toString(2).padStart(8,'0')).join('');
  return bits.match(/.{5}/g).map(s=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(s,2)]).join('');
}
function otp(secret,n){
  const buf=Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(n));
  const mac=crypto.createHmac('sha1',Buffer.from(secret,'hex')).update(buf).digest();
  return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,'0');
}
function allowed(key,max){
  const now=Date.now();
  let a=failures.get(key);
  if(!a||a.until<=now){
    a={count:0,until:now+900000};
    failures.set(key,a);
  }
  return ++a.count<=max;
}
setInterval(()=>{
  for(const map of [challenges,failures]) for(const [id,r] of map) if(r.until<Date.now()) map.delete(id);
},60000).unref();
const cookie=(req,name)=>req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const bake=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
async function input(req){
  let body='';
  req.setEncoding('utf8');
  for await(const part of req){
    body+=part;
    if(body.length>16384) throw Error();
  }
  return JSON.parse(body||'{}');
}
async function request(url,method,headers,body){
  return fetch(url,{method,headers:{'Content-Type':'application/json',...headers},body:body&&JSON.stringify(body),
    redirect:'manual',signal:AbortSignal.timeout(15000)});
}
const shell=['/','/gym/','/finanzen/','/tag/','/index.html','/manifest.webmanifest','/style.css','/tag.js','/sw.js',
  '/pocketbase.umd.js','/fonts/quicksand-latin-wght-normal.woff2','/icons/icon-192.png','/icons/icon-512.png'];
const types={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json'};
async function handle(req,res){
  const method=req.method;
  const u=new URL(req.url,origin), route=u.pathname;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'");
  const end=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(shell.includes(route)&&['GET','HEAD'].includes(method)){
    const file=route.endsWith('/')?route+'index.html':route;
    const content=await fs.promises.readFile(path.join(root,file));
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()]});
    return res.end(content);
  }
  if(['/gym','/finanzen'].includes(route)&&method==='GET'){res.writeHead(302,{Location:route+'/'});return res.end();}
  if(method!=='GET'&&req.headers.origin!==origin) return end(403);
  if(req.headers['sec-fetch-site']==='cross-site'&&route!=='/api/banking/callback/') return end(403);
  const sid=hash(cookie(req,'__Host-tag')||'');
  const session=sessions.get(sid);
  if(route==='/auth/logout'&&method==='POST'){
    revoke(sid);
    challenges.delete(cookie(req,'__Host-step'));
    res.setHeader('Set-Cookie',[bake('__Host-tag','',0),bake('__Host-step','',0)]);
    return end(200);
  }
  if(route==='/auth/login'&&method==='POST'){
    if(!allowed('global',80)) return end(429);
    const {identity,password}=await input(req);
    if(typeof identity!=='string'||typeof password!=='string'||!identity||!password) return end(400);
    const email=identity.trim().toLowerCase();
    const key='login:'+hash(email);
    if(!allowed(key,5)) return end(429);
    const response=await request(pb+'/api/collections/users/auth-with-password','POST',{},{identity:email,password});
    if(!response.ok) return end(response.status===429?429:401);
    const {token,record}=await response.json();
    if(![gate.first,gate.second].includes(record.id)) return end(403);
    const id=record.id,step=random();
    challenges.set(step,{token,id,key,until:Date.now()+300000});
    res.setHeader('Set-Cookie',bake('__Host-step',step,300));
    return end(200,{setup:!accounts[id].secret});
  }
  if(route==='/auth/verify'&&method==='POST'){
    const step=cookie(req,'__Host-step'),c=challenges.get(step);
    if(!c||c.until<Date.now()) return end(401);
    const key='otp:'+c.id;
    if(!allowed(key,5)) return end(429);
    const {code,invite}=await input(req);
    if(challenges.get(step)!==c||c.until<Date.now()) return end(401);
    const a=accounts[c.id];
    if(!a.secret&&!c.secret){
      if(!a.invite||typeof invite!=='string'||hash(invite.trim())!==a.invite) return end(400);
      c.secret=crypto.randomBytes(20).toString('hex');
      return end(200,{setupKey:base32(Buffer.from(c.secret,'hex'))});
    }
    const secret=a.secret||c.secret;
    const n=Math.floor(Date.now()/30000);
    const match=[n,n-1,n+1].find(i=>i>(a.last||0)&&otp(secret,i)===code);
    if(!match) return end(400);
    accounts[c.id]={secret,last:match};
    persist();
    challenges.delete(step);
    failures.delete(key); failures.delete(c.key);
    const id=random();
    revoke(sid);
    const now=Date.now();
    sessions.set(hash(id),{token:c.token,id:c.id,ref:random(),name:deviceName(req.headers['user-agent']||''),
      created:now,last:now,until:now+ttl,refreshAt:now+2*86400000});
    saveDevices();
    res.setHeader('Set-Cookie',[bake('__Host-tag',id,ttl/1000),bake('__Host-step','',0)]);
    return end(200,{ok:true});
  }
  const callback=method==='GET'&&route==='/api/banking/callback/';
  if(!callback&&!active(session)) return end(401);
  if(!callback&&Date.now()-session.last>60000){
    session.last=Date.now();
    session.until=session.last+ttl;
    saveDevices();
    res.setHeader('Set-Cookie',bake('__Host-tag',cookie(req,'__Host-tag'),ttl/1000));
  }
  if(route==='/auth/devices'&&method==='GET'){
    const devices=[...sessions.values()].filter(s=>s.id===session.id)
      .sort((a,b)=>b.last-a.last).map(s=>({
        ref:s.ref,name:s.name,created:s.created,last:s.last,current:s===session,active:active(s)
      }));
    return end(200,{devices});
  }
  if(route==='/auth/revoke'&&method==='POST'){
    const {ref}=await input(req);
    const entry=[...sessions].find(([,s])=>s.id===session.id&&s.ref===ref&&s!==session&&active(s));
    if(!entry) return end(404);
    revoke(entry[0]);
    return end(200);
  }

  const headers=callback?{}:{Authorization:session.token,'X-Tag-Gate':gate.secret};
  if(route==='/auth/session'&&method==='GET'){
    const r=await request(pb+'/api/collections/tag_access/records?fields=id','GET',headers);
    if(!r.ok||!(await r.json()).items?.length){revoke(sid);return end(401);}
    return end(200,{name:session.id===gate.first?'Daniel':'Ida'});
  }
  if(callback||(method==='POST'&&['/api/banking/status','/api/banking/start'].includes(route))){
    if(route.endsWith('/start')&&session.id!==gate.first) return end(403);
    const bank=await request('http://127.0.0.1:18124'+route+u.search,method,
      {...headers,Origin:origin,Cookie:'__Host-bank='+(cookie(req,'__Host-bank')||'')});
    if(bank.headers.has('set-cookie')) res.setHeader('Set-Cookie',bank.headers.get('set-cookie'));
    if(callback&&bank.status===303){res.writeHead(303,{Location:bank.headers.get('location')});return res.end();}
    return end(bank.status,await bank.json());
  }
  const match=route.match(/^\/api\/collections\/(tag_(?:tasks|money|training|statements|goal|categories|deferred|bills|billpaid|gym|budgets)|home_todos)\/records(?:\/([a-z0-9]{15}))?$/);
  if(!match||!(match[2]?['PATCH','DELETE']:['GET','POST']).includes(method)) return end(404);
  if(match[1]==='home_todos'&&!['GET','PATCH'].includes(method)) return end(403);
  const q=new URLSearchParams();
  for(const param of ['page','perPage','sort','filter','skipTotal']) if(u.searchParams.has(param)) q.set(param,u.searchParams.get(param));
  const body=['PATCH','POST'].includes(method)?await input(req):undefined;
  const result=await request(pb+route+'?'+q,method,headers,body);
  if(result.status===204){res.writeHead(204);return res.end();}
  return end(result.status,await result.json());
}
http.createServer({requestTimeout:20000,headersTimeout:12000},(req,res)=>handle(req,res).catch(()=>{
  if(!res.headersSent) res.writeHead(502);
  res.end();
})).listen(Number(process.env.TAG_PORT||18125),'127.0.0.1');

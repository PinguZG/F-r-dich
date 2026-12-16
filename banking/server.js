// Privater Bankdienst. Keine Anfrage-URLs, Codes oder Tokens protokollieren.
const http = require('node:http');
const fs = require('node:fs');
const {randomBytes} = require('node:crypto');
const {api,dir,read} = require('./api');
const origin = 'https://wir.geep-flops.ts.net:8443';
const random = ()=>randomBytes(32).toString('hex');
const get = file=>fs.existsSync(dir+file)?JSON.parse(read(file)):null;
function save(file,obj){
  fs.writeFileSync(dir+file+'.tmp',JSON.stringify(obj),{mode:0o600});
  fs.renameSync(dir+file+'.tmp',dir+file);
}
const mapping = get('accounts.json');
// Von Hand ergänzte Händlernamen (Datei vendors, Schlüssel "Datum/Cent"), z. B. aus Bestätigungsmails.
const manualVendors = get('vendors')||{};
const number = id=>String(id||'').replace(/\s/g,'').slice(-10);
function nameOf(a){
  const ids = [a.account_id?.iban,a.account_id?.bban,...(a.all_account_ids||[]).map(i=>i.identification)];
  return ids.map(id=>mapping[number(id)]).find(Boolean);
}
function cents(amount){
  if(amount?.currency!=='EUR'||!Number.isFinite(Number(amount.amount))) throw Error('Betrag');
  return Math.round(Number(amount.amount)*100);
}
let syncing = false;
// Nur den erkannten Händlernamen übernehmen, nie den Verwendungszweck selbst speichern.
// PayPal: "… PP.1234.PP . Händler, Ihr Einkauf bei Händler". Klarna: "Purchase at Händler".
function vendorHint(t,party){
  const payer=party?.name||'';
  const isPayPal=/\bpaypal\b/i.test(payer),isKlarna=/\bklarna\b/i.test(payer);
  if(!isPayPal&&!isKlarna) return {};
  const memo=[t.remittance_information,t.remittance_information_unstructured].flat().filter(v=>typeof v==='string').join(' ');
  let name='';
  if(isKlarna) name=(memo.match(/Purchase at\s+(.+)$/i)||[])[1]||'';
  else name=(memo.match(/Ihr Einkauf bei\s*(.*?)\s*(?:\/\s*ABBUCHUNG.*)?$/i)||[])[1]||'';
  name=name.replace(/\s+/g,' ').trim().slice(0,60);
  if(/^(klarna|paypal)\b/i.test(name)) name='';
  if(/\b(microsoft|msft)\b/i.test(name)) name='Microsoft';
  return name?{vendor:name}:{};
}
async function sync(){
  const session=get('session');
  if(!session||syncing||Date.parse(session.until)<=Date.now()) return;
  const previous=get('snapshot');
  if(previous?.session===session.id && Date.now()-previous.at<21660000) return;
  syncing=true;
  const result={session:session.id,at:Date.now(),accounts:[],failed:false};
  try{
    const since=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
    for(const a of session.accounts){
      try{
        const base='accounts/'+encodeURIComponent(a.uid)+'/';
        const {balances}=await api(base+'balances');
        const bal=['CLBD','ITBD','CLAV','ITAV'].map(k=>balances.find(b=>b.balance_type===k)).find(Boolean);
        const account={name:a.name,balance:bal?cents(bal.balance_amount):null,kind:bal?.balance_type,rows:[]};
        let key;
        const seen=new Set();
        do {
          const q=new URLSearchParams({date_from:since,transaction_status:'BOOK'});
          if(key) q.set('continuation_key',key);
          const data=await api(base+'transactions?'+q);
          for(const t of data.transactions){
            if(t.status!=='BOOK'||!t.booking_date||t.booking_date<since) continue;
            const debit=t.credit_debit_indicator==='DBIT';
            const party=debit?t.creditor:t.debtor;
            const other=debit?t.creditor_account:t.debtor_account;
            const target=mapping[number(other?.iban||other?.bban)];
            const row={date:t.booking_date,value:(debit?-1:1)*Math.abs(cents(t.transaction_amount)),
              title:target||party?.name||'Bankbuchung',internal:!!target,...(!target?vendorHint(t,party):{})};
            if(!row.vendor&&!target&&manualVendors[row.date+'/'+row.value]) row.vendor=manualVendors[row.date+'/'+row.value];
            account.rows.push(row);
          }
          key=data.continuation_key;
          if(key&&(seen.has(key)||seen.size>=50)) throw Error('Seitenlimit');
          seen.add(key);
        }while(key);
        const old=previous?.accounts.find(b=>b.name===a.name);
        if(old) account.rows.push(...old.rows.filter(r=>r.date<since));
        result.accounts.push(account);
      }catch{result.failed=true;}
    }
    if(!result.failed && get('session')?.id===session.id) save('snapshot',result);
    save('attempt',{at:Date.now(),failed:result.failed});
  }finally{syncing=false;}
}
const refresh=()=>sync().catch(()=>{console.error('Bankabruf fehlgeschlagen');});
const check=()=>{
  const attempt=get('attempt');
  if(!attempt||Date.now()-attempt.at>=21660000) refresh();
};
let pending;
async function handle(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  const end=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  const u=new URL(req.url,origin);
  const path=u.pathname.replace(/^\/api\/banking\//,'/').replace(/\/$/,'');
  if(path==='/callback'&&req.method==='GET'){
    const p=pending;
    if(!p||p.expires<Date.now()||p.state!==u.searchParams.get('state')||
      !req.headers.cookie?.split('; ').includes('__Host-bank='+p.cookie)) return end(403);
    pending=null;
    res.setHeader('Set-Cookie','__Host-bank=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    let ok=false;
    try{
      const code=u.searchParams.get('code');
      if(!code) throw Error('Abbruch');
      const s=await api('sessions',{code});
      const accounts=s.accounts.map(a=>({name:nameOf(a),uid:a.uid}));
      if(!s.session_id||!accounts.length||accounts.some(a=>!a.name||!a.uid)||
        new Set(accounts.map(a=>a.name)).size!==accounts.length) throw Error('Kontozuordnung');
      save('session',{id:s.session_id,accounts,until:s.access?.valid_until||p.until});
      ok=true;
      refresh();
    }catch{console.error('Bankfreigabe nicht abgeschlossen');}
    res.writeHead(303,{Location:'/finanzen/'+(ok?'':'?bank=fehler')});
    return res.end();
  }
  if(req.method!=='POST'||req.headers.origin!==origin||!req.headers.authorization) return end(403);
  const auth=await fetch('http://127.0.0.1:8090/api/collections/tag_access/records?fields=id',{
    headers:{Authorization:req.headers.authorization,'X-Tag-Gate':req.headers['x-tag-gate']||''},signal:AbortSignal.timeout(5000)});
  if(!auth.ok||!(await auth.json()).items?.length) return end(403);
  if(path==='/status'){
    const s=get('session'), snap=get('snapshot');
    return end(200,{until:s?.until,at:snap?.at,accounts:snap?.accounts||[],syncing,failed:get('attempt')?.failed});
  }
  if(path!=='/start') return end(404);
  const p={state:random(),cookie:random(),expires:Date.now()+900000,until:new Date(Date.now()+179*86400000).toISOString()};
  const result=await api('auth',{state:p.state,access:{valid_until:p.until},aspsp:{name:'C24',country:'DE'},
    redirect_url:origin+'/api/banking/callback/',psu_type:'personal'});
  if(new URL(result.url).origin!=='https://auth.enablebanking.com') return end(502);
  pending=p;
  res.setHeader('Set-Cookie','__Host-bank='+p.cookie+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=900');
  end(200,{url:result.url});
}
http.createServer((req,res)=>handle(req,res).catch(()=>{res.writeHead(502);res.end();})).listen(18124,'127.0.0.1');
check();
setInterval(check,60000);

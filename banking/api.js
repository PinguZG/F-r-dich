// Nur lesender Kontozugriff. Schlüssel und Sitzung bleiben außerhalb des Webroots.
const fs = require('node:fs');
const crypto = require('node:crypto');
const dir = require('node:os').homedir()+'/.mein-tag-bank/';
const read = file=>fs.readFileSync(dir+file,'utf8').trim();
const encode = data=>Buffer.from(JSON.stringify(data)).toString('base64url');
async function api(path, body){
  const iat = Math.floor(Date.now()/1000);
  const header = encode({typ:'JWT',alg:'RS256',kid:read('appid')});
  const payload = encode({iss:'enablebanking.com',aud:'api.enablebanking.com',iat,exp:iat+300});
  const data = header+'.'+payload;
  const signature = crypto.sign('RSA-SHA256',Buffer.from(data),read('private.pem')).toString('base64url');
  const response = await fetch('https://api.enablebanking.com/'+path,{
    method:body?'POST':'GET', body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+data+'.'+signature,'Content-Type':'application/json'}
  });
  if(!response.ok) throw Error('API '+response.status);
  return response.json();
}
module.exports={api,dir,read};

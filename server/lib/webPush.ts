/** RFC8291 (aes128gcm) + RFC8292 (VAPID), using built-in Node 22 crypto.
 * No third-party push transport, no external SaaS. Never log subscription keys.
 */
import { createECDH, createPrivateKey, createHash, randomBytes, createCipheriv, sign, hkdfSync } from 'node:crypto';

const decode=(s:string)=>Buffer.from(s,'base64url');
const encode=(b:Buffer|Uint8Array)=>Buffer.from(b).toString('base64url');
export function publicVapidKey(){return process.env.VAPID_PUBLIC_KEY?.trim()||'';}
export function pushConfigured(){
  try{const pub=decode(publicVapidKey()),priv=decode(process.env.VAPID_PRIVATE_KEY||''),subject=process.env.VAPID_SUBJECT||'';
    return pub.length===65&&pub[0]===4&&priv.length===32&&/^(mailto:[^@\s]+@[^@\s]+|https:\/\/[^\s]+)$/.test(subject);
  }catch{return false;}
}

const allowedPushHosts = (host:string)=>host==='fcm.googleapis.com'||host==='fcm-xm.googleapis.com'||
  host.endsWith('.push.apple.com')||host==='web.push.apple.com'||host==='updates.push.services.mozilla.com'||
  host.endsWith('.notify.windows.com');
export function isAllowedPushEndpoint(input:string) {
  try {const url=new URL(input);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&allowedPushHosts(url.hostname.toLowerCase())&&input.length<=2048;}
  catch{return false;}
}
export function verifySubscription(s:{endpoint:string;keys:{p256dh:string;auth:string}}){
  if(!isAllowedPushEndpoint(s.endpoint))return false;
  try{return decode(s.keys.p256dh).length===65&&decode(s.keys.auth).length>=16&&decode(s.keys.auth).length<=32;}
  catch{return false;}
}
export function endpointHash(endpoint:string){return createHash('sha256').update(endpoint).digest('hex');}

// Empty auth/key strings must never be accepted for live delivery.
function vapidJwt(endpoint:string) {
  const pub=decode(publicVapidKey());const priv=decode(process.env.VAPID_PRIVATE_KEY||'');
  if(pub.length!==65||priv.length!==32||pub[0]!==4)throw new Error('Claves VAPID inválidas.');
  const jwk={kty:'EC' as const,crv:'P-256',x:encode(pub.subarray(1,33)),y:encode(pub.subarray(33)),d:encode(priv)};
  const header=encode(Buffer.from(JSON.stringify({typ:'JWT',alg:'ES256'})));
  const payload=encode(Buffer.from(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+12*3600,sub:process.env.VAPID_SUBJECT})));
  const body=`${header}.${payload}`;
  const signature=sign('sha256',Buffer.from(body),{key:createPrivateKey({key:jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'});
  return `${body}.${encode(signature)}`;
}

function encryptPayload(subscription:{p256dh:string;auth:string},data:string) {
  const userPublic=decode(subscription.p256dh),auth=decode(subscription.auth);
  const ecdh=createECDH('prime256v1');ecdh.generateKeys();
  const senderPublic=ecdh.getPublicKey(undefined,'uncompressed');
  const shared=ecdh.computeSecret(userPublic);
  const info=Buffer.concat([Buffer.from('WebPush: info\0'),userPublic,senderPublic]);
  const ikm=Buffer.from(hkdfSync('sha256',shared,auth,info,32));
  const salt=randomBytes(16);
  const cek=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16));
  const nonce=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
  const plaintext=Buffer.concat([Buffer.from(data),Buffer.from([2])]);
  const cipher=createCipheriv('aes-128-gcm',cek,nonce);
  const ciphertext=Buffer.concat([cipher.update(plaintext),cipher.final(),cipher.getAuthTag()]);
  // RFC8188 aes128gcm: salt(16) + rs uint32be(4) + keyidlen(1) + keyid(65) + encrypted record.
  const rs=Buffer.alloc(4);rs.writeUInt32BE(4096);
  return Buffer.concat([salt,rs,Buffer.from([senderPublic.length]),senderPublic,ciphertext]);
}

export async function sendWebPush(subscription:{endpoint:string;p256dh:string;auth:string},payload:{title:string;body:string;href:string;type:string;id:number;brandId:string|null}) {
  if(!pushConfigured())throw new Error('VAPID no configurado');
  if(!verifySubscription({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth}}))throw new Error('Suscripción push inválida');
  const encrypted=encryptPayload(subscription,JSON.stringify(payload));
  const response=await fetch(subscription.endpoint,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',
      'TTL':'86400','Urgency':payload.type==='order.new'?'high':'normal',
      'Authorization':`vapid t=${vapidJwt(subscription.endpoint)}, k=${publicVapidKey()}`},
    body:new Uint8Array(encrypted),
  });
  if(!response.ok){const e=new Error(`Proveedor push HTTP ${response.status}`) as Error&{status?:number};e.status=response.status;throw e;}
  return true;
}

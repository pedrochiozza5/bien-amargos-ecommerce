import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createDecipheriv, createHash, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { notificationCategory, notificationAllowedForAdmin, permissionForNotification } from '../server/lib/notificationEvents.js';
import { endpointHash, verifySubscription, isAllowedPushEndpoint, sendWebPush } from '../server/lib/webPush.js';

const prefs={notifyOrders:true,notifyReviews:true,notifyStock:true,notifySystem:true};
const admin={role:'superadmin',brandScope:null};
test('tipos de avisos y permisos',()=>{
  assert.equal(notificationCategory('order.new'),'orders');
  assert.equal(notificationCategory('review.new'),'reviews');
  assert.equal(notificationCategory('stock.low'),'stock');
  assert.equal(permissionForNotification('order.new'),'orders.view');
  assert.equal(permissionForNotification('review.new'),'content.manage');
  assert.equal(permissionForNotification('stock.low'),'inventory.view');
});
test('las marcas y roles restringen visibilidad',()=>{
  assert.equal(notificationAllowedForAdmin({eventType:'order.new',brandId:'enyerbados'},{role:'manager',brandScope:'amargos'},prefs),false);
  assert.equal(notificationAllowedForAdmin({eventType:'review.new',brandId:'amargos'},{role:'operator',brandScope:null},prefs),false);
  assert.equal(notificationAllowedForAdmin({eventType:'system.alert',brandId:null},{role:'manager',brandScope:null},prefs),false);
  assert.equal(notificationAllowedForAdmin({eventType:'order.new',brandId:'amargos'},admin,prefs),true);
  assert.equal(notificationAllowedForAdmin({eventType:'order.new',brandId:'amargos'},admin,{...prefs,notifyOrders:false}),false);
});
test('previene endpoints locales o no reconocidos (SSRF)',()=>{
  assert.equal(isAllowedPushEndpoint('http://127.0.0.1/'),false);
  assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com.evil.invalid/path'),false);
  assert.equal(isAllowedPushEndpoint('https://web.push.apple.com/some/endpoint'),true);
  assert.equal(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/123'),true);
  assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/123'),true);
  assert.equal(endpointHash('abc'),createHash('sha256').update('abc').digest('hex'));
});
test('Web Push: firma VAPID y cifrado AES128GCM se pueden descifrar',async()=>{
  const appKey=createECDH('prime256v1');appKey.generateKeys();
  const userKey=createECDH('prime256v1');userKey.generateKeys();
  const auth=randomBytes(16);
  const old={pub:process.env.VAPID_PUBLIC_KEY,priv:process.env.VAPID_PRIVATE_KEY,sub:process.env.VAPID_SUBJECT};
  process.env.VAPID_PUBLIC_KEY=appKey.getPublicKey('base64url');
  process.env.VAPID_PRIVATE_KEY=appKey.getPrivateKey('base64url');
  process.env.VAPID_SUBJECT='mailto:admin@example.com';
  const endpoint='https://fcm.googleapis.com/fcm/send/unit-test';
  const subscription={endpoint,p256dh:userKey.getPublicKey('base64url'),auth:auth.toString('base64url')};
  assert.equal(verifySubscription({endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth}}),true);
  const original=globalThis.fetch;
  let seen=false;
  globalThis.fetch=(async (url:string|URL|Request,init?:RequestInit)=>{
    assert.equal(String(url),endpoint);
    const header=(init?.headers as any).Authorization as string;
    const [,jwt,publicKey]=/^vapid t=([^,]+), k=(.+)$/.exec(header)||[];
    assert.equal(publicKey,process.env.VAPID_PUBLIC_KEY);
    const [part1,part2,part3]=jwt.split('.');
    const pub=appKey.getPublicKey();
    const jwk={kty:'EC' as const,crv:'P-256',x:pub.subarray(1,33).toString('base64url'),y:pub.subarray(33).toString('base64url')};
    assert.ok(verify('sha256',Buffer.from(`${part1}.${part2}`),{key:createPublicKey({key:jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'},Buffer.from(part3,'base64url')));
    const payload=Buffer.from(init?.body as Uint8Array);
    const salt=payload.subarray(0,16),serverKey=payload.subarray(21,86);
    assert.equal(payload.readUInt32BE(16),4096);
    const shared=userKey.computeSecret(serverKey);
    const info=Buffer.concat([Buffer.from('WebPush: info\0'),userKey.getPublicKey(),serverKey]);
    const ikm=Buffer.from(hkdfSync('sha256',shared,auth,info,32));
    const cek=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16));
    const nonce=Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
    const cipher=payload.subarray(86);const decipher=createDecipheriv('aes-128-gcm',cek,nonce);
    decipher.setAuthTag(cipher.subarray(-16));
    const decrypted=Buffer.concat([decipher.update(cipher.subarray(0,-16)),decipher.final()]);
    assert.equal(decrypted[decrypted.length-1],2);
    assert.equal(JSON.parse(decrypted.subarray(0,-1).toString('utf8')).title,'Nuevo pedido');
    seen=true;
    return {ok:true,status:201} as Response;
  }) as typeof fetch;
  try {await sendWebPush(subscription,{id:9,title:'Nuevo pedido',body:'Pedido registrado',href:'/admin/pedidos',type:'order.new',brandId:'amargos'});assert.equal(seen,true);}
  finally{globalThis.fetch=original;for(const [key,val] of Object.entries({VAPID_PUBLIC_KEY:old.pub,VAPID_PRIVATE_KEY:old.priv,VAPID_SUBJECT:old.sub})){if(val===undefined)delete process.env[key];else process.env[key]=val;}}
});

test('las pruebas individuales push.test son visibles para su administrador sin otorgar acceso a alertas de sistema',()=>{
  assert.equal(permissionForNotification('push.test'),'dashboard.view');
  assert.equal(notificationAllowedForAdmin({eventType:'push.test',brandId:'amargos'},{role:'manager',brandScope:'amargos'},{...prefs,notifySystem:false}),true);
  assert.equal(notificationAllowedForAdmin({eventType:'push.test',brandId:'amargos'},{role:'operator',brandScope:'enyerbados'},prefs),false);
  assert.equal(notificationAllowedForAdmin({eventType:'system.alert',brandId:'amargos'},{role:'operator',brandScope:'amargos'},prefs),false);
});

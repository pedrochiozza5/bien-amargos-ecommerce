/* Ronda Admin V3.0.14 — worker separado del storefront. Nunca cachea datos privados. */
const ADMIN_HOME='/admin/notificaciones';
function category(type){
  if(type.startsWith('order.'))return {emoji:'🛍️',label:'Pedido',action:'Ver pedido'};
  if(type.startsWith('review.'))return {emoji:'⭐',label:'Reseña',action:'Ver reseña'};
  if(type.startsWith('stock.'))return {emoji:'⚠️',label:'Inventario',action:'Ver inventario'};
  if(type==='push.test')return {emoji:'✅',label:'Prueba',action:'Ver avisos'};
  return {emoji:'🔔',label:'Sistema',action:'Ver aviso'};
}
function safeAdminPath(raw){
  const value=String(raw||'');
  return value.startsWith('/admin/')&&!value.startsWith('//')&&!value.includes('\\')?value:ADMIN_HOME;
}
self.addEventListener('push',event=>{
  let data={};try{data=event.data?.json()||{};}catch{data={};}
  const type=String(data.type||''),design=category(type);
  const title=`${design.emoji} ${String(data.title||'Ronda Admin').slice(0,110)}`;
  const url=safeAdminPath(data.href);
  event.waitUntil(self.registration.showNotification(title,{
    body:String(data.body||'Tenés una actualización en Ronda Admin.').slice(0,250),
    icon:'/brand/favicon-192.png',badge:'/brand/favicon-96.png',
    tag:`ronda-${type.replace(/[^a-z.]/g,'').slice(0,30)}-${String(data.id||'nuevo').slice(0,24)}`,
    renotify:false,lang:'es-AR',dir:'auto',
    actions:[{action:'open',title:design.action}],
    data:{url,type},
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const path=safeAdminPath(event.notification.data?.url);
  const url=new URL(path,self.location.origin);
  if(url.origin!==self.location.origin||!url.pathname.startsWith('/admin/'))return;
  event.waitUntil((async()=>{
    const list=await clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of list){
      try{
        if(new URL(client.url).origin===url.origin&&new URL(client.url).pathname.startsWith('/admin/')){
          if('navigate' in client)await client.navigate(url.href);
          if('focus' in client)return await client.focus();
        }
      }catch{ /* A previously closed client may be unavailable: try another. */ }
    }
    return clients.openWindow(url.href);
  })());
});
// When a push subscription expires or rotates, try to register a replacement.
// An expired login session cannot be refreshed in the background: users can
// reactivate Push after signing in. Credentials are same-origin cookies only.
self.addEventListener('pushsubscriptionchange',event=>{
  event.waitUntil((async()=>{
    try{
      const configResponse=await fetch('/api/admin/push/config',{credentials:'include',cache:'no-store'});
      if(!configResponse.ok)return;
      const config=await configResponse.json();
      if(!config.enabled||!config.publicKey)return;
      const base64=config.publicKey.replace(/-/g,'+').replace(/_/g,'/');
      const key=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const next=await self.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const data=next.toJSON();
      if(!data.endpoint||!data.keys?.p256dh||!data.keys?.auth)return;
      const response=await fetch('/api/admin/push/subscribe',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:data.endpoint,keys:data.keys,deviceLabel:'Dispositivo renovado'})});
      if(!response.ok)return;
      if(event.oldSubscription?.endpoint&&event.oldSubscription.endpoint!==data.endpoint){
        await fetch('/api/admin/push/unsubscribe',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:event.oldSubscription.endpoint})}).catch(()=>{});
      }
    }catch{ /* User can reactivate manually after login; no secret is logged. */ }
  })());
});

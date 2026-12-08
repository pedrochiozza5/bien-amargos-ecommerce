import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CheckCheck, RefreshCcw, Settings2, Smartphone, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/api';
import { useAdmin } from './AdminContext';
import { NotificationCard, eventIcon, type NotificationEvent, type NotificationFeed, type NotificationPreferences } from './NotificationCards';
import { AdminCard, AdminPage, AdminPageHeader } from './AdminUI';
import { PushDeviceManager, friendlyDeviceLabel } from './PushDeviceManager';

type PushConfig={enabled:boolean;publicKey:string;devices:number};
const defaultPrefs:NotificationPreferences={notifyOrders:true,notifyReviews:true,notifyStock:true,notifySystem:true,browserToasts:true,pushEnabled:true};
export function useNotificationCenter(state:'all'|'unread'|'archived'='all'){
  const {brand}=useAdmin();
  return useQuery({queryKey:['admin-notification-center',brand,state],queryFn:({signal})=>{const params=new URLSearchParams({state});if(brand!=='all')params.set('brand',brand);return apiGet<NotificationFeed>(`/api/admin/notification-center?${params}`,signal);},refetchInterval:15000,refetchOnWindowFocus:true,retry:1});
}
function useNotificationActions(){
  const client=useQueryClient(),{brand}=useAdmin();
  const refresh=()=>{void client.invalidateQueries({queryKey:['admin-notification-center']});};
  const read=useMutation({mutationFn:(id:number)=>apiSend(`/api/admin/notification-center/${id}/read`,'PATCH'),onSuccess:refresh,onError:(e:Error)=>toast.error(e.message)});
  const archive=useMutation({mutationFn:(id:number)=>apiSend(`/api/admin/notification-center/${id}/archive`,'PATCH'),onSuccess:refresh,onError:(e:Error)=>toast.error(e.message)});
  const readAll=useMutation({mutationFn:()=>apiSend(`/api/admin/notification-center/read-all${brand==='all'?'':`?brand=${brand}`}`,'POST'),onSuccess:refresh,onError:(e:Error)=>toast.error(e.message)});
  return {read:(id:number)=>read.mutate(id),archive:(id:number)=>archive.mutate(id),readAll:()=>readAll.mutate(),busy:read.isPending||archive.isPending||readAll.isPending};
}

// In-app toasts are useful even without Push permission. Never replay historical
// notifications on first mount; do not trigger from retries or re-rendered lists.
export function NotificationLiveAlerts(){
  const feed=useNotificationCenter();const initialized=useRef(false),highWater=useRef(0);
  useEffect(()=>{
    if(!feed.data?.items)return;
    const latest=feed.data.items.reduce((max,x)=>Math.max(max,Number(x.id)),0);
    if(!initialized.current){initialized.current=true;highWater.current=latest;return;}
    const prefs=feed.data.preferences;
    const recent=feed.data.items.filter(x=>Number(x.id)>highWater.current&&!x.readAt&&Date.now()-new Date(x.createdAt).getTime()<120000)
      .filter(x=>x.eventType.startsWith('order.')?prefs.notifyOrders:x.eventType.startsWith('review.')?prefs.notifyReviews:x.eventType.startsWith('stock.')?prefs.notifyStock:prefs.notifySystem);
    highWater.current=Math.max(highWater.current,latest);
    if(!feed.data.preferences.browserToasts)return;
    for(const item of recent.slice(0,3).reverse()){
      const Icon=eventIcon(item.eventType);
      const palette=item.severity==='critical'?'bg-red-700':item.eventType.startsWith('review.')?'bg-[#a87624]':item.eventType.startsWith('stock.')?'bg-[#a95a19]':'bg-[#164b36]';
      toast.custom(t=><button type="button" onClick={()=>toast.dismiss(t)} className="flex max-w-[350px] items-start gap-3 rounded-2xl border border-[#d6e2d6] bg-[#f9fbf7] p-4 text-left shadow-xl"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${palette}`}><Icon size={19}/></span><span className="grid gap-1 text-[#182b1f]"><strong className="text-xs">{item.title}</strong><span className="text-[11px] leading-4">{item.body}</span><span className="text-[10px] text-[#537158]">Abrí la campanita para ver el detalle.</span></span></button>,{duration:item.severity==='critical'?10000:6500});
    }
  },[feed.data]);return null;
}

export function AdminNotificationBell(){
  const [open,setOpen]=useState(false),feed=useNotificationCenter(),actions=useNotificationActions();
  return <div className="relative">
    <button type="button" onClick={()=>setOpen(v=>!v)} aria-label={`Notificaciones: ${feed.data?.unread||0} sin leer`} aria-expanded={open} className="relative grid h-10 w-10 place-items-center rounded-xl border border-black/7 bg-white text-black/65 shadow-sm"><Bell size={18}/>{Boolean(feed.data?.unread)&&<span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-[#c43e30] px-1 text-[9px] font-black text-white ring-2 ring-white">{Math.min(99,feed.data?.unread||0)}</span>}</button>
    {open&&<><button type="button" aria-label="Cerrar notificaciones" className="fixed inset-0 z-[117] cursor-default" onClick={()=>setOpen(false)}/>
      <section className="admin-notification-panel !z-[118] !w-[min(420px,calc(100vw-24px))]" aria-label="Notificaciones recientes">
        <div className="flex items-center justify-between border-b border-black/8 px-4 py-3"><div><div className="flex items-center gap-2 text-xs font-black"><BellRing size={14}/> Centro de actividad</div><div className="mt-1 text-[10px] text-black/45">{feed.data?.unread||0} sin leer · actualización automática</div></div><button type="button" aria-label="Cerrar" onClick={()=>setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg bg-black/5"><X size={16}/></button></div>
        <div className="max-h-[min(65vh,460px)] space-y-2 overflow-auto p-3">{feed.isError?<div role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">No se pudieron cargar los avisos. Revisá si aplicaste el SQL V3.0.13 y reintentá.</div>:null}{feed.isLoading?<p className="p-4 text-center text-xs text-black/45">Cargando alertas…</p>:feed.data?.items.length?feed.data.items.slice(0,7).map(event=><NotificationCard key={event.id} compact event={event} onRead={id=>{actions.read(id);setOpen(false);}}/>):!feed.isError?<p className="p-6 text-center text-xs text-black/40">Todo al día. No hay nuevos avisos.</p>:null}</div>
        <div className="flex items-center justify-between gap-2 border-t border-black/8 p-3"><button type="button" disabled={actions.busy||!feed.data?.unread} onClick={actions.readAll} className="inline-flex items-center gap-1 rounded-lg p-2 text-[10px] font-bold text-[#41654a] disabled:opacity-40"><CheckCheck size={14}/> Marcar todas leídas</button><Link onClick={()=>setOpen(false)} to="/admin/notificaciones" className="rounded-lg bg-[#164b36] px-3 py-2 text-[10px] font-black text-white">Ver todas las alertas</Link></div>
      </section>
    </>}
  </div>;
}

const labelMap:Record<keyof NotificationPreferences,string>={notifyOrders:'Pedidos y reservas',notifyReviews:'Reseñas pendientes',notifyStock:'Stock bajo y agotado',notifySystem:'Seguridad y sistema',browserToasts:'Avisos emergentes dentro del panel',pushEnabled:'Notificaciones push al dispositivo'};
const toggleList:(keyof NotificationPreferences)[]=['notifyOrders','notifyReviews','notifyStock','notifySystem','browserToasts','pushEnabled'];
function toUint8(key:string){const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
function registerWorker(){return navigator.serviceWorker.register('/admin-push-sw.js',{scope:'/admin/'});}

export function AdminNotificationCenter(){
  const [filter,setFilter]=useState<'all'|'unread'|'archived'>('all');
  const {brand,user,can}=useAdmin();
  const feed=useNotificationCenter(filter),actions=useNotificationActions(),client=useQueryClient();
  const prefs=useQuery({queryKey:['admin-notification-preferences'],queryFn:()=>apiGet<NotificationPreferences>('/api/admin/notification-center/preferences')});
  const push=useQuery({queryKey:['admin-push-config'],queryFn:()=>apiGet<PushConfig>('/api/admin/push/config')});
  const [pending,setPending]=useState(false);
  const savePrefs=useMutation({mutationFn:(values:NotificationPreferences)=>apiSend('/api/admin/notification-center/preferences','PUT',values),onSuccess:()=>{void prefs.refetch();void client.invalidateQueries({queryKey:['admin-notification-center']});toast.success('Preferencias guardadas.');},onError:(e:Error)=>toast.error(e.message)});
  const updatePref=(key:keyof NotificationPreferences,value:boolean)=>{savePrefs.mutate({...defaultPrefs,...prefs.data,[key]:value});};
  const test=useMutation({mutationFn:()=>apiSend('/api/admin/notification-center/test','POST',{brandId:brand==='all'?null:brand}),onSuccess:()=>{toast.success('Aviso de prueba generado.');void client.invalidateQueries({queryKey:['admin-notification-center']});},onError:(e:Error)=>toast.error(e.message)});
  const enablePush=async()=>{
    if(!push.data?.enabled){toast.error('Configurá VAPID en Hostinger primero.');return;}
    if(prefs.data?.pushEnabled===false){toast.error('Activá las notificaciones push en tus Preferencias.');return;}
    if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){toast.error('Este navegador no soporta notificaciones push.');return;}
    setPending(true);
    try{
      const permission=await Notification.requestPermission();
      if(permission!=='granted')throw new Error('Habilitá las notificaciones en la configuración del dispositivo.');
      const registration=await registerWorker();
      const ready=await navigator.serviceWorker.ready;
      const existing=await ready.pushManager.getSubscription();
      const subscription=existing||await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:toUint8(push.data.publicKey) as unknown as BufferSource});
      const json=subscription.toJSON();
      if(!json.endpoint||!json.keys?.p256dh||!json.keys?.auth)throw new Error('El dispositivo no devolvió claves push válidas.');
      await apiSend('/api/admin/push/subscribe','POST',{endpoint:json.endpoint,keys:json.keys,deviceLabel:friendlyDeviceLabel(navigator.userAgent)});
      void push.refetch();void client.invalidateQueries({queryKey:['admin-push-devices']});toast.success('Dispositivo activado para recibir notificaciones.');
      void registration.update();
    }catch(e:any){toast.error(e.message||'No se pudo activar Push.');}finally{setPending(false);}
  };
  const disableThisDevice=async()=>{
    setPending(true);
    try{
      const registration=await navigator.serviceWorker.getRegistration('/admin/');
      const sub=await registration?.pushManager.getSubscription();
      if(sub){await apiSend('/api/admin/push/unsubscribe','POST',{endpoint:sub.endpoint});await sub.unsubscribe();}
      void push.refetch();void client.invalidateQueries({queryKey:['admin-push-devices']});toast.success('Este dispositivo ya no recibirá Push.');
    }catch(e:any){toast.error(e.message||'No se pudo desactivar el dispositivo.');}finally{setPending(false);}
  };
  const permittedPrefKeys=toggleList.filter(key=>key!=='notifyReviews'||can('content.manage')&&user.brandScope!=='enyerbados').filter(key=>key!=='notifyStock'||can('inventory.view')).filter(key=>key!=='notifySystem'||user.role==='superadmin');
  const [extra,setExtra]=useState<NotificationEvent[]>([]);
  const [canLoadMore,setCanLoadMore]=useState(true);
  useEffect(()=>{setExtra([]);setCanLoadMore(true);},[filter,brand]);
  const items=[...(feed.data?.items||[]),...extra.filter(e=>!feed.data?.items.some(x=>x.id===e.id))];
  async function loadMore(){
    if(!feed.data?.nextCursor&&!extra.length)return;
    try{
      const cursor=extra.length?extra[extra.length-1].id:feed.data?.nextCursor;
      if(!cursor)return;
      const params=new URLSearchParams({state:filter,cursor:String(cursor)});
      if(brand!=='all')params.set('brand',brand);
      const next=await apiGet<NotificationFeed>(`/api/admin/notification-center?${params}`);
      setExtra(prev=>[...prev,...next.items.filter(x=>!prev.some(p=>p.id===x.id))]);
      if(next.nextCursor===null)setCanLoadMore(false);
    }catch(e:any){toast.error(e.message);}
  }

  return <AdminPage>
    <AdminPageHeader eyebrow="Operación · En tiempo real" title="Centro de notificaciones" description="Pedidos registrados, reseñas, stock y alertas del sistema. Historial individual por administrador y marca."/>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
      <AdminCard className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black text-[#16291f]">Actividad del negocio</h2><p className="mt-1 text-[11px] text-black/45">{feed.data?.unread||0} avisos sin leer</p></div><div className="flex gap-2"><button type="button" aria-label="Actualizar avisos" className="admin-secondary-button !p-2.5" onClick={()=>void feed.refetch()}><RefreshCcw size={15}/></button><button disabled={actions.busy||!feed.data?.unread} type="button" className="admin-secondary-button !text-[11px]" onClick={actions.readAll}><CheckCheck size={14}/> Leer todas</button></div></div>
        <div className="my-5 flex gap-2">{(['all','unread','archived'] as const).map(value=><button type="button" key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)} className={`rounded-xl px-4 py-2 text-[11px] font-bold ${filter===value?'bg-[#164b36] text-white':'bg-black/[.045] text-black/55'}`}>{value==='all'?'Todas':value==='unread'?'Sin leer':'Archivadas'}</button>)}</div>
        <div className="space-y-3" aria-live="polite">{feed.isError&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">No se pudo cargar el centro de notificaciones. Aplicá la migración SQL V3.0.13 o revisá el error del servidor.</div>}{feed.isLoading&&<p className="py-8 text-center text-sm text-black/45">Cargando…</p>}{!feed.isLoading&&!feed.isError&&!items.length&&<div className="rounded-2xl border border-dashed border-[#d6dfd4] bg-[#fafcf9] py-12 text-center text-sm text-[#56705e]"><BellRing className="mx-auto mb-3 opacity-50" size={26}/>Sin avisos en este filtro.</div>}{items.map(event=><NotificationCard key={event.id} event={event} onRead={actions.read} onArchive={actions.archive}/>)}</div>
        {canLoadMore&&feed.data?.nextCursor&&<button onClick={()=>void loadMore()} type="button" className="admin-secondary-button mt-4 w-full">Ver más avisos</button>}
      </AdminCard>
      <div className="space-y-5">
        <AdminCard className="min-w-0"><div className="flex items-center gap-2 text-sm font-black"><Settings2 size={17} className="text-[#164b36]"/> Preferencias personales</div><p className="mb-4 mt-1 text-[11px] leading-5 text-black/50">Elegí qué eventos querés recibir. Se aplican a tu usuario y a las marcas autorizadas.</p><div className="space-y-3">{permittedPrefKeys.map(key=><label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-black/[.055] p-3"><span className="text-[11px] font-semibold text-[#36483b]">{labelMap[key]}</span><input type="checkbox" checked={Boolean(prefs.data?.[key]??defaultPrefs[key])} disabled={savePrefs.isPending||prefs.isLoading} onChange={e=>updatePref(key,e.target.checked)} className="h-4 w-4 accent-[#164b36]"/></label>)}</div></AdminCard>
        <AdminCard className="min-w-0"><div className="flex items-center gap-2 text-sm font-black"><Smartphone size={17} className="text-[#164b36]"/> Notificaciones al celular</div><p className="mt-2 text-[11px] leading-5 text-black/55">Recibilas incluso con el navegador cerrado cuando Web Push esté habilitado en el servidor y aceptes el permiso de este dispositivo.</p>
          <div className={`mt-3 rounded-xl p-3 text-[11px] font-semibold ${push.data?.enabled?'bg-emerald-50 text-emerald-800':'bg-amber-50 text-amber-800'}`}>{push.isLoading?'Comprobando el servidor…':push.data?.enabled?`Servidor Push configurado · ${push.data.devices} dispositivo(s) registrados`:'Push pendiente de configurar en Hostinger (VAPID)'}</div>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={pending||!push.data?.enabled} className="admin-primary-button" onClick={()=>void enablePush()}><Bell size={15}/> Activar en este dispositivo</button><button type="button" disabled={pending} className="admin-secondary-button" onClick={()=>void disableThisDevice()}>Desactivar aquí</button></div>
          <p className="mt-3 text-[10px] leading-5 text-black/45">En iPhone: abrí Ronda Admin desde Safari, elegí Compartir → Agregar a pantalla de inicio y activá los avisos desde la app instalada. El sistema operativo decide el diseño final del aviso externo.</p>
          <button type="button" disabled={test.isPending} onClick={()=>test.mutate()} className="mt-3 text-[11px] font-bold text-[#164b36] underline underline-offset-4">Enviar notificación de prueba</button>
        </AdminCard>
        <PushDeviceManager/>
      </div>
    </div>
  </AdminPage>;
}

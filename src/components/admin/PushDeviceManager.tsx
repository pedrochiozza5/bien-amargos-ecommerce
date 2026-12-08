import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCircle2, Clock3, Laptop2, PencilLine, Send, ShieldCheck, Smartphone, Trash2, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/api';
import { AdminCard } from './AdminUI';

export type PushDevice={
  id:number;deviceLabel:string;createdAt:string;updatedAt:string;
  enabled:boolean;notifyOrders:boolean;notifyReviews:boolean;notifyStock:boolean;notifySystem:boolean;
  quietStart:string|null;quietEnd:string|null;timeZone:string;
  lastState:'pending'|'sending'|'retry'|'sent'|'dead'|null;lastSentAt:string|null;
};
type DeviceResponse={items:PushDevice[]};
type DeviceForm=Pick<PushDevice,'deviceLabel'|'enabled'|'notifyOrders'|'notifyReviews'|'notifyStock'|'notifySystem'|'quietStart'|'quietEnd'|'timeZone'>;
const categories:[keyof DeviceForm,string][]=[['notifyOrders','Pedidos nuevos'],['notifyReviews','Reseñas'],['notifyStock','Stock bajo y agotado'],['notifySystem','Avisos del sistema']];
const zones=[['America/Argentina/Buenos_Aires','Argentina (Buenos Aires)'],['America/Montevideo','Uruguay'],['America/Santiago','Chile'],['America/Lima','Perú'],['America/New_York','Nueva York'],['Europe/Madrid','Madrid'],['UTC','UTC']];
const editable=(d:PushDevice):DeviceForm=>({deviceLabel:d.deviceLabel||'Mi dispositivo',enabled:d.enabled,notifyOrders:d.notifyOrders,notifyReviews:d.notifyReviews,notifyStock:d.notifyStock,notifySystem:d.notifySystem,quietStart:d.quietStart,quietEnd:d.quietEnd,timeZone:d.timeZone});
const dateLabel=(value:string|null)=>value?new Date(value).toLocaleString('es-AR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Sin envíos aún';
function stateLabel(d:PushDevice){
  if(!d.enabled)return {label:'Pausado',tone:'bg-slate-100 text-slate-600'};
  if(d.lastState==='sent')return {label:'Proveedor aceptó el último aviso',tone:'bg-emerald-50 text-emerald-800'};
  if(d.lastState==='dead')return {label:'Último envío no completado',tone:'bg-red-50 text-red-700'};
  if(d.lastState==='retry')return {label:'Reintentando entrega',tone:'bg-amber-50 text-amber-800'};
  if(d.lastState==='pending'||d.lastState==='sending')return {label:'Entrega en proceso',tone:'bg-amber-50 text-amber-800'};
  return {label:'Registrado',tone:'bg-emerald-50 text-emerald-800'};
}
export function friendlyDeviceLabel(ua:string):string{
  const platform=/iPhone/i.test(ua)?'iPhone':/iPad/i.test(ua)?'iPad':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'PC Windows':/Macintosh|Mac OS/i.test(ua)?'Mac':'Equipo';
  const browser=/Edg\//.test(ua)?'Edge':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Navegador';
  return `${platform} · ${browser}`;
}
function DeviceCard({device,currentId,onChanged,onDeleted}:{device:PushDevice;currentId:number|null;onChanged:()=>void;onDeleted:(id:number)=>void}){
  const [draft,setDraft]=useState<DeviceForm>(()=>editable(device)),[expanded,setExpanded]=useState(false);
  useEffect(()=>{setDraft(editable(device));},[device]);
  const [pending,setPending]=useState(false);
  const dirty=JSON.stringify(draft)!==JSON.stringify(editable(device));
  const status=stateLabel(device),isCurrent=device.id===currentId;
  const save=async()=>{
    setPending(true);
    try{
      if(!draft.deviceLabel.trim())throw new Error('Ingresá un nombre para el dispositivo.');
      await apiSend(`/api/admin/push/devices/${device.id}`,'PATCH',draft);
      toast.success('Preferencias del dispositivo guardadas.');onChanged();
    }catch(e:any){toast.error(e.message||'No se pudo guardar.');}finally{setPending(false);}
  };
  const sendTest=async()=>{
    setPending(true);
    try{await apiSend(`/api/admin/push/devices/${device.id}/test`,'POST',{});toast.success('Aviso de prueba en cola para este dispositivo.');onChanged();}
    catch(e:any){toast.error(e.message||'No se pudo enviar la prueba.');}finally{setPending(false);}
  };
  const remove=async()=>{
    if(!window.confirm(`¿Quitar “${device.deviceLabel}” de tus dispositivos? No afectará a los demás.`))return;
    setPending(true);
    try{
      await apiSend(`/api/admin/push/devices/${device.id}`,'DELETE');
      if(isCurrent&&'serviceWorker' in navigator){
        const registration=await navigator.serviceWorker.getRegistration('/admin/');
        const local=await registration?.pushManager.getSubscription();
        await local?.unsubscribe().catch(()=>{});
      }
      onDeleted(device.id);toast.success('Dispositivo desvinculado.');
    }
    catch(e:any){toast.error(e.message||'No se pudo desvincular.');}finally{setPending(false);}
  };
  const quiet=draft.quietStart!==null&&draft.quietEnd!==null;
  return <section className={`rounded-[18px] border p-4 ${device.enabled?'border-[#d9e2d7] bg-white':'border-[#e0e0d9] bg-[#f9f8f5]'}`}>
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f2eb] text-[#164b36]">{/iphone|android|ipad/i.test(device.deviceLabel)?<Smartphone size={19}/>:<Laptop2 size={19}/>}</span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><strong className="text-[12px] text-[#203528]">{device.deviceLabel||'Mi dispositivo'}</strong>{isCurrent&&<span className="rounded-full bg-[#164b36] px-2 py-1 text-[9px] font-bold text-white">Este dispositivo</span>}</div><p className="mt-1 text-[10px] text-black/45">Último envío aceptado: {dateLabel(device.lastSentAt)}</p></div>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${status.tone}`}>{status.label}</span><button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[11px] font-bold text-[#164b36] hover:bg-[#eff5f0]"><PencilLine size={13}/> {expanded?'Ocultar ajustes':'Configurar'}</button></div>
    {expanded&&<div className="mt-4 space-y-4 border-t border-black/8 pt-4">
      <label className="block text-[11px] font-bold text-[#334638]">Nombre para reconocerlo<input type="text" value={draft.deviceLabel} onChange={e=>setDraft(s=>({...s,deviceLabel:e.target.value}))} maxLength={60} className="mt-1 block w-full rounded-xl border border-[#d5ded2] bg-white p-2.5 text-xs text-[#1b3022]"/></label>
      <label className="flex items-center justify-between gap-3 rounded-xl bg-[#edf5ee] p-3 text-[11px] font-bold text-[#164b36]"><span>Recibir Push en este equipo</span><input type="checkbox" className="h-4 w-4 accent-[#164b36]" checked={draft.enabled} onChange={e=>setDraft(s=>({...s,enabled:e.target.checked}))}/></label>
      <div><p className="mb-2 text-[11px] font-bold text-[#334638]">Tipos de avisos</p><div className="grid gap-2 sm:grid-cols-2">{categories.map(([key,label])=><label key={key} className="flex items-center gap-2 rounded-lg border border-[#e5e9df] p-2 text-[10px] text-[#46574b]"><input type="checkbox" checked={Boolean(draft[key])} onChange={e=>setDraft(s=>({...s,[key]:e.target.checked}))} className="h-4 w-4 accent-[#164b36]"/>{label}</label>)}</div></div>
      <label className="flex items-center gap-2 text-[11px] font-bold text-[#334638]"><input type="checkbox" checked={quiet} onChange={e=>setDraft(s=>({...s,quietStart:e.target.checked?'22:00':null,quietEnd:e.target.checked?'08:00':null}))} className="h-4 w-4 accent-[#164b36]"/><Clock3 size={14}/> Silenciar avisos no críticos en un horario</label>
      {quiet&&<><div className="grid grid-cols-2 gap-2"><label className="text-[10px] text-black/65">Desde<input aria-label="Inicio horario silencioso" type="time" value={draft.quietStart||'22:00'} onChange={e=>setDraft(s=>({...s,quietStart:e.target.value}))} className="mt-1 block w-full rounded-lg border border-[#d5ded2] p-2"/></label><label className="text-[10px] text-black/65">Hasta<input aria-label="Fin horario silencioso" type="time" value={draft.quietEnd||'08:00'} onChange={e=>setDraft(s=>({...s,quietEnd:e.target.value}))} className="mt-1 block w-full rounded-lg border border-[#d5ded2] p-2"/></label></div><label className="block text-[10px] text-black/65">Zona horaria<select value={draft.timeZone} onChange={e=>setDraft(s=>({...s,timeZone:e.target.value}))} className="mt-1 block w-full rounded-lg border border-[#d5ded2] bg-white p-2">{!zones.some(([z])=>z===draft.timeZone)&&<option value={draft.timeZone}>{draft.timeZone}</option>}{zones.map(([z,label])=><option key={z} value={z}>{label}</option>)}</select></label><p className="text-[10px] leading-5 text-black/50">Los avisos normales se entregan al terminar el horario silencioso. Los críticos pasan igualmente.</p></>}
      <div className="flex flex-wrap gap-2"><button type="button" disabled={pending||!dirty} onClick={()=>void save()} className="admin-primary-button !text-[11px] disabled:opacity-50"><CheckCircle2 size={14}/> Guardar cambios</button><button type="button" onClick={()=>setDraft(editable(device))} disabled={pending||!dirty} className="admin-secondary-button !text-[11px] disabled:opacity-50">Descartar</button></div>
    </div>}
    <div className="mt-3 flex flex-wrap gap-2 border-t border-black/[.055] pt-3"><button type="button" disabled={pending||!device.enabled} onClick={()=>void sendTest()} className="inline-flex items-center gap-1 rounded-lg bg-[#f0f5ef] px-3 py-2 text-[10px] font-bold text-[#164b36] disabled:opacity-45"><Send size={13}/> Probar este equipo</button><button type="button" disabled={pending} onClick={()=>void remove()} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-bold text-[#a14343] hover:bg-red-50"><Trash2 size={13}/> Desvincular</button></div>
  </section>;
}
export function PushDeviceManager(){
  const client=useQueryClient();
  const query=useQuery({queryKey:['admin-push-devices'],queryFn:()=>apiGet<DeviceResponse>('/api/admin/push/devices'),retry:1,refetchOnWindowFocus:true});
  const [currentId,setCurrentId]=useState<number|null>(null),[supported,setSupported]=useState<boolean|null>(null);
  useEffect(()=>{
    let alive=true;
    void (async()=>{
      if(!('serviceWorker' in navigator)||!('PushManager' in window)){if(alive)setSupported(false);return;}
      try{
        const registration=await navigator.serviceWorker.getRegistration('/admin/');
        const sub=await registration?.pushManager.getSubscription();
        if(!alive)return;
        setSupported(true);
        if(!sub){setCurrentId(null);return;}
        const result=await apiSend<{deviceId:number|null}>('/api/admin/push/devices/current','POST',{endpoint:sub.endpoint});
        if(alive)setCurrentId(result.deviceId);
      }catch{if(alive)setCurrentId(null);}
    })();return()=>{alive=false;};
  },[query.data]);
  const refresh=()=>void client.invalidateQueries({queryKey:['admin-push-devices']});
  return <AdminCard className="min-w-0">
    <div className="flex items-center gap-2 text-sm font-black text-[#193325]"><ShieldCheck size={18} className="text-[#164b36]"/> Mis dispositivos</div>
    <p className="mt-1 text-[11px] leading-5 text-black/50">Cada equipo puede tener alertas y horarios distintos. Podés revocar los que ya no uses.</p>
    {supported===false&&<div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900"><WifiOff size={16}/> Este navegador no admite Push. Tu historial sigue funcionando.</div>}
    {query.isError&&<p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-[11px] text-red-700">No se pudo consultar la lista. Comprobá que aplicaste la migración V3.0.14.</p>}
    <div className="mt-4 space-y-3">{query.isLoading?<p className="text-xs text-black/45">Cargando dispositivos…</p>:query.data?.items.length?query.data.items.map(device=><DeviceCard key={device.id} device={device} currentId={currentId} onChanged={refresh} onDeleted={id=>{if(id===currentId)setCurrentId(null);refresh();}}/>):!query.isError?<div className="rounded-xl border border-dashed border-[#d8dfd5] p-5 text-center text-[11px] text-black/50"><BellRing className="mx-auto mb-2" size={20}/> Todavía no registraste dispositivos. Activá Push arriba para empezar.</div>:null}</div>
    <p className="mt-3 text-[10px] leading-5 text-black/40">«Proveedor aceptó el último aviso» no significa que el usuario lo haya abierto o leído. Los avisos permanecen en el historial del panel.</p>
  </AdminCard>;
}

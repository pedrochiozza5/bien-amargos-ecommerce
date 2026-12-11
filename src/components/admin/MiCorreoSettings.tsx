import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Truck, ShieldCheck } from 'lucide-react';
import { apiGet, apiSend } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminContext';
import { money } from '@/lib/format';

type Status={configured:boolean;mode:'test'|'production'|null;originPostalCode:string|null};
type Rate={deliveredType:'D'|'S';productType:string;productName:string;price:number;deliveryTimeMin:string;deliveryTimeMax:string};
type Quote={mode:string;validTo:string;rates:Rate[]};
type Tracking={trackingNumber:string;events:{event:string;date:string;branch:string;status?:string}[]}[];
export function MiCorreoSettings(){
 const {user}=useAdmin();
 const [shippingId,setShippingId]=useState('');
 const [tracking,setTracking]=useState<Tracking|null>(null);
 const [trackingError,setTrackingError]=useState('');
 const [trackingBusy,setTrackingBusy]=useState(false);
 async function track(){setTrackingBusy(true);setTracking(null);setTrackingError('');try{const result=await apiSend<{shipments:Tracking}>('/api/admin/micorreo/tracking','POST',{shippingId:shippingId.trim()});setTracking(result.shipments);}catch(e){setTrackingError(e instanceof Error?e.message:'No se pudo consultar.');}finally{setTrackingBusy(false);}}
 const status=useQuery({queryKey:['micorreo-status'],queryFn:()=>apiGet<Status>('/api/admin/micorreo/status')});
 const [form,setForm]=useState({postalCodeDestination:'',weight:'',height:'',width:'',length:''});
 const [quote,setQuote]=useState<Quote|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 async function run(kind:'check'|'quote'){
  setBusy(true);setMessage('');setQuote(null);
  try{
   if(kind==='check'){await apiSend('/api/admin/micorreo/check','POST');setMessage('Autenticación correcta.');}
   else{const {postalCodeDestination,weight,height,width,length}=form;setQuote(await apiSend<Quote>('/api/admin/micorreo/quote','POST',{postalCodeDestination,dimensions:{weight:Number(weight),height:Number(height),width:Number(width),length:Number(length)}}));}
  }catch(e){setMessage(e instanceof Error?e.message:'No se pudo completar la consulta.');}finally{setBusy(false);}
 }
 return <div className="mt-5 grid gap-4">
  <div className="rounded-[18px] border border-black/10 p-4"><div className="flex items-center gap-2 font-black"><Truck size={20}/> Correo Argentino · MiCorreo</div><p className="mt-2 text-xs text-black/65">{status.isLoading?'Consultando configuración…':status.isError?'No se pudo consultar la configuración.':status.data?.configured?`Configurado · ${status.data.mode==='test'?'Pruebas':'Producción'} · Origen CP ${status.data.originPostalCode}`:'Pendiente de credenciales. No se realizan envíos ni cotizaciones reales.'}</p><button type="button" disabled={!status.data?.configured||busy} onClick={()=>run('check')} className="admin-primary-button mt-3"><ShieldCheck size={15}/> Verificar autenticación</button></div>
  <div className="grid gap-3 rounded-[18px] border border-black/10 p-4 sm:grid-cols-2"><h3 className="font-black sm:col-span-2">Cotizar un paquete</h3><p className="text-xs text-black/65 sm:col-span-2">Ingresá medidas del paquete ya embalado. Esta herramienta no crea envíos ni modifica productos.</p>
  {([['postalCodeDestination','CP de destino'],['weight','Peso (gramos)'],['height','Alto (cm)'],['width','Ancho (cm)'],['length','Largo (cm)']] as const).map(([key,label])=><label key={key} className="admin-field-label">{label}<input className="admin-input" disabled={busy} inputMode="numeric" value={form[key]} onChange={e=>{setForm(f=>({...f,[key]:e.target.value}));setQuote(null);setMessage('')}}/></label>)}
  <button type="button" disabled={!status.data?.configured||busy} className="admin-primary-button w-fit sm:col-span-2" onClick={()=>run('quote')}>Consultar tarifas</button></div>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {quote&&<div className="grid gap-2"><p className="text-xs text-black/65">Válida hasta {new Date(quote.validTo).toLocaleString('es-AR')} · {quote.mode==='test'?'Pruebas':'Producción'}</p>{quote.rates.map((r,i)=><div key={i} className="flex items-center justify-between gap-3 rounded-[14px] border border-black/10 p-3"><div><strong className="text-sm">{r.productName}</strong><p className="text-xs text-black/65">{r.deliveredType==='D'?'Domicilio':'Sucursal'} · {r.deliveryTimeMin}–{r.deliveryTimeMax} días (estimado)</p></div><strong>{money(r.price)}</strong></div>)}{!quote.rates.length&&<p>No hay opciones de envío.</p>}</div>}
  {!user.brandScope&&<div className="grid gap-3 rounded-[18px] border border-black/10 p-4"><h3 className="font-black">Seguimiento de envíos</h3><p className="text-xs text-black/65">Consultá los movimientos informados por Correo Argentino con un número de seguimiento existente. No modifica el estado de ningún pedido.</p><label className="admin-field-label">Número de seguimiento<input className="admin-input" maxLength={80} disabled={trackingBusy} value={shippingId} onChange={e=>{setShippingId(e.target.value);setTracking(null);setTrackingError('')}}/></label><button type="button" className="admin-primary-button w-fit" disabled={!status.data?.configured||trackingBusy||!/^[A-Za-z0-9-]{5,80}$/.test(shippingId.trim())} onClick={track}>{trackingBusy?'Consultando…':'Consultar seguimiento'}</button>
  {trackingError&&<p role="alert" className="text-sm">{trackingError}</p>}
  {tracking&&<div className="grid gap-2" role="status">{tracking.flatMap(s=>s.events).length===0?<p className="text-xs">Correo todavía no informa movimientos para este envío.</p>:tracking.map((s,i)=><div key={i} className="grid gap-2"><strong className="text-sm">{s.trackingNumber}</strong>{s.events.map((e,j)=><div key={j} className="rounded-[12px] bg-black/5 p-3"><div className="text-sm font-black">{e.event}</div><div className="mt-1 text-xs text-black/65">{e.date} · {e.branch}{e.status?' · '+e.status:''}</div></div>)}</div>)}</div>}
  </div>}
 </div>;
}

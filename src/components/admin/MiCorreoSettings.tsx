import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Truck, ShieldCheck } from 'lucide-react';
import { apiGet, apiSend } from '@/lib/api';
import { money } from '@/lib/format';

type Status={configured:boolean;mode:'test'|'production'|null;originPostalCode:string|null};
type Rate={deliveredType:'D'|'S';productType:string;productName:string;price:number;deliveryTimeMin:string;deliveryTimeMax:string};
type Quote={mode:string;validTo:string;rates:Rate[]};
export function MiCorreoSettings(){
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
  {([['postalCodeDestination','CP de destino'],['weight','Peso (gramos)'],['height','Alto (cm)'],['width','Ancho (cm)'],['length','Largo (cm)']] as const).map(([key,label])=><label key={key} className="admin-field-label">{label}<input className="admin-input" inputMode="numeric" value={form[key]} onChange={e=>{setForm(f=>({...f,[key]:e.target.value}));setQuote(null);setMessage('')}}/></label>)}
  <button type="button" disabled={!status.data?.configured||busy} className="admin-primary-button w-fit sm:col-span-2" onClick={()=>run('quote')}>Consultar tarifas</button></div>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {quote&&<div className="grid gap-2"><p className="text-xs text-black/65">Válida hasta {new Date(quote.validTo).toLocaleString('es-AR')} · {quote.mode==='test'?'Pruebas':'Producción'}</p>{quote.rates.map((r,i)=><div key={i} className="flex items-center justify-between gap-3 rounded-[14px] border border-black/10 p-3"><div><strong className="text-sm">{r.productName}</strong><p className="text-xs text-black/65">{r.deliveredType==='D'?'Domicilio':'Sucursal'} · {r.deliveryTimeMin}–{r.deliveryTimeMax} días (estimado)</p></div><strong>{money(r.price)}</strong></div>)}{!quote.rates.length&&<p>No hay opciones de envío.</p>}</div>}
 </div>;
}

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, Save, Eye, EyeOff, Star } from 'lucide-react';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/api';
import { AdminPage, AdminPageHeader, AdminCard, AdminEmpty } from '@/components/admin/AdminUI';
import { useAdmin } from '@/components/admin/AdminContext';
import { reviewDate, type Review } from '@/components/storefront/ReviewsShowcase';
import { Link } from 'react-router-dom';

type ReviewState='pending'|'published'|'hidden'|'rejected';
const labels:Record<ReviewState,string>={pending:'Pendiente',published:'Publicada',hidden:'Oculta',rejected:'Rechazada'};
const origins:Record<string,string>={legacy:'Anterior',general:'Tienda',checkout:'Fin de pedido',delivery:'Después de entrega'};
type AdminReview=Review & {sortOrder:number;active:boolean;status:ReviewState;source:string;orderId?:number;orderCode?:string;orderDate?:string;productId?:number};
export function AdminReviews(){
  const {user,can}=useAdmin();
  const allowed=can('content.manage')&&user.brandScope!=='enyerbados';
  const qc=useQueryClient();
  const q=useQuery({queryKey:['admin-reviews'],queryFn:({signal})=>apiGet<AdminReview[]>('/api/admin/reviews',signal),enabled:allowed});
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState<'all'|ReviewState>('pending');
  const [rating,setRating]=useState('');const [source,setSource]=useState('');const [from,setFrom]=useState('');const [to,setTo]=useState('');
  const [orders,setOrders]=useState<Record<number,string>>({});
  function refresh(){void qc.invalidateQueries({queryKey:['admin-reviews']});void qc.invalidateQueries({queryKey:['public-reviews']});void qc.invalidateQueries({queryKey:['admin-review-count']});}
  const save=useMutation({mutationFn:({id,status,sortOrder}:{id:number;status:ReviewState;sortOrder:number})=>apiSend(`/api/admin/reviews/${id}`,'PUT',{status,sortOrder}),onSuccess:(_data,v)=>{setOrders(o=>{const next={...o};delete next[v.id];return next;});toast.success('Reseña actualizada.');refresh();},onError:(e:Error)=>toast.error(e.message)});
  const del=useMutation({mutationFn:(id:number)=>apiSend(`/api/admin/reviews/${id}`,'DELETE'),onSuccess:()=>{toast.success('Reseña eliminada.');refresh();},onError:(e:Error)=>toast.error(e.message)});
  const busy=save.isPending||del.isPending;
  const all=q.data||[];
  const term=search.toLocaleLowerCase('es-AR').trim();
  const filtered=all.filter(r=>(filter==='all'||r.status===filter)&&(!rating||String(r.rating)===rating)&&(!source||r.source===source)&&(!from||String(r.createdAt||'').slice(0,10)>=from)&&(!to||String(r.createdAt||'').slice(0,10)<=to)&&[r.author,r.location,r.quote,r.productName||'',r.variantName||''].some(v=>v.toLocaleLowerCase('es-AR').includes(term)));
  if(!allowed)return <AdminPage><AdminEmpty title="Sin acceso" description="Este módulo de contenido pertenece a Bien Amargos."/></AdminPage>;
  return <AdminPage>
    <AdminPageHeader eyebrow="Comunidad · Bien Amargos" title="Reseñas" description="Los clientes dejan sus opiniones desde la tienda. Revisá, publicá o moderá las reseñas sin modificar su texto ni su calificación."/>
    {q.isError&&<div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{q.error.message} <button type="button" className="underline" onClick={()=>q.refetch()}>Reintentar</button></div>}
    <AdminCard className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-black">Moderación de reseñas</h2><span className="text-xs font-semibold text-black/60">{all.filter(r=>r.status==='pending').length} pendientes · {all.filter(r=>r.active).length} publicadas</span></div>
      <div className="mb-3 flex flex-wrap gap-2">{([{value:'pending',label:'Pendientes'},{value:'published',label:'Publicadas'},{value:'hidden',label:'Ocultas'},{value:'rejected',label:'Rechazadas'},{value:'all',label:'Todas'}] as const).map(f=><button key={f.value} type="button" aria-pressed={filter===f.value} className={filter===f.value?'admin-primary-button':'admin-secondary-button'} onClick={()=>setFilter(f.value)}>{f.label}</button>)}</div>
      <label className="admin-field-label">Buscar<input className="admin-input" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nombre, producto, ciudad o comentario"/></label>
      <div className="mt-3 grid gap-2 sm:grid-cols-4"><label className="admin-field-label">Estrellas<select className="admin-input" value={rating} onChange={e=>setRating(e.target.value)}><option value="">Todas</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><label className="admin-field-label">Origen<select className="admin-input" value={source} onChange={e=>setSource(e.target.value)}><option value="">Todos</option>{Object.entries(origins).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="admin-field-label">Desde<input type="date" className="admin-input" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="admin-field-label">Hasta<input type="date" className="admin-input" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
      <p className="mt-3 text-xs leading-5 text-black/60">Moderá spam, datos privados y contenido abusivo. Una valoración baja no es motivo para rechazar una opinión válida. El estado no acredita una compra verificada.</p>
      {q.isLoading?<p className="mt-4 text-sm">Cargando reseñas…</p>:!q.isError&&filtered.length===0?<AdminEmpty title={term?'Sin coincidencias':'No hay reseñas en este filtro'} description="Los clientes pueden dejar su reseña directamente desde la portada."/>:null}
      <div className="mt-4 grid min-w-0 gap-3 lg:grid-cols-2">{filtered.map(r=>{const value=orders[r.id]??String(r.sortOrder);const number=Number(value);const valid=value.trim()!==''&&Number.isInteger(number)&&number>=0&&number<=999999;return <article key={r.id} className="min-w-0 rounded-2xl border border-black/10 bg-[#faf8f2] p-4 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><div className="font-black">{r.author}</div><div className="mt-1 text-xs text-black/60">{r.location||'Sin ciudad'}</div></div><span className="flex items-center gap-1 text-xs font-semibold">{r.active?<Eye size={14}/>:<EyeOff size={14}/>} {labels[r.status]}</span></div>
        <div className="mt-3 text-xs leading-5 text-black/65">{r.productName&&<div>Producto: {r.productSlug?<a className="underline" href={`/producto/${encodeURIComponent(r.productSlug)}`} target="_blank" rel="noreferrer">{r.productName}</a>:r.productName}{r.variantName&&` · ${r.variantName}`}</div>}<div>Fecha: {reviewDate(r.createdAt)} · {origins[r.source]||r.source}</div>{r.orderCode&&<div>Pedido: <Link className="underline" to={`/admin/pedidos?search=${encodeURIComponent(r.orderCode)}`}>{r.orderCode}</Link> · {reviewDate(r.orderDate)}</div>}</div><div className="mt-3 flex items-center gap-1 text-[#946516]"><Star size={15} className="fill-current" aria-hidden="true"/>{r.rating}/5</div><p className="mt-2 whitespace-pre-line text-sm leading-6">{r.quote}</p>
        <div className="mt-4 flex flex-wrap items-end gap-2"><label className="admin-field-label max-w-[140px]">Orden<input className="admin-input" type="number" min={0} max={999999} step={1} value={value} onChange={e=>setOrders(o=>({...o,[r.id]:e.target.value}))}/></label><button type="button" disabled={busy||!valid||number===r.sortOrder} className="admin-secondary-button" onClick={()=>save.mutate({id:r.id,status:r.status,sortOrder:number})}><Save size={14}/> Guardar orden</button></div>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy} className={r.active?'admin-secondary-button':'admin-primary-button'} onClick={()=>save.mutate({id:r.id,status:r.active?'hidden':'published',sortOrder:r.sortOrder})}>{r.active?<EyeOff size={14}/>:<Eye size={14}/>} {r.active?'Ocultar':'Aprobar y publicar'}</button>{r.status!=='rejected'&&<button type="button" disabled={busy} className="admin-secondary-button" onClick={()=>{if(confirm('¿Rechazar por incumplimiento de las normas de moderación?'))save.mutate({id:r.id,status:'rejected',sortOrder:r.sortOrder});}}>Rechazar</button>}<button type="button" disabled={busy} className="admin-secondary-button text-red-700" onClick={()=>{if(confirm('¿Eliminar definitivamente esta reseña?'))del.mutate(r.id);}}><Trash2 size={14}/> Eliminar</button></div>
      </article>})}</div>
    </AdminCard>
  </AdminPage>;
}

import { AlertTriangle, Archive, BellRing, Check, Clock3, PackageX, ShoppingBag, ShieldAlert, Star } from 'lucide-react';
import { Link } from 'react-router-dom';

export type NotificationEvent={id:number;eventType:string;severity:'info'|'success'|'warning'|'critical';brandId:'amargos'|'enyerbados'|null;title:string;body:string;href:string;entityId:number|null;createdAt:string;readAt:string|null;archivedAt:string|null};
export type NotificationPreferences={notifyOrders:boolean;notifyReviews:boolean;notifyStock:boolean;notifySystem:boolean;browserToasts:boolean;pushEnabled:boolean};
export type NotificationFeed={items:NotificationEvent[];unread:number;nextCursor:number|null;preferences:NotificationPreferences};

export function eventIcon(type:string){if(type==='order.new')return ShoppingBag;if(type.startsWith('order.'))return Clock3;if(type.startsWith('review.'))return Star;if(type.startsWith('stock.'))return PackageX;if(type.startsWith('system.'))return ShieldAlert;return BellRing;}
const tones={
  success:{icon:'bg-[#e0f3e6] text-[#176943]',card:'border-l-[#29835b]',badge:'bg-[#e0f3e6] text-[#176943]'},
  info:{icon:'bg-[#fff2d8] text-[#8b5d18]',card:'border-l-[#d4a54b]',badge:'bg-[#fff2d8] text-[#8b5d18]'},
  warning:{icon:'bg-[#fff0da] text-[#9c5514]',card:'border-l-[#e09a3d]',badge:'bg-[#fff0da] text-[#9c5514]'},
  critical:{icon:'bg-[#fde6e6] text-[#b32626]',card:'border-l-[#e04d48]',badge:'bg-[#fde6e6] text-[#b32626]'},
};
const brandNames:Record<string,string>={amargos:'Bien Amargos',enyerbados:'Bien Yerbados'};
function relativeDate(value:string){
  const d=new Date(value),delta=Date.now()-d.getTime();if(!Number.isFinite(delta))return '';
  if(delta<60_000)return 'ahora';if(delta<3600_000)return `hace ${Math.floor(delta/60_000)} min`;
  if(delta<86400_000)return `hace ${Math.floor(delta/3600_000)} h`;
  return d.toLocaleDateString('es-AR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
}
export function NotificationCard({event,compact=false,onRead,onArchive}:{event:NotificationEvent;compact?:boolean;onRead?:(id:number)=>void;onArchive?:(id:number)=>void}){
  const Icon=eventIcon(event.eventType),tone=tones[event.severity]||tones.info;
  return <article className={`group relative rounded-[16px] border border-black/[.06] border-l-[3px] ${tone.card} ${event.readAt?'bg-[#fbfaf6]':'bg-white shadow-[0_5px_20px_rgba(20,35,25,.045)]'} ${compact?'p-3':'p-4'}`}>
    <div className="flex items-start gap-3">
      <span className={`grid shrink-0 place-items-center rounded-[13px] ${tone.icon} ${compact?'h-10 w-10':'h-12 w-12'}`}><Icon size={compact?17:20} aria-hidden="true"/></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className={`text-[11px] font-black leading-5 text-[#1c2920] ${event.readAt?'opacity-70':''}`}>{event.title}</span>{!event.readAt&&<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e2ac3c]" aria-label="Sin leer"/>}</div>
        <p className="mt-0.5 text-[11px] leading-[1.65] text-[#536158]">{event.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[9px] font-semibold text-[#899088]"><span>{event.brandId?brandNames[event.brandId]:'Ronda Admin'}</span><span>·</span><time dateTime={event.createdAt}>{relativeDate(event.createdAt)}</time></div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={event.href.startsWith('/admin/')?event.href:'/admin/notificaciones'} onClick={()=>onRead?.(event.id)} className="rounded-lg bg-[#164b36] px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-[#286948] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#164b36]">Ver detalle</Link>
          {!event.readAt&&<button type="button" onClick={()=>onRead?.(event.id)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-[#526257] hover:bg-black/5"><Check size={12}/> Leída</button>}
          {onArchive&&<button type="button" onClick={()=>onArchive(event.id)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-[#526257] hover:bg-black/5"><Archive size={12}/> Archivar</button>}
        </div>
      </div>
    </div>
  </article>;
}

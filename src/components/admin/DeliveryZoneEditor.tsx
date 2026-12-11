import { useState } from 'react';
import { Plus, MapPin, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_PICKUP_ZONES, PROVINCES, parsePickupZones, validDestination, isPickupOnly, type Destination } from '../../../server/lib/deliveryZones';

const serialize = (zones: Destination[]) => zones.map(z=>[z.province,z.locality,z.postalCode].join(' | ')).join('\n');
export function DeliveryZoneEditor({value,onChange}:{value:string;onChange:(value:string)=>void}) {
  const [draft,setDraft]=useState<Destination>({province:'Buenos Aires',locality:'',postalCode:''});
  let zones:Destination[];
  try { zones=parsePickupZones(value); } catch {
    return <div className="mt-5 grid gap-3"><p role="alert">La configuración guardada no tiene un formato válido.</p><button type="button" className="admin-primary-button w-fit" onClick={()=>onChange(DEFAULT_PICKUP_ZONES)}>Restaurar zonas iniciales</button></div>;
  }
  function add() {
    const next={province:draft.province,locality:draft.locality.trim(),postalCode:draft.postalCode.trim().toUpperCase()};
    if(!validDestination(next)||next.locality.includes('|')||next.locality.includes('\n'))return toast.error('Revisá los datos de la localidad.');
    if(isPickupOnly(next,zones))return toast.error('Esta localidad ya está configurada.');
    const serialized=serialize([...zones,next]);
    if(serialized.length>2000||zones.length>=40)return toast.error('Se alcanzó el límite de configuración.');
    onChange(serialized);setDraft(d=>({...d,locality:'',postalCode:''}));
  }
  return <div className="mt-5 grid gap-4">
    <div className="grid gap-2">{zones.map((zone,i)=><div key={i} className="flex items-center gap-3 rounded-[16px] border border-black/10 bg-[#faf9f5] p-3"><MapPin size={19} className="shrink-0 text-[#174d35]"/><div className="min-w-0 flex-1"><div className="text-sm font-black">{zone.locality}</div><div className="mt-1 text-xs text-black/65">{zone.province} · CP {zone.postalCode} · Solo retiro</div></div><button type="button" className="admin-icon-button shrink-0" aria-label={`Quitar ${zone.locality}`} onClick={()=>onChange(serialize(zones.filter((_,j)=>j!==i)))}><Trash2 size={16}/></button></div>)}</div>
    {!zones.length&&<p className="text-xs text-black/65">Sin restricciones: todas las localidades pueden elegir envío a coordinar.</p>}
    <div className="grid gap-3 rounded-[18px] border border-black/10 p-4 sm:grid-cols-2">
      <h3 className="text-sm font-black sm:col-span-2">Agregar localidad</h3>
      <label className="admin-field-label sm:col-span-2">Provincia<select className="admin-input" value={draft.province} onChange={e=>setDraft(d=>({...d,province:e.target.value}))}>{PROVINCES.map(p=><option key={p}>{p}</option>)}</select></label>
      <label className="admin-field-label">Localidad<input className="admin-input" maxLength={100} value={draft.locality} onChange={e=>setDraft(d=>({...d,locality:e.target.value}))}/></label>
      <label className="admin-field-label">Código postal<input className="admin-input" maxLength={8} value={draft.postalCode} onChange={e=>setDraft(d=>({...d,postalCode:e.target.value}))}/></label>
      <button type="button" className="admin-primary-button w-fit sm:col-span-2" onClick={add}><Plus size={15}/> Agregar a solo retiro</button>
    </div>
    <button type="button" className="text-left text-xs font-bold underline" onClick={()=>onChange(DEFAULT_PICKUP_ZONES)}>Restaurar zonas iniciales</button>
    <p className="text-xs leading-relaxed text-black/65">Guardá los cambios desde el botón superior. La configuración aplica a ambas marcas y no bloquea localidades distintas que compartan código postal.</p>
  </div>;
}

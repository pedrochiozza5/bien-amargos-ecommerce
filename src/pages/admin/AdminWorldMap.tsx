import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DatabaseBackup, MapPin, Plus, Save, Search, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/api';
import type { MateroLocation } from '@/lib/types';
import { WorldMapCanvas } from '@/components/storefront/WorldMapCanvas';
import { AdminMediaPicker } from '@/components/admin/AdminMediaPicker';
import { AdminImageActions } from '@/components/admin/AdminImageUpload';

const blank:MateroLocation={id:0,name:'',city:'',province:'',country:'',latitude:-36.72,longitude:-56.68,description:'',imageUrl:'',brandId:'amargos',featured:false,active:true,sortOrder:0};
export function AdminWorldMap(){
  const fileInput=useRef<HTMLInputElement>(null);
  const [classification,setClassification]=useState<{done:number;total:number;updated:number;pending:number;skipped:number}|null>(null);
  const [classifying,setClassifying]=useState(false);
  const qc=useQueryClient(); const q=useQuery({queryKey:['admin-world-maters'],queryFn:()=>apiGet<MateroLocation[]>('/api/admin/world-maters')}); const [selected,setSelected]=useState<MateroLocation|null>(null); const [draft,setDraft]=useState<MateroLocation>(blank); const [term,setTerm]=useState(''); const [geoTerm,setGeoTerm]=useState(''); const [geoResults,setGeoResults]=useState<Array<{name:string;latitude:number;longitude:number}>>([]); const [geoLoading,setGeoLoading]=useState(false); const [picker,setPicker]=useState(false);
  const list=useMemo(()=>(q.data||[]).filter(x=>[x.name,x.city,x.province,x.country].filter(Boolean).join(' ').toLowerCase().includes(term.toLowerCase())),[q.data,term]);
  const save=useMutation({mutationFn:async()=>draft.id?apiSend(`/api/admin/world-maters/${draft.id}`,'PUT',payload(draft)):apiSend('/api/admin/world-maters','POST',payload(draft)),onSuccess:async()=>{toast.success('Punto guardado.');await qc.invalidateQueries({queryKey:['admin-world-maters']});await qc.invalidateQueries({queryKey:['world-maters']});setSelected(null);setDraft(blank);},onError:(e:any)=>toast.error(e.message)});
  const remove=useMutation({mutationFn:(id:number)=>apiSend(`/api/admin/world-maters/${id}`,'DELETE'),onSuccess:async()=>{toast.success('Punto eliminado.');await qc.invalidateQueries({queryKey:['admin-world-maters']});await qc.invalidateQueries({queryKey:['world-maters']});setSelected(null);setDraft(blank);}});
  const importer=useMutation({mutationFn:()=>apiSend<{found:number;imported:number;updated:number;ignored:number;errors:number}>('/api/admin/world-maters/import','POST'),onSuccess:async(r)=>{toast.success(`Mapa leído: ${r.found} puntos · ${r.imported} nuevos · ${r.ignored} ya existentes.`);await qc.invalidateQueries({queryKey:['admin-world-maters']});await qc.invalidateQueries({queryKey:['world-maters']});},onError:(e:any)=>toast.error(e.message||'No se pudo importar.')});
  const fileImporter=useMutation({
    mutationFn:(kml:string)=>apiSend<{found:number;imported:number;updated:number;ignored:number;errors:number;mode:string}>('/api/admin/world-maters/import-kml','POST',{kml}),
    onSuccess:async(r)=>{
      toast.success(`${r.found} lugares encontrados · ${r.imported} nuevos · ${r.ignored} existentes sin cambios.`);
      await qc.invalidateQueries({queryKey:['admin-world-maters']});
      await qc.invalidateQueries({queryKey:['world-maters']});
    },
    onError:(e:any)=>toast.error(e.message||'No se pudo importar el archivo KML.'),
  });
  async function classifyImported(){
    const ids=(q.data||[]).filter(x=>x.source==='google_my_maps').map(x=>x.id);
    if(!ids.length)return toast('No hay puntos de My Maps o KML para clasificar.');
    if(!confirm(`¿Clasificar ${ids.length} puntos importados? Se actualizarán únicamente país y provincia cuando se puedan verificar por coordenadas, incluso si ya tenían valores. No se cambiarán los puntos creados manualmente. Guardá primero cualquier edición abierta; se cerrará el editor.`))return;
    setSelected(null);setDraft(blank);
    setClassifying(true);
    let done=0,updated=0,pending=0,skipped=0;
    setClassification({done,total:ids.length,updated,pending,skipped});
    try{
      for(let i=0;i<ids.length;i+=8){
        const batch=ids.slice(i,i+8);
        const r=await apiSend<{updated:number;pending:number;unchanged:number;skipped:number}>('/api/admin/world-maters/classify','POST',{ids:batch});
        done+=batch.length;updated+=r.updated;pending+=r.pending;skipped+=r.skipped;
        setClassification({done,total:ids.length,updated,pending,skipped});
      }
      toast.success(`Clasificación finalizada: ${updated} actualizados · ${pending} pendientes de revisión.`);
    }catch(e:any){toast.error(e.message||'No se pudo completar la clasificación. Podés repetirla sin duplicar puntos.');}
    finally{setClassifying(false);await qc.invalidateQueries({queryKey:['admin-world-maters']});await qc.invalidateQueries({queryKey:['world-maters']});}
  }
  async function onKmlFile(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];
    e.target.value='';
    if(!file)return;
    if(!file.name.toLowerCase().endsWith('.kml'))return toast.error('Elegí un archivo con extensión .kml.');
    if(file.size>8*1024*1024)return toast.error('El KML supera el límite de 8 MB.');
    try{
      const kml=await file.text();
      if(!/<(?:[\w-]+:)?kml\b/i.test(kml))return toast.error('El archivo no contiene un documento KML válido.');
      fileImporter.mutate(kml);
    }catch{toast.error('No se pudo leer el archivo KML.');}
  }
  const choose=(x:MateroLocation)=>{if(classifying)return;setSelected(x);setDraft({...x});};
  const create=()=>{setSelected(null);setDraft({...blank,sortOrder:(q.data?.length||0)*10});};
  function submit(e:FormEvent){e.preventDefault();save.mutate();}
  async function geocode(){const t=geoTerm.trim();if(t.length<3)return toast.error('Escribí una ciudad o localidad.');setGeoLoading(true);try{const r=await apiGet<Array<{name:string;latitude:number;longitude:number}>>(`/api/admin/world-maters/geocode?q=${encodeURIComponent(t)}`);setGeoResults(r);if(!r.length)toast('No encontramos resultados.');}catch(e:any){toast.error(e.message||'No se pudo buscar.');}finally{setGeoLoading(false);}}

  return <div className="admin-page"><div className="admin-page-header"><div><div className="admin-eyebrow">Mapa de comunidad</div><h1 className="admin-title">Materos por el mundo</h1><p className="admin-description">Administrá los puntos del mapa como parte del mismo sistema. La tienda nunca depende del iframe de Google.</p></div><div className="flex flex-wrap gap-2"><input ref={fileInput} type="file" accept=".kml,application/vnd.google-earth.kml+xml,text/xml" className="hidden" aria-label="Seleccionar KML para importar" onChange={onKmlFile}/><button onClick={()=>fileInput.current?.click()} disabled={fileImporter.isPending||importer.isPending||classifying} className="admin-secondary-button"><Upload size={15}/>{fileImporter.isPending?'Importando archivo…':'Importar KML'}</button><button onClick={()=>importer.mutate()} disabled={importer.isPending||fileImporter.isPending||classifying} className="admin-secondary-button"><DatabaseBackup size={15}/>{importer.isPending?'Importando…':'Importar My Maps'}</button><button type="button" onClick={classifyImported} disabled={classifying||importer.isPending||fileImporter.isPending||q.isLoading} className="admin-secondary-button"><MapPin size={15}/>{classifying?'Clasificando…':'Clasificar países y provincias'}</button><button onClick={create} disabled={classifying} className="admin-primary-button"><Plus size={15}/> Nuevo punto</button></div></div>

    {classification&&<div role="status" className="admin-card mt-4 text-sm"><strong>Clasificación geográfica: {classification.done} de {classification.total}</strong><progress className="mt-2 block w-full" value={classification.done} max={classification.total}/><p className="mt-2 text-xs">{classification.updated} actualizados · {classification.pending} pendientes de verificación (pueden incluir actualizaciones parciales) · {classification.skipped} omitidos por permisos o cambios.</p><p className="mt-1 text-xs">Se consultan límites públicos por país; las coordenadas se procesan en el servidor. Los límites son aproximados y los puntos dudosos se conservan para revisión manual.</p></div>}
    <div className="mt-6 grid gap-5 xl:grid-cols-[360px_1fr]"><section className="admin-card !p-0 overflow-hidden"><div className="border-b border-black/6 p-3"><div className="flex items-center gap-2 rounded-[14px] border border-black/7 bg-[#f8f7f2] px-3"><Search size={14} className="text-black/30"/><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Buscar lugar" className="h-10 flex-1 bg-transparent text-[10px] font-bold outline-none"/></div></div><div className="max-h-[68vh] overflow-auto p-2">{list.map(x=><button key={x.id} onClick={()=>choose(x)} className={`mb-1 flex w-full items-center gap-3 rounded-[15px] p-3 text-left transition ${selected?.id===x.id?'bg-[#164b36] text-white':'hover:bg-black/[.035]'}`}><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${selected?.id===x.id?'bg-white/12':'bg-[#164b36]/8 text-[#164b36]'}`}><MapPin size={15}/></span><div className="min-w-0"><div className="truncate text-[10px] font-black">{x.name}</div><div className={`mt-1 truncate text-[8px] ${selected?.id===x.id?'text-white/40':'text-black/30'}`}>{[x.city,x.province,x.country].filter(Boolean).join(' · ')||x.source||'admin'}</div></div></button>)}{!list.length&&<div className="p-8 text-center text-[10px] font-bold text-black/28">Todavía no hay puntos.</div>}</div></section>

      <div className="grid gap-5 2xl:grid-cols-[1fr_430px]"><section className="admin-card !p-0 overflow-hidden"><WorldMapCanvas locations={q.data||[]} selectedId={selected?.id} editablePoint={{lat:Number(draft.latitude),lng:Number(draft.longitude)}} onSelect={choose} onPick={(lat,lng)=>setDraft(d=>({...d,latitude:Number(lat.toFixed(7)),longitude:Number(lng.toFixed(7))}))} className="h-[560px] min-h-[56vh]"/><div className="border-t border-black/6 px-4 py-3 font-mono-ui text-[7px] uppercase tracking-[.14em] text-black/30">Click en mapa o arrastrá el pin para definir coordenadas.</div></section>

        <form onSubmit={submit} className="admin-card"><div className="flex items-center justify-between"><div><div className="admin-eyebrow">{draft.id?'Editar':'Nuevo'}</div><div className="mt-1 text-xl font-black tracking-[-.035em]">Punto de la ronda</div></div>{draft.id>0&&<button type="button" onClick={()=>confirm('¿Eliminar este punto de Materos por el mundo?')&&remove.mutate(draft.id)} className="admin-icon-button text-red-700"><Trash2 size={14}/></button>}</div><div className="mt-5 grid gap-3"><div className="rounded-[16px] border border-[#164b36]/12 bg-[#164b36]/5 p-3"><div className="font-mono-ui text-[7px] uppercase tracking-[.15em] text-[#164b36]">Buscar ubicación</div><div className="mt-2 flex gap-2"><input className="admin-input !min-h-10" value={geoTerm} onChange={e=>setGeoTerm(e.target.value)} placeholder="Ej. Tandil, Buenos Aires"/><button type="button" onClick={geocode} disabled={geoLoading} className="admin-icon-button shrink-0">{geoLoading?'…':'Buscar'}</button></div>{geoResults.length>0&&<div className="mt-2 grid gap-1">{geoResults.map((r,i)=><button type="button" key={`${r.latitude}-${r.longitude}-${i}`} onClick={()=>{setDraft(d=>({...d,latitude:r.latitude,longitude:r.longitude}));setGeoResults([]);}} className="rounded-[11px] bg-white/75 px-3 py-2 text-left text-[8px] font-bold text-black/48 hover:bg-white">{r.name}</button>)}</div>}</div><Field label="Nombre"><input className="admin-input" value={draft.name} onChange={e=>setDraft(d=>({...d,name:e.target.value}))} required/></Field><div className="grid grid-cols-2 gap-3"><Field label="Ciudad"><input className="admin-input" value={draft.city||''} onChange={e=>setDraft(d=>({...d,city:e.target.value}))}/></Field><Field label="Provincia / Estado"><input className="admin-input" value={draft.province||''} onChange={e=>setDraft(d=>({...d,province:e.target.value}))}/></Field></div><Field label="País"><input className="admin-input" value={draft.country||''} onChange={e=>setDraft(d=>({...d,country:e.target.value}))}/></Field><div className="grid grid-cols-2 gap-3"><Field label="Latitud"><input type="number" step="0.0000001" className="admin-input" value={draft.latitude} onChange={e=>setDraft(d=>({...d,latitude:Number(e.target.value)}))}/></Field><Field label="Longitud"><input type="number" step="0.0000001" className="admin-input" value={draft.longitude} onChange={e=>setDraft(d=>({...d,longitude:Number(e.target.value)}))}/></Field></div><Field label="Descripción"><textarea className="admin-input min-h-24 resize-y" value={draft.description||''} onChange={e=>setDraft(d=>({...d,description:e.target.value}))}/></Field><Field label="Imagen"><AdminImageActions compact onUploaded={media=>setDraft(d=>({...d,imageUrl:media.url}))} onOpenLibrary={()=>setPicker(true)}/><details className="mt-2"><summary className="cursor-pointer text-[8px] font-black uppercase tracking-[.12em] text-black/35">URL avanzada</summary><input className="admin-input mt-2" value={draft.imageUrl||''} onChange={e=>setDraft(d=>({...d,imageUrl:e.target.value}))} placeholder="/uploads/..."/></details></Field><div className="grid grid-cols-2 gap-3"><Field label="Marca"><select className="admin-input" value={draft.brandId||''} onChange={e=>setDraft(d=>({...d,brandId:(e.target.value||null) as any}))}><option value="">Ambas</option><option value="amargos">Bien Amargos</option><option value="enyerbados">Bien Yerbados</option></select></Field><Field label="Orden"><input type="number" className="admin-input" value={draft.sortOrder||0} onChange={e=>setDraft(d=>({...d,sortOrder:Number(e.target.value)}))}/></Field></div><div className="grid grid-cols-2 gap-2"><Toggle label="Destacado" checked={Boolean(draft.featured)} onChange={v=>setDraft(d=>({...d,featured:v}))}/><Toggle label="Visible" checked={draft.active!==false} onChange={v=>setDraft(d=>({...d,active:v}))}/></div></div><button disabled={save.isPending||classifying||!draft.name} className="admin-primary-button mt-5 w-full justify-center"><Save size={15}/>{save.isPending?'Guardando…':'Guardar punto'}</button></form>
      </div>
    </div>
    <AdminMediaPicker open={picker} onClose={()=>setPicker(false)} onSelect={url=>setDraft(d=>({...d,imageUrl:url}))}/>
    <div className="mt-4 rounded-[18px] border border-black/7 bg-white/55 p-4 text-[10px] leading-5 text-black/42"><strong className="text-black/65">Importación:</strong> «Importar My Maps» descarga los puntos nuevos del mapa vinculado <code>1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY</code>. «Importar KML» acepta archivos con puntos y coordenadas. Si el archivo contiene sólo un enlace de red, intentamos obtener los puntos desde Google. Si Google impide la descarga, exportá «Todo el mapa» como KML sin seleccionar «Mantener datos actualizados con un enlace de red». Los puntos existentes no se borran ni se reemplazan. Después de importar, usá «Clasificar países y provincias» para completar o corregir la geografía.</div>
  </div>;
}
function payload(x:MateroLocation){return{name:x.name,city:x.city||null,province:x.province||null,country:x.country||null,latitude:Number(x.latitude),longitude:Number(x.longitude),description:x.description||null,imageUrl:x.imageUrl||null,brandId:x.brandId||null,featured:Boolean(x.featured),active:x.active!==false,sortOrder:Number(x.sortOrder||0)}}
function Field({label,children}:{label:string;children:any}){return <label className="admin-field-label"><span>{label}</span>{children}</label>}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){return <button type="button" onClick={()=>onChange(!checked)} className={`flex min-h-11 items-center justify-between rounded-[14px] border px-3 text-[9px] font-black ${checked?'border-[#164b36]/20 bg-[#164b36]/7 text-[#164b36]':'border-black/7 bg-white text-black/35'}`}><span>{label}</span><span className={`h-2.5 w-2.5 rounded-full ${checked?'bg-[#164b36]':'bg-black/15'}`}/></button>}

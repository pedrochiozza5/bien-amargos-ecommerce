import { useState } from 'react';
import { ArrowDown, ArrowUp, Crop, ImagePlus, Star, Trash2 } from 'lucide-react';
import { AdminImageActions } from './AdminImageUpload';
import { ProductPhotoCrop, cleanPlacement, type PhotoPlacement } from './ProductPhotoCrop';

type Props = {
  mode?:'product'|'variant';
  imageUrl:string;
  imagesText:string;
  disabled:boolean;
  onChange:(patch:{imageUrl?:string;imagesText?:string})=>void;
  onOpenLibrary:()=>void;
  settings?:Record<string,PhotoPlacement>;
  onSettingsChange?:(url:string,placement:PhotoPlacement)=>void;
  onMakeCover?:(url:string)=>void;
};
const unique=(text:string)=>[...new Set(text.split('\n').map(x=>x.trim()).filter(Boolean))];
export function AdminVariantGallery({mode='variant',imageUrl,imagesText,disabled,onChange,onOpenLibrary,settings={},onSettingsChange,onMakeCover}:Props){
  const photos=unique(imagesText).filter(url=>url!==imageUrl);
  const [editing,setEditing]=useState<string|null>(null);
  const [failed,setFailed]=useState<Set<string>>(new Set());
  function setPhotos(urls:string[]){onChange({imagesText:[...new Set(urls)].filter(Boolean).join('\n')});}
  function move(i:number,offset:number){const target=i+offset;if(target<0||target>=photos.length)return;const next=[...photos];[next[i],next[target]]=[next[target],next[i]];setPhotos(next);}
  function makeCover(url:string){
    if(onMakeCover){onMakeCover(url);return;}
    setPhotos([imageUrl,...photos.filter(x=>x!==url)].filter(Boolean));onChange({imageUrl:url,imagesText:[imageUrl,...photos.filter(x=>x!==url)].filter(Boolean).join('\n')});
  }
  return <section aria-label={mode==='product'?'Fotos adicionales del producto':'Fotos adicionales de la variante'} className="mt-5 rounded-[18px] border border-black/10 bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-black text-[#172119]">Galería {mode==='product'?'del producto':'de esta opción'}</h3><p className="mt-1 text-xs text-[#546359]">Ordenalas, ajustá cada encuadre o elegí otra portada.</p></div><span className="rounded-full bg-[#e6efe7] px-3 py-1 text-xs font-black text-[#174a36]">{photos.length} fotos</span></div>
    <div className="mt-4"><AdminImageActions compact multiple disabled={disabled} recommendedMin={1200} uploadLabel="Agregar fotografías" onOpenLibrary={onOpenLibrary} onUploadedMany={media=>{
      const urls=media.map(i=>i.url).filter(Boolean);if(!imageUrl && mode==='product' && urls.length)onChange({imageUrl:urls[0],imagesText:[...new Set([...photos,...urls.slice(1)])].join('\n')});
      else setPhotos([...photos,...urls.filter(x=>x!==imageUrl)]);
    }}/></div>
    {photos.length?<div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3">
      {photos.map((url,i)=><article key={url} className="min-w-0 overflow-hidden rounded-[14px] border border-[#d7dacf] bg-[#f6f4ed]">
        <div className="relative aspect-square overflow-hidden bg-white"><img src={url} alt={`Foto ${i+1}`} loading="lazy" className="h-full w-full object-contain" onError={()=>setFailed(prev=>new Set(prev).add(url))}/>{failed.has(url)&&<span className="absolute inset-0 grid place-items-center bg-red-50 p-2 text-center text-xs text-red-800">No se pudo cargar</span>}</div>
        <div className="p-2"><div className="mb-2 flex items-center justify-between text-xs"><span className="font-bold">Foto {i+2}</span><button type="button" disabled={disabled} onClick={()=>makeCover(url)} className="flex min-h-9 items-center gap-1 rounded-lg bg-[#e6efe7] px-2 font-bold text-[#174a36]" title="Usar como portada"><Star size={13}/> Portada</button></div>
          <label className="mt-2 block text-[11px] font-bold text-[#516254]">Texto alternativo<input className="admin-input mt-1 !min-h-9 !text-xs" disabled={disabled} maxLength={190} value={settings[url]?.altText||''} placeholder="Descripción de la foto" onChange={e=>onSettingsChange?.(url,{...cleanPlacement(settings[url]),altText:e.target.value})}/></label>
          <button type="button" disabled={disabled} onClick={()=>setEditing(editing===url?null:url)} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-black/10 bg-white text-xs font-bold"><Crop size={14}/> {editing===url?'Cerrar ajuste':'Ajustar foto'}</button>
          <div className="mt-2 flex justify-around gap-1"><button type="button" disabled={disabled||i===0} aria-label="Mover foto antes" onClick={()=>move(i,-1)} className="admin-image-action"><ArrowUp size={16}/></button><button type="button" disabled={disabled||i===photos.length-1} aria-label="Mover foto después" onClick={()=>move(i,1)} className="admin-image-action"><ArrowDown size={16}/></button><button type="button" disabled={disabled} aria-label="Quitar foto de la galería" onClick={()=>{setPhotos(photos.filter(x=>x!==url));if(editing===url)setEditing(null);}} className="admin-image-action text-red-700"><Trash2 size={16}/></button></div>
        </div>

      </article>)}
    </div>:<div className="mt-4 grid min-h-24 place-items-center gap-1 rounded-xl border border-dashed border-[#bfccbd] bg-[#f7f9f4] p-4 text-center text-xs text-[#526456]"><ImagePlus size={22}/><span>Subí fotos adicionales o elegilas de la biblioteca.</span></div>}
    {editing&&photos.includes(editing)&&<div className="mt-4 min-w-0 rounded-xl border border-black/10 p-2 sm:p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Ajustar fotografía {photos.indexOf(editing)+2}</strong><button type="button" className="admin-secondary-button" onClick={()=>setEditing(null)}>Cerrar ajuste</button></div><ProductPhotoCrop key={editing} src={editing} name={`Fotografía ${photos.indexOf(editing)+2}`} value={cleanPlacement(settings[editing])} disabled={disabled} onChange={patch=>onSettingsChange?.(editing,{...cleanPlacement(settings[editing]),...patch})}/></div>}
    <details className="mt-4 rounded-lg border border-black/10 p-3"><summary className="cursor-pointer text-xs font-bold text-[#45604b]">Avanzado · URLs de fotografías</summary><textarea disabled={disabled} className="admin-input mt-3 min-h-24" value={imagesText} onChange={e=>onChange({imagesText:e.target.value})}/></details>
  </section>;
}

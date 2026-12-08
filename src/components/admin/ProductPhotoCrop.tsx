import { useRef, useState, useEffect, type PointerEvent } from 'react';
import { Copy, Move, RotateCcw } from 'lucide-react';
import { ProductImage } from '@/components/storefront/ProductImage';
import {
  changeContextPlacement, normalizeImageContexts, normalizeImagePlacement, dragImagePosition,
  resetContextPlacement, resolveImagePlacement, EDITABLE_IMAGE_CONTEXTS,
  type ImagePlacement, type ImagePlacementSource, type ImageContext, type ImageContextSettings,
} from '@/lib/imagePresentation';

export type PhotoPlacement = ImagePlacement & { altText?:string | null; imageContexts:ImageContextSettings };
export const defaultPhotoPlacement = ():PhotoPlacement => ({ imageZoom:1, imagePositionX:50,imagePositionY:50,imageFit:'auto',imageContexts:{} });
export const cleanPlacement = (p:(ImagePlacementSource & {altText?:string|null})|null|undefined):PhotoPlacement => ({
  ...normalizeImagePlacement(p), altText:p?.altText??null,imageContexts:normalizeImageContexts(p?.imageContexts),
});
const contextLabels:Record<ImageContext,string>={catalogDesktop:'PC anterior · 4:3',catalogDesktopSquare:'Tarjeta PC · 1:1',catalog:'Tarjeta celular · 1:1',detailDesktop:'Ficha PC',detailMobile:'Ficha celular'};

/** The editor's frame and ProductGallery use exactly the same aspect ratios
 * and ProductImage transform. Each context has independent non-destructive settings. */
export function ProductPhotoCrop({src,name='Producto',value,onChange,disabled=false,compact=false}: {
  src:string;name?:string;value:PhotoPlacement;onChange:(patch:Partial<PhotoPlacement>)=>void;disabled?:boolean;compact?:boolean;
}) {
  const [context,setContext]=useState<ImageContext>('catalogDesktopSquare');
  const start=useRef<{x:number;y:number;px:number;py:number;w:number;h:number;drawnW:number;drawnH:number;zoom:number}|null>(null);
  const [previous,setPrevious]=useState<ImageContextSettings|null>(null);
  useEffect(()=>{setPrevious(null);start.current=null;},[src]);
  const placement=resolveImagePlacement(value,context);
  const defined=Boolean(normalizeImageContexts(value.imageContexts)[context]);

  function applyContexts(next:ImageContextSettings,remember=true){
    if(disabled)return;
    if(remember)setPrevious(normalizeImageContexts(value.imageContexts));
    onChange({imageContexts:next});
  }
  function update(patch:Partial<ImagePlacement>,remember=true){
    if(disabled)return;
    const next={...placement,...patch};
    applyContexts(changeContextPlacement(value.imageContexts,context,next),remember);
  }
  function move(event:PointerEvent<HTMLDivElement>){
    if(!start.current||disabled)return;
    const drag=start.current;
    update({
      imagePositionX:dragImagePosition(drag.px,event.clientX-drag.x,drag.w,drag.drawnW,drag.zoom),
      imagePositionY:dragImagePosition(drag.py,event.clientY-drag.y,drag.h,drag.drawnH,drag.zoom),
    },false);
  }
  return <div className="space-y-4 rounded-[18px] border border-[#d7ded1] bg-[#f4f3ec] p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="text-sm font-black text-[#163b2b]">Acomodá la fotografía</div>
      <span className="text-[11px] font-semibold text-[#536958]">Cada formato se guarda por separado</span>
    </div>
    <div role="tablist" aria-label="Formato de destino" className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 sm:grid-cols-4">
      {EDITABLE_IMAGE_CONTEXTS.map(key=><button key={key} type="button" role="tab" aria-selected={context===key} onClick={()=>setContext(key)} className={`min-h-11 rounded-lg px-1 text-[11px] font-black sm:px-3 ${context===key?'bg-[#164d35] text-white':'text-[#385543] hover:bg-[#eaf0e8]'}`}>{contextLabels[key]}</button>)}
    </div>
    <div className={`grid min-w-0 gap-4 ${compact?'':'lg:grid-cols-[minmax(0,1fr)_minmax(220px,.7fr)]'}`}>
      <div className="min-w-0">
        <div className="mb-2 flex justify-between gap-2 text-[11px] font-bold text-[#335440]">
          <span>Estás editando: {contextLabels[context]} · {defined?'Personalizado':context==='catalogDesktopSquare'?'Encuadre compatible automático':'Encuadre automático'}</span><span className="flex items-center gap-1"><Move size={13}/> Arrastrá para ubicar</span>
        </div>
        <div
          role="img" aria-label={`Encuadre ${contextLabels[context]} de ${name}`}
          className={`relative mx-auto w-full max-w-[530px] touch-none overflow-hidden rounded-xl border border-black/10 bg-[#fffdfa] ${context==='detailDesktop'?'aspect-[4/3]':'aspect-square'}`}
          style={{touchAction:disabled?'auto':'none',cursor:disabled?'auto':'grab'}}
          onPointerDown={e=>{
            if(disabled||(e.pointerType==='mouse'&&e.button!==0))return;
            const img=e.currentTarget.querySelector('img');
            const w=e.currentTarget.clientWidth,h=e.currentTarget.clientHeight;
            if(!img?.naturalWidth||!img.naturalHeight||!w||!h)return;
            const scale=placement.imageFit==='cover'?Math.max(w/img.naturalWidth,h/img.naturalHeight):Math.min(w/img.naturalWidth,h/img.naturalHeight);
            setPrevious(normalizeImageContexts(value.imageContexts));
            start.current={x:e.clientX,y:e.clientY,px:placement.imagePositionX,py:placement.imagePositionY,w,h,drawnW:img.naturalWidth*scale,drawnH:img.naturalHeight*scale,zoom:placement.imageZoom};
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={e=>{start.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
          onPointerCancel={()=>{start.current=null;}}
        ><ProductImage src={src} alt={name} zoom={placement.imageZoom} positionX={placement.imagePositionX} positionY={placement.imagePositionY} fit={placement.imageFit} loading="lazy" /></div>
        <p className="mt-2 text-xs leading-relaxed text-[#506655]">Este es el encuadre utilizado para <strong>{contextLabels[context].toLowerCase()}</strong>. Cambiá de pestaña para comprobar los demás formatos.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <label className="admin-field-label">Cómo mostrar la foto
          <select className="admin-input mt-2" value={placement.imageFit} disabled={disabled} onChange={e=>update({imageFit:e.target.value as ImagePlacement['imageFit']})}>
            <option value="cover">Rellenar marco · sin franjas a 100% o más</option>
            <option value="contain">Mostrar completa · puede dejar márgenes</option>
            <option value="auto">Automático · mostrar completa</option>
          </select>
        </label>
        {([
          ['imageZoom','Zoom',.8,1.8,.02,(v:number)=>`${Math.round(v*100)}%`],
          ['imagePositionX','Horizontal',0,100,1,(v:number)=>`${v}%`],
          ['imagePositionY','Vertical',0,100,1,(v:number)=>`${v}%`],
        ] as const).map(([key,label,min,max,step,formatter])=><label key={key} className="admin-field-label block">
          <span className="flex justify-between"><span>{label}</span><span>{formatter(placement[key])}</span></span>
          <input aria-label={`${label} · ${contextLabels[context]}`} className="mt-2 w-full accent-[#174e37]" type="range" min={min} max={max} step={step} value={placement[key]} disabled={disabled} onChange={e=>update({[key]:Number(e.target.value)})}/>
        </label>)}
        <p className="text-xs leading-relaxed text-[#506655]">Las dos tarjetas son cuadradas. En PC se aprovecha el encuadre del celular cuando existe; los recortes rectangulares anteriores se conservan sin aplicarlos. Ajustá cada destino sin cambiar la foto original.</p>
        <div className="flex flex-col gap-2">
          <button type="button" disabled={disabled} className="admin-secondary-button w-full justify-center" onClick={()=>update({imageFit:'cover',imageZoom:1,imagePositionX:50,imagePositionY:50})}>Rellenar y centrar</button>
          <button type="button" disabled={disabled} className="admin-secondary-button w-full justify-center" onClick={()=>applyContexts(resetContextPlacement(value.imageContexts,context))}><RotateCcw size={14}/> Restablecer este formato</button>
          <button type="button" disabled={disabled} className="admin-secondary-button w-full justify-center" onClick={()=>{
            const mobile=resolveImagePlacement(value,'catalog');
            applyContexts(changeContextPlacement(value.imageContexts,'catalogDesktopSquare',mobile));setContext('catalogDesktopSquare');
          }}><Copy size={14}/> Copiar encuadre del celular a PC</button>
          <button type="button" disabled={disabled||context==='detailDesktop'||context==='detailMobile'} className="admin-secondary-button w-full justify-center" onClick={()=>{
            if(!confirm('¿Aplicar este encuadre cuadrado a las dos tarjetas? Las fichas no cambian.'))return;
            applyContexts(changeContextPlacement(changeContextPlacement(value.imageContexts,'catalog',placement),'catalogDesktopSquare',placement));
          }}><Copy size={14}/> Copiar encuadre a ambas tarjetas</button>
          <button type="button" disabled={disabled||previous===null} className="admin-secondary-button w-full justify-center" onClick={()=>{
            if(previous!==null){onChange({imageContexts:previous});setPrevious(null);}
          }}><RotateCcw size={14}/> Deshacer último ajuste</button>
        </div>
      </div>
    </div>
  </div>;
}

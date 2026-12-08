/** Bien Amargos V2.2 · one normalized image-presentation contract in admin and storefront.
 * Stored settings belong to a PRODUCT↔MEDIA association; original files are untouched.
 * A context never silently inherits a crop intended for another aspect ratio.
 */
// Keep the legacy 4:3 key for a lossless rollback. Never interpret it as a square crop.
export const IMAGE_CONTEXTS = ['catalogDesktopSquare', 'catalogDesktop', 'catalog', 'detailDesktop', 'detailMobile'] as const;
export const EDITABLE_IMAGE_CONTEXTS = ['catalogDesktopSquare', 'catalog', 'detailDesktop', 'detailMobile'] as const;
export type ImageContext = (typeof IMAGE_CONTEXTS)[number];
export type ImageFit = 'auto' | 'contain' | 'cover';
export type ImagePlacement = { imageZoom: number; imagePositionX: number; imagePositionY: number; imageFit: ImageFit };
export type ImageContextSettings = Partial<Record<ImageContext, ImagePlacement>>;
export type ImagePlacementSource = { imageZoom?:number|null;imagePositionX?:number|null;imagePositionY?:number|null;imageFit?:ImageFit|null;imageContexts?: ImageContextSettings | string | null };

const clamp = (value: number, min:number, max:number) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
export const SAFE_IMAGE_PLACEMENT: ImagePlacement = { imageZoom:1, imagePositionX:50, imagePositionY:50, imageFit:'contain' };

export function normalizeImagePlacement(value: ImagePlacementSource | null | undefined):ImagePlacement {
  return {
    imageZoom: clamp(Number(value?.imageZoom ?? 1), .8, 1.8),
    imagePositionX: Math.round(clamp(Number(value?.imagePositionX ?? 50),0,100)),
    imagePositionY: Math.round(clamp(Number(value?.imagePositionY ?? 50),0,100)),
    imageFit: value?.imageFit === 'cover' ? 'cover' : value?.imageFit === 'contain' ? 'contain' : 'auto',
  };
}

export function normalizeImageContexts(source: unknown):ImageContextSettings {
  let value = source;
  if (typeof value === 'string') { try { value = JSON.parse(value); } catch { return {}; } }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const contexts:ImageContextSettings = {};
  for (const context of IMAGE_CONTEXTS) {
    const placement=(value as Record<string,unknown>)[context];
    if (placement && typeof placement==='object' && !Array.isArray(placement)) {
      contexts[context]=normalizeImagePlacement(placement as Partial<ImagePlacement>);
    }
  }
  return contexts;
}

/** Centered fallback for square desktop media without a compatible personal crop. */
export const CATALOG_DESKTOP_DEFAULT: ImagePlacement = { imageZoom:1, imagePositionX:50, imagePositionY:50, imageFit:'cover' };
export const CATALOG_DESKTOP_QUERY = '(min-width: 768px)';
export function catalogImageContext(desktop:boolean, previewFormat?:'desktop'|'mobile'):ImageContext {
  return (previewFormat ? previewFormat==='desktop' : desktop) ? 'catalogDesktopSquare' : 'catalog';
}
export function resolveImagePlacement(source:ImagePlacementSource | null | undefined, context:ImageContext):ImagePlacement {
  const contexts=normalizeImageContexts(source?.imageContexts);
  const explicit=contexts[context];
  if (context==='catalogDesktopSquare') {
    if(explicit) return {...explicit};
    // A saved mobile square crop takes precedence over any old desktop rectangle.
    if(contexts.catalog) return {...contexts.catalog};
    const legacy=normalizeImagePlacement(source);
    // Preserve intentional legacy settings; a neutral automatic crop can fill the square.
    if(legacy.imageFit!=='auto'||![1,1.08].includes(legacy.imageZoom)||legacy.imagePositionX!==50||legacy.imagePositionY!==50) return legacy;
    return {...CATALOG_DESKTOP_DEFAULT};
  }
  if (context==='catalogDesktop') {
    if (!explicit) return {...CATALOG_DESKTOP_DEFAULT};
    const fit=explicit.imageFit==='auto'?'cover':explicit.imageFit;
    return {...explicit,imageFit:fit,imageZoom:fit==='cover'?Math.max(1,explicit.imageZoom):explicit.imageZoom};
  }
  if (explicit) return explicit;
  if (context!=='catalog') return {...SAFE_IMAGE_PLACEMENT};
  return normalizeImagePlacement(source);
}

export function changeContextPlacement(contexts:ImageContextSettings | string | null | undefined, context:ImageContext, next:ImagePlacement):ImageContextSettings {
  return {...normalizeImageContexts(contexts),[context]:normalizeImagePlacement(next)};
}

export function resetContextPlacement(contexts:ImageContextSettings | string | null | undefined, context:ImageContext):ImageContextSettings {
  const result=normalizeImageContexts(contexts);
  delete result[context];
  return result;
}

/** Translate pointer movement into object-position percentage for the actual
 * image overflow (including the transform scale). No motion on a fitted axis. */
export function dragImagePosition(start:number, delta:number, frame:number, drawn:number, zoom:number):number {
  const travel=frame-drawn*zoom;
  return Math.abs(travel)<1?start:Math.round(clamp(start+delta/travel*100,0,100));
}

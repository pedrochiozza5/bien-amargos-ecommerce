import type { Product, ProductVariant, ProductImage } from './types';

export type MediaSource = Pick<Product,'imageUrl'|'images'|'imageZoom'|'imagePositionX'|'imagePositionY'|'imageFit'|'imageContexts'>;

/** Each variant owns its gallery. Never mix the photographs of two colors. */
export function productMediaItems(product:MediaSource,variant?:(Pick<ProductVariant,'imageUrl'|'images'|'imageZoom'|'imagePositionX'|'imagePositionY'|'imageFit'|'imageContexts'>)|null):ProductImage[]{
  const source=variant && (variant.imageUrl || (variant.images||[]).length) ? variant : product;
  const cover:ProductImage[] = source.imageUrl ? [{
    imageUrl:source.imageUrl,
    imageZoom:source.imageZoom??1,
    imagePositionX:source.imagePositionX??50,
    imagePositionY:source.imagePositionY??50,
    imageFit:source.imageFit||'auto',
    imageContexts:source.imageContexts??null,
  }] : [];
  const unique=new Set<string>();
  return [...cover,...(source.images||[])].filter(photo=>{
    const url=String(photo.imageUrl||'').trim();
    if(!url||unique.has(url))return false;
    unique.add(url);return true;
  });
}

export function productMediaUrls(product:MediaSource,variant?:(Pick<ProductVariant,'imageUrl'|'images'|'imageZoom'|'imagePositionX'|'imagePositionY'|'imageFit'|'imageContexts'>)|null):string[]{
  return productMediaItems(product,variant).map(photo=>photo.imageUrl);
}

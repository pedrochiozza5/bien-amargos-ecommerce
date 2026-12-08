import { Check, Heart, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Product, ProductVariant, ProductImage as Media } from '@/lib/types';
import { money } from '@/lib/format';
import { legacyProductImage } from '@/lib/productImages';
import { productMediaItems } from '@/lib/productMedia';
import { cardInitialVariant, cardPricing, cardPurchase, cardVariants, variantAvailable } from '@/lib/productCardPresentation';
import { useCart, cartKey } from '@/store/cart';
import { useFavorites } from '@/store/favorites';
import { ProductImage } from './ProductImage';
import { resolveImagePlacement, catalogImageContext, CATALOG_DESKTOP_QUERY, type ImageContext } from '@/lib/imagePresentation';
import { apiGet } from '@/lib/api';
import { trackCommerceEvent } from '@/lib/commerceEvents';
import './product-card.css';

function subscribeCatalogViewport(callback:()=>void){
  const query=window.matchMedia(CATALOG_DESKTOP_QUERY);
  query.addEventListener('change',callback);
  return ()=>query.removeEventListener('change',callback);
}
const desktopSnapshot=()=>typeof window!=='undefined'&&window.matchMedia(CATALOG_DESKTOP_QUERY).matches;
const mobileServerSnapshot=()=>false;

function SecondaryPhoto({photo, blendMode, context}: {photo:Media;blendMode:string;context:ImageContext}) {
  const [ready,setReady]=useState(false);
  const placement=resolveImagePlacement(photo,context);
  return <div aria-hidden="true" className={`premium-card__secondary ${ready?'is-ready':''}`}>
    <ProductImage src={photo.imageUrl} alt="" empty="none" loading="eager" fetchPriority="low" zoom={placement.imageZoom} positionX={placement.imagePositionX} positionY={placement.imagePositionY} fit={placement.imageFit} blendMode={blendMode} onLoaded={()=>setReady(true)} onInvalid={()=>setReady(false)}/>
  </div>;
}

/** Preview uses the same layout and media contract without real cart/favorite/navigation effects. */
export function ProductCard({ product, readOnly=false, previewFormat }: { product: Product; readOnly?:boolean; previewFormat?:'desktop'|'mobile' }) {
  const add = useCart(state => state.add);
  const isFavorite = useFavorites(state => state.productIds.includes(product.id));
  const toggleFavorite = useFavorites(state => state.toggle);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const variants=useMemo(()=>cardVariants(product),[product]);
  const initial=()=>readOnly ? variants.find(v=>v.sku===product.defaultVariantSku)??cardInitialVariant(product,variants) : cardInitialVariant(product,variants);
  const [selection,setPreview]=useState<ProductVariant|null>(initial);
  const preview=selection?variants.find(v=>v.id===selection.id && (readOnly||variantAvailable(v)))??null:null;
  const [hovered,setHovered]=useState(false);
  const [secondaryRequested,setSecondaryRequested]=useState(false);
  const [feedback,setFeedback]=useState<'added'|'limit'|null>(null);
  useEffect(()=>{setPreview(initial());setFeedback(null);},[product,variants,readOnly]);
  useEffect(()=>{setSecondaryRequested(false);setHovered(false);},[product.id,preview?.id]);
  useEffect(()=>{if(!feedback)return;const t=window.setTimeout(()=>setFeedback(null),1600);return()=>window.clearTimeout(t);},[feedback]);
  const purchase=readOnly&&preview&&!variantAvailable(preview)?'sold':cardPurchase(product,preview);
  const {price,compare,discount,isStartingAt}=cardPricing(product,preview);
  const promotionLabel=preview?.promotionLabel||(!variants.length?product.promotionLabel:null);
  const legacyPrimary=legacyProductImage(product);
  const photos=productMediaItems(product,preview);
  const primary=photos[0]?.imageUrl||legacyPrimary;
  const desktop=useSyncExternalStore(subscribeCatalogViewport,desktopSnapshot,mobileServerSnapshot);
  const context=catalogImageContext(desktop,previewFormat);
  const placement=resolveImagePlacement(photos[0]||product,context);
  const blendMode=preview?.imageBlendMode??product.imageBlendMode??'normal';
  const detail=`/producto/${product.slug}`;
  const subtitle=product.categoryName?.trim();
  const showSubtitle=subtitle && subtitle.toLocaleLowerCase('es')!==product.name.trim().toLocaleLowerCase('es');
  function prefetchDetail(){if(readOnly)return;void queryClient.prefetchQuery({queryKey:['product',product.slug],queryFn:()=>apiGet<Product>(`/api/products/${encodeURIComponent(product.slug)}`),staleTime:2*60_000});}
  function quickAdd(){
    if(readOnly||purchase==='sold')return;
    if(purchase==='choose'){prefetchDetail();navigate(detail);return;}
    const variant=preview??(variants.length===1?variants[0]:null);
    const key=cartKey(product.id,variant?.id);
    const before=useCart.getState().items.find(i=>i.key===key)?.qty??0;
    add(product,1,variant);
    const after=useCart.getState().items.find(i=>i.key===key)?.qty??0;
    if(after>before){trackCommerceEvent({eventType:'add_to_cart',brandId:product.brandId,productId:product.id});setFeedback('added');}
    else setFeedback('limit');
  }
  const title=<span>{product.name}</span>;
  const picture=<>
    <ProductImage src={primary} fallbackSrc={legacyPrimary} alt={photos[0]?.altText||product.name} categoryName={product.categoryName} zoom={placement.imageZoom} positionX={placement.imagePositionX} positionY={placement.imagePositionY} blendMode={blendMode} fit={placement.imageFit} className="absolute inset-0"/>
    {secondaryRequested&&photos[1]&&<SecondaryPhoto key={photos[1].imageUrl} photo={photos[1]} blendMode={blendMode} context={context}/>}
  </>;
  const shown=preview ? [preview,...variants.filter(v=>v.id!==preview.id)].slice(0,2) : variants.slice(0,2);
  return <article className={`premium-card ${readOnly?'premium-card--preview':''} ${hovered?'premium-card--hover-photo':''}`} data-brand={product.brandId} data-preview-format={previewFormat} onFocus={prefetchDetail} onPointerEnter={e=>{if(e.pointerType==='mouse')prefetchDetail();}}>
    <div className="premium-card__inner">
      <header className="premium-card__heading">
        <h3 className="premium-card__title" title={product.name}>{readOnly?title:<Link to={detail}>{title}</Link>}</h3>
        <p className="premium-card__subtitle">{showSubtitle?subtitle:'\u00a0'}</p>
      </header>
      <div className="premium-card__media" onPointerEnter={e=>{if(e.pointerType==='mouse'&&photos[1]){setSecondaryRequested(true);setHovered(true);}}} onPointerLeave={()=>setHovered(false)}>
        {readOnly?<div className="premium-card__image-link">{picture}</div>:<Link to={detail} className="premium-card__image-link" aria-label={`Ver ${product.name}`}>{picture}</Link>}
        {discount>0?<span className="premium-card__sale">−{discount}%</span>:promotionLabel?<span className="premium-card__campaign" title={promotionLabel}>{promotionLabel}</span>:null}
        <button type="button" disabled={readOnly} onClick={()=>toggleFavorite(product.id)} aria-pressed={!readOnly&&isFavorite} aria-label={`${isFavorite?'Quitar de':'Agregar a'} favoritos: ${product.name}`} className={`premium-card__favorite ${!readOnly&&isFavorite?'is-active':''}`}><Heart size={17} fill={!readOnly&&isFavorite?'currentColor':'none'}/></button>
        {purchase==='sold'&&<span className="premium-card__sold">Sin stock</span>}
      </div>
      <div className="premium-card__options">
        {shown.map(v=><button type="button" key={v.id} disabled={readOnly||!variantAvailable(v)} data-sold={!variantAvailable(v)} aria-pressed={preview?.id===v.id} title={`${v.value||v.name}${variantAvailable(v)?'':' · Agotado'}`} aria-label={`Seleccionar ${v.value||v.name}${variantAvailable(v)?'':' (agotado)'}`} onClick={()=>{setPreview(v);setFeedback(null);}} className={`premium-card__option ${preview?.id===v.id?'is-selected':''}`}>
          {v.colorHex?<span className="premium-card__swatch" style={{background:v.colorHex}}/>:<span className="premium-card__option-name">{v.value||v.name}</span>}
        </button>)}
        {variants.length>1&&(readOnly?<span className={`premium-card__more ${variants.length===2?'premium-card__more--narrow-only':''}`}><span className="premium-card__more-wide">+{variants.length-shown.length}</span><span className="premium-card__more-narrow">+{variants.length-1}</span></span>:<Link to={detail} className={`premium-card__more ${variants.length===2?'premium-card__more--narrow-only':''}`} aria-label="Ver todas las opciones"><span className="premium-card__more-wide">+{variants.length-shown.length}</span><span className="premium-card__more-narrow">+{variants.length-1}</span></Link>)}
      </div>
      <div className="premium-card__bottom">
        <div className="premium-card__price-block">
          <div className="premium-card__compare">{discount>0?<del>{money(compare)}</del>:isStartingAt?'Desde':'\u00a0'}</div>
          <div className="premium-card__price">{money(price)}</div>
        </div>
        <button type="button" disabled={readOnly||purchase==='sold'} onClick={quickAdd} className="premium-card__buy" aria-label={purchase==='sold'?`${product.name}: sin stock`:purchase==='choose'?`Elegir opción de ${product.name}`:`Agregar ${product.name} al carrito`}>
          {feedback==='added'?<Check size={18}/>:purchase==='sold'?null:<Plus size={18}/>}
          <span className="premium-card__buy-label">{purchase==='sold'?'Sin stock':feedback==='added'?'Agregado':purchase==='choose'?'Elegir':'Agregar'}</span>
        </button>
      </div>
      <span className="sr-only" role="status">{feedback==='added'?'Producto agregado al carrito':feedback==='limit'?'Ya alcanzaste el stock disponible':''}</span>
      {feedback==='limit'&&<p className="premium-card__notice">Alcanzaste el stock disponible.</p>}
    </div>
  </article>;
}

export function ProductCardSkeleton(){return <div className="premium-card premium-card--skeleton" aria-hidden="true"><div className="premium-card__inner"><div className="premium-card__heading"><div className="premium-card__skeleton-line"/><div className="premium-card__skeleton-line short"/></div><div className="premium-card__media"/><div className="premium-card__options"/><div className="premium-card__bottom"><div className="premium-card__price-block"><div className="premium-card__compare"/><div className="premium-card__skeleton-line"/></div><div className="premium-card__buy"/></div></div></div>;}

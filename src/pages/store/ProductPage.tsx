import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Header } from '@/components/storefront/Header';
import { Footer } from '@/components/storefront/Footer';
import { ProductGallery } from '@/components/storefront/ProductGallery';
import { ProductVariantSelector } from '@/components/storefront/ProductVariantSelector';
import { BrandGlyph } from '@/components/storefront/BrandGlyph';
import { StoreBackdrop } from '@/components/storefront/StoreBackdrop';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api';
import { useProductSeo } from '@/lib/useProductSeo';
import { money } from '@/lib/format';
import { legacyProductImage } from '@/lib/productImages';
import { productMediaItems } from '@/lib/productMedia';
import { displayPrice } from '@/lib/catalogPresentation';
import type { Product, ProductImage, ProductVariant } from '@/lib/types';
import { useCart } from '@/store/cart';
import { useFavorites } from '@/store/favorites';
import { trackCommerceEvent } from '@/lib/commerceEvents';

export function ProductPage() {
  const { slug = '' } = useParams();
  const reduceMotion = useReducedMotion();
  const [qty, setQty] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const add = useCart(state => state.add);

  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: ({ signal }) => apiGet<Product>(`/api/products/${encodeURIComponent(slug)}`, signal),
    staleTime: 2 * 60_000,
  });

  const isFavorite = useFavorites(state => state.productIds.includes(product?.id || -1));
  const toggleFavorite = useFavorites(state => state.toggle);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1000);
    return () => window.clearTimeout(timer);
  }, [added]);

  useProductSeo(product, Boolean(error && !isLoading));

  useEffect(() => {
    if (!product) return;
    trackCommerceEvent(
      { eventType: 'product_view', brandId: product.brandId, productId: product.id },
      `product-view:${product.id}`,
    );
  }, [product]);

  const variants = useMemo(
    () => (product?.variants || [])
      .filter(variant => Boolean(variant.active))
      .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)),
    [product],
  );

  useEffect(() => {
    setSelectedId(variants.find(v=>v.sku===product?.defaultVariantSku)?.id ?? (variants.length===1 ? variants[0].id : null));
    setQty(1);
  }, [product?.id, product?.defaultVariantSku, variants.length]);

  const selected: ProductVariant | null = variants.find(variant => variant.id === selectedId) || null;
  const brand = product?.brandId || 'amargos';
  const yerbados = brand === 'enyerbados';
  const stock = Number(selected ? selected.stockQty : variants.length ? 0 : product?.stockQty || 0);
  const trackStock = selected ? Boolean(selected.trackStock) : variants.length ? true : Boolean(product?.trackStock);
  const soldOut = selected
    ? trackStock && stock <= 0
    : product?.hasVariants && variants.length === 0
      ? true
      : variants.length
        ? variants.every(variant => Boolean(variant.trackStock) && Number(variant.stockQty) <= 0)
        : trackStock && stock <= 0;

  const { price, compare, discount, isStartingAt } = product ? displayPrice(product, selected) : { price: 0, compare: 0, discount: 0, isStartingAt: false };
  const hasDiscount = discount > 0;
  const promotionLabel = selected?.promotionLabel || (!variants.length ? product?.promotionLabel : null);

  const mediaItems = useMemo(() => product ? productMediaItems(product, selected) : [], [product, selected]);
  const gallery = useMemo<ProductImage[]>(() => mediaItems.slice(1), [mediaItems]);
  const fallback = mediaItems[0]?.imageUrl || null;
  const recoveryFallback = product ? legacyProductImage(product) : null;
  const imageZoom = Number(mediaItems[0]?.imageZoom ?? selected?.imageZoom ?? product?.imageZoom ?? 1);
  const imagePositionX = Number(mediaItems[0]?.imagePositionX ?? selected?.imagePositionX ?? product?.imagePositionX ?? 50);
  const imagePositionY = Number(mediaItems[0]?.imagePositionY ?? selected?.imagePositionY ?? product?.imagePositionY ?? 50);
  const imageBlendMode = selected?.imageBlendMode ?? product?.imageBlendMode ?? 'normal';
  const maxQty = trackStock ? Math.min(Math.max(stock, 1), 30) : 30;
  const canAdd = !!product && (!product.hasVariants || !!selected) && !soldOut;

  function addCurrent() {
    if (!product) return;
    if (variants.length && !selected) {
      document.getElementById('product-options')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return toast.error('Primero elegí una opción del producto.');
    }
    if (soldOut) return toast.error('Esa opción está agotada.');
    add(product, qty, selected);
    trackCommerceEvent({ eventType: 'add_to_cart', brandId: product.brandId, productId: product.id });
    setAdded(true);
  }

  if (isLoading) return <main className="storefront-page storefront-page--green min-h-screen overflow-hidden pt-[96px]">
    <StoreBackdrop brand="amargos" />
    <div className="storefront-content">
      <Header brand="amargos" solid hideMobileDock />
      <div className="h-[68svh] min-h-[440px] w-full animate-pulse bg-white/20 lg:h-[calc(100svh-96px)]" />
    </div>
  </main>;

  if (error || !product) return <main className="storefront-page storefront-page--green min-h-screen pt-[96px]">
    <StoreBackdrop brand="amargos" />
    <div className="storefront-content">
      <Header brand="amargos" solid hideMobileDock />
      <section className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-5 text-center">
        <div className="rounded-[28px] border border-white/45 bg-[#fbf8f1]/88 p-8 backdrop-blur-md">
          <h1 className="text-4xl font-black tracking-[-.05em]">Producto no encontrado</h1>
          <Button asChild className="mt-5"><Link to="/catalogo">Volver a la tienda</Link></Button>
        </div>
      </section>
    </div>
  </main>;

  return <main className={`storefront-page ${yerbados ? 'storefront-page--yellow' : 'storefront-page--green'} min-h-screen overflow-x-hidden pt-[96px] sm:pt-[108px]`}>
    <StoreBackdrop brand={brand} />
    <div className="storefront-content">
      <Header brand={brand} solid hideMobileDock />

      <section className="product-story-shell relative w-full lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(380px,.95fr)] lg:items-start lg:mx-auto lg:max-w-[1650px] lg:overflow-hidden">
        <ProductGallery
          key={`${product.id}:${selected?.id ?? 'base'}`}
          images={gallery}
          fallback={fallback}
          recoveryFallback={recoveryFallback}
          name={product.name}
          brand={brand}
          categoryName={product.categoryName}
          zoom={imageZoom}
          positionX={imagePositionX}
          positionY={imagePositionY}
          blendMode={imageBlendMode}
          coverFit={mediaItems[0]?.imageFit||'auto'}
          coverContexts={mediaItems[0]?.imageContexts}
        />

        <Link
          to={`/catalogo?brand=${brand}`}
          className="absolute left-3 top-3 z-30 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/55 bg-[#fbf8f1]/88 px-4 text-[10px] font-black text-[#173429] backdrop-blur-md transition duration-200 hover:-translate-y-px hover:bg-white sm:left-5 sm:top-5"
        ><ArrowLeft size={14} /> Tienda</Link>

        <motion.aside
          initial={reduceMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reduceMotion ? 0 : .38, ease: [0.22, 1, 0.36, 1] }}
          className="product-purchase-rail relative z-20 border-t border-black/[.07] px-4 py-7 sm:px-6 lg:sticky lg:top-[108px] lg:overflow-y-auto lg:border-l lg:border-t-0 lg:border-black/[.07] lg:px-8 lg:py-10 xl:px-10"
        >
          <div className="mx-auto w-full max-w-[560px] lg:mx-0 lg:max-w-[520px]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 font-mono-ui text-[10px] font-semibold uppercase tracking-[.18em] text-black/65">
                <BrandGlyph kind={yerbados ? 'yerba' : 'mate'} className="h-4 w-4" />
                {yerbados ? 'Bien Yerbados' : 'Bien Amargos'} · {product.categoryName || 'Selección'}
              </div>
              {hasDiscount && <span className="rounded-full bg-[#c1121f] px-2.5 py-1 text-[10px] font-black text-white">-{discount}%</span>}
              {promotionLabel && <span className="rounded-full bg-[#174a36] px-2.5 py-1 text-[10px] font-black text-white">{promotionLabel}</span>}
            </div>

            <div className="flex items-start gap-3"><h1 className="mt-3 max-w-[18ch] text-[clamp(2.05rem,8vw,3.6rem)] font-black leading-[.92] tracking-[-.06em] text-[#172119] lg:text-[clamp(2.5rem,3.2vw,3.7rem)]">{product.name}</h1><button type="button" aria-label={isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'} aria-pressed={isFavorite} onClick={()=>toggleFavorite(product.id)} className={`mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full border ${isFavorite ? 'border-[#164b36] bg-[#164b36] text-white' : 'border-black/10 bg-white/75 text-[#164b36]'}`}><Heart size={19} fill={isFavorite ? 'currentColor' : 'none'} /></button></div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {isStartingAt && <span className="w-full text-[11px] font-black uppercase tracking-[.1em] text-[#526558]">Precio desde</span>}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={price}
                  initial={reduceMotion ? false : { opacity: .45, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: reduceMotion ? 0 : .16 }}
                  className="text-[clamp(1.95rem,6vw,2.65rem)] font-black tracking-[-.045em] text-[#172119]"
                >{money(price)}</motion.div>
              </AnimatePresence>
              {hasDiscount && <div className="text-sm font-bold text-black/55 line-through">{money(compare)}</div>}
            </div>
            {hasDiscount && <div className="mt-1 text-[11px] font-black uppercase tracking-[.1em] text-[#c1121f]">Ahorrás {money(compare - price)}</div>}

            {product.shortDescription && <p className="mt-4 max-w-[46ch] text-[13px] font-semibold leading-[1.65] text-black/65">{product.shortDescription}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-black/[.07] py-3">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-black ${soldOut ? 'text-red-600' : selected && stock <= 3 ? 'text-amber-700' : 'text-emerald-700'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${soldOut ? 'bg-red-500' : selected && stock <= 3 ? 'bg-amber-500' : 'bg-emerald-600'}`} />
                {soldOut ? 'Agotado' : variants.length && !selected ? 'Elegí una opción' : !trackStock ? 'Disponible' : selected && stock <= 3 ? `Últimas ${stock}` : 'Disponible'}
              </span>
              <span className="h-1 w-1 rounded-full bg-black/15" />
              <span className="font-mono-ui text-[10px] uppercase tracking-[.12em] text-black/55">SKU {selected?.sku || product.sku}</span>
            </div>

            <div id="product-options" className="scroll-mt-32"><ProductVariantSelector
              variants={variants}
              selectedId={selectedId}
              onChange={id => { setSelectedId(id); setQty(1); }}
            /></div>

            <div className="mt-5 hidden gap-2.5 sm:flex">
              <div className="flex h-14 items-center rounded-[14px] border border-black/10 bg-white/58 p-1">
                <button type="button" onClick={() => setQty(current => Math.max(1, current - 1))} className="grid h-11 w-10 place-items-center rounded-xl transition hover:bg-black/[.04]" aria-label="Restar cantidad"><Minus size={15} /></button>
                <span className="min-w-8 text-center text-sm font-black">{qty}</span>
                <button type="button" disabled={!canAdd} onClick={() => setQty(current => Math.min(maxQty, current + 1))} className="grid h-11 w-10 place-items-center rounded-xl transition hover:bg-black/[.04] disabled:opacity-30" aria-label="Sumar cantidad"><Plus size={15} /></button>
              </div>
              <Button size="lg" disabled={soldOut} onClick={addCurrent} className="h-14 min-w-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={added ? 'added' : 'add'} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -5 }} transition={{ duration: reduceMotion ? 0 : .15 }} className="inline-flex items-center gap-2">
                    {added ? <><Check size={17} /> Agregado</> : <><ShoppingBag size={17} />{variants.length && !selected ? 'Elegí una opción' : soldOut ? 'Sin stock' : 'Agregar'}</>}
                  </motion.span>
                </AnimatePresence>
              </Button>
            </div>

            <div className="mt-6 grid gap-0 border-t border-black/[.07]">
              <details className="group border-b border-black/[.07] py-4">
                <summary className="cursor-pointer list-none text-[10px] font-black">Detalle <span className="float-right text-black/30 transition group-open:rotate-45">+</span></summary>
                <p className="pt-3 text-[12px] leading-[1.65] text-black/50">{product.description || product.shortDescription || 'Selección de la casa.'}</p>
              </details>
              <details className="group border-b border-black/[.07] py-3">
                <summary className="cursor-pointer list-none text-[10px] font-black">Entrega <span className="float-right text-black/30 transition group-open:rotate-45">+</span></summary>
                <p className="pt-3 text-[12px] leading-[1.65] text-black/50">Envíos a todo el país y retiro coordinado. La compra se termina de confirmar por WhatsApp.</p>
              </details>
            </div>
          </div>
        </motion.aside>
      </section>

      <section className="mx-auto grid max-w-[1300px] gap-3 px-5 py-14 sm:grid-cols-3 sm:px-8" aria-label="Cómo comprar">
        <div className="border-l-2 border-[#174a36] pl-5"><div className="text-[11px] font-black uppercase tracking-[.13em] text-[#194b35]">01 / Elegí</div><p className="mt-2 text-[13px] font-medium leading-relaxed text-[#4c5d52]">Encontrá tus productos favoritos y seleccioná sus opciones.</p></div>
        <div className="border-l-2 border-[#174a36] pl-5"><div className="text-[11px] font-black uppercase tracking-[.13em] text-[#194b35]">02 / Armá tu ronda</div><p className="mt-2 text-[13px] font-medium leading-relaxed text-[#4c5d52]">Combiná Bien Amargos y Bien Yerbados en un mismo carrito.</p></div>
        <div className="border-l-2 border-[#174a36] pl-5"><div className="text-[11px] font-black uppercase tracking-[.13em] text-[#194b35]">03 / Coordinamos</div><p className="mt-2 text-[13px] font-medium leading-relaxed text-[#4c5d52]">Finalizá el pedido por WhatsApp y acordamos la entrega.</p></div>
      </section>
      <Footer brand={brand} />
    </div>

    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/8 bg-[#fbf8f1]/96 p-2.5 pb-[calc(.65rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-2">
        <div className="flex h-[50px] items-center rounded-[14px] border border-black/10 bg-white/70 p-1">
          <button type="button" onClick={() => setQty(current => Math.max(1, current - 1))} className="grid h-10 w-9 place-items-center rounded-xl" aria-label="Restar cantidad"><Minus size={14} /></button>
          <span className="min-w-6 text-center text-xs font-black">{qty}</span>
          <button type="button" disabled={!canAdd} onClick={() => setQty(current => Math.min(maxQty, current + 1))} className="grid h-10 w-9 place-items-center rounded-xl disabled:opacity-30" aria-label="Sumar cantidad"><Plus size={14} /></button>
        </div>
        <button
          type="button"
          disabled={soldOut}
          onClick={addCurrent}
          className={`flex h-[50px] flex-1 items-center justify-between rounded-[14px] px-4 text-white transition duration-150 active:scale-[.99] disabled:opacity-40 ${added ? 'bg-[#197348]' : 'bg-[#173e2e]'}`}
        >
          <span className="inline-flex items-center gap-2 text-[10px] font-black">{added && <Check size={15} />}{added ? 'Agregado' : variants.length && !selected ? 'Elegí opción' : soldOut ? 'Sin stock' : 'Agregar'}</span>
          <span className="text-[11px] font-black">{isStartingAt ? `Desde ${money(price)}` : money(price * qty)}</span>
        </button>
      </div>
    </div>
  </main>;
}

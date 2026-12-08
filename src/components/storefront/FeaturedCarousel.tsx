import useEmblaCarousel from 'embla-carousel-react';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BrandId, Product } from '@/lib/types';
import { ProductCard, ProductCardSkeleton } from './ProductCard';
import { AnimatedContent } from '@/components/motion/AnimatedContent';

export function FeaturedCarousel({ brand, products, loading }: { brand: BrandId; products: Product[]; loading?: boolean }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', dragFree: false });
  const progressRef = useRef<HTMLDivElement>(null);
  const [canPrev,setCanPrev]=useState(false);
  const [canNext,setCanNext]=useState(false);
  const jump=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (!emblaApi) return;
    const sync = () => {
      setCanPrev(emblaApi.canScrollPrev());setCanNext(emblaApi.canScrollNext());
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${Math.max(0,Math.min(1,emblaApi.scrollProgress()))})`;
    };
    sync();
    emblaApi.on('scroll', sync).on('select', sync).on('reInit', sync);
    return () => { emblaApi.off('scroll', sync).off('select', sync).off('reInit', sync); };
  }, [emblaApi]);
  const single = !loading && products.length === 1;
  if (!loading && products.length === 0) return null;

  return (
    <section id="favoritos" className="relative px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
      <div className="mx-auto max-w-[1580px]">
        <AnimatedContent className="mb-7 flex flex-wrap items-end justify-between gap-3 sm:mb-9">
          <div><div className="font-mono-ui text-[11px] font-semibold uppercase tracking-[.22em] text-black/40">Destacados</div><h2 className="mt-2 text-4xl font-black tracking-[-.06em] text-[#15231a] sm:text-5xl lg:text-[58px]">Los más elegidos por ustedes</h2></div>
          <div className="flex shrink-0 gap-2"><button type="button" aria-label="Producto anterior" disabled={!canPrev} onClick={()=>emblaApi?.scrollPrev(jump())} className="grid h-11 w-11 place-items-center rounded-full border border-[#164b36]/20 bg-white/70 text-[#164b36] disabled:opacity-35"><ChevronLeft size={18}/></button><button type="button" aria-label="Producto siguiente" disabled={!canNext} onClick={()=>emblaApi?.scrollNext(jump())} className="grid h-11 w-11 place-items-center rounded-full bg-[#164b36] text-white disabled:opacity-35"><ChevronRight size={18}/></button></div>
        </AnimatedContent>
        <div ref={emblaRef} className="overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#174a36]/55 focus-visible:ring-offset-4" role="region" aria-roledescription="carrusel" aria-label="Productos destacados" tabIndex={0} onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'ArrowRight') { event.preventDefault(); emblaApi?.scrollNext(jump()); }
          if (event.key === 'ArrowLeft') { event.preventDefault(); emblaApi?.scrollPrev(jump()); }
        }}>
          <div className={`premium-carousel-rail ${single?'justify-center':''}`}>
            {loading?Array.from({length:4}).map((_,i)=><div key={i} className="premium-carousel-slide"><ProductCardSkeleton/></div>):products.map(p=><div key={p.id} className={`premium-carousel-slide ${single?'premium-carousel-slide--single':''}`}><ProductCard product={p}/></div>)}
          </div>
        </div>
        <div className="mt-8 flex items-center justify-between gap-3"><Link to={`/catalogo?brand=${brand}`} className="inline-flex items-center gap-2 rounded-full border border-black/9 bg-white/70 px-4 py-2.5 text-xs font-black transition hover:bg-white">Catálogo completo <ArrowRight size={14} /></Link><div className="flex w-[135px] shrink-0 flex-col gap-2 sm:w-[200px]" aria-label="Progreso del carrusel">
  <span className="text-right text-[11px] font-semibold text-[#365743]">Deslizá para explorar</span>
  <div className="h-[3px] overflow-hidden rounded-full bg-[#174a36]/15" aria-hidden="true">
    <div ref={progressRef} className="h-full w-full origin-left scale-x-0 rounded-full bg-[#174a36] will-change-transform" />
  </div>
</div></div>
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X, Check, ArrowUpDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Header } from '@/components/storefront/Header';
import { Footer } from '@/components/storefront/Footer';
import { ProductCard, ProductCardSkeleton } from '@/components/storefront/ProductCard';
import { StoreBackdrop } from '@/components/storefront/StoreBackdrop';
import { BrandGlyph } from '@/components/storefront/BrandGlyph';
import { apiGet } from '@/lib/api';
import { productHasStock } from '@/lib/catalogPresentation';
import { useFavorites } from '@/store/favorites';
import type { BrandId, Product } from '@/lib/types';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

type Category = { id: number; brandId: BrandId; name: string; slug: string };
type Sort = 'order' | 'price-asc' | 'price-desc' | 'name';

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const brand = (params.get('brand') === 'enyerbados' ? 'enyerbados' : 'amargos') as BrandId;
  const category = params.get('category') || '';
  const urlSearch = params.get('q') || '';
  const [search, setSearch] = useState(urlSearch);
  const [limit, setLimit] = useState(48);
  const [sort, setSort] = useState<Sort>('order');
  const [inStock, setInStock] = useState(false);
  const favoriteIds = useFavorites(state => state.productIds);
  const favoritesOnly = params.get('favorites') === '1';
  const [filterOpen, setFilterOpen] = useState(false);
  const filtersTrigger = useRef<HTMLButtonElement>(null);
  const filtersSheet = useRef<HTMLDivElement>(null);
  const deferredSearch = useDebouncedValue(search.trim(), 240);
  const en = brand === 'enyerbados';

  useEffect(() => setSearch(urlSearch), [urlSearch]);
  useEffect(() => setLimit(48), [brand, category, deferredSearch]);
  useEffect(() => {
    if (params.has('collection')) {
      const next = new URLSearchParams(params);
      next.delete('collection');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);
  useEffect(() => {
    if (!filterOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () => Array.from(filtersSheet.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled)') || []);
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilterOpen(false);
      if (event.key !== 'Tab') return;
      const nodes = focusable();
      if (!nodes.length) return;
      if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes[nodes.length - 1].focus(); }
      if (!event.shiftKey && document.activeElement === nodes[nodes.length - 1]) { event.preventDefault(); nodes[0].focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKey); filtersTrigger.current?.focus(); };
  }, [filterOpen]);

  const products = useQuery({
    queryKey: ['catalog', brand, category, deferredSearch, limit],
    queryFn: ({ signal }) => apiGet<Product[]>(`/api/products?brand=${brand}${category ? `&category=${encodeURIComponent(category)}` : ''}${deferredSearch ? `&q=${encodeURIComponent(deferredSearch)}` : ''}&limit=${limit}`, signal),
    staleTime: 2 * 60_000,
    placeholderData: previous => previous,
  });
  const categories = useQuery({
    queryKey: ['categories', brand],
    queryFn: ({ signal }) => apiGet<Category[]>(`/api/categories?brand=${brand}`, signal),
    staleTime: 5 * 60_000,
  });
  const filtered = useMemo(() => {
    const arr = (products.data || []).filter(product => (!inStock || productHasStock(product)) && (!favoritesOnly || favoriteIds.includes(product.id)));
    return [...arr].sort((a, b) => sort === 'price-asc' ? Number(a.price) - Number(b.price)
      : sort === 'price-desc' ? Number(b.price) - Number(a.price)
      : sort === 'name' ? a.name.localeCompare(b.name)
      : Number(a.sortOrder ?? 9999) - Number(b.sortOrder ?? 9999) || Number(b.id) - Number(a.id));
  }, [products.data, inStock, sort, favoritesOnly, favoriteIds]);

  const updateCategory = (next: string) => {
    const q = new URLSearchParams(params);
    next ? q.set('category', next) : q.delete('category');
    q.delete('q');
    setParams(q);
  };
  const updateBrand = (next: BrandId) => {
    const q = new URLSearchParams(params);
    q.set('brand', next);
    q.delete('category'); q.delete('q');
    setParams(q);
  };
  const toggleFavorites = () => { const q = new URLSearchParams(params); favoritesOnly ? q.delete('favorites') : q.set('favorites', '1'); setParams(q); };
  const filtersCount = (inStock ? 1 : 0) + (sort !== 'order' ? 1 : 0) + (favoritesOnly ? 1 : 0);
  const sortSelect = (id: string) => <label htmlFor={id} className="catalog-select">
    <ArrowUpDown size={16} aria-hidden="true" />
    <select id={id} value={sort} onChange={event => setSort(event.target.value as Sort)}>
      <option value="order">Orden de tienda</option>
      <option value="price-asc">Menor precio</option>
      <option value="price-desc">Mayor precio</option>
      <option value="name">Nombre A–Z</option>
    </select>
  </label>;

  return <main className={`storefront-page ${en ? 'storefront-page--yellow' : 'storefront-page--green'} min-h-screen pt-[88px] sm:pt-[108px]`}>
    <StoreBackdrop brand={brand} />
    <div className="storefront-content"><Header brand={brand} solid />
      <section className="px-2.5 pb-20 pt-3 sm:px-5 lg:px-8 lg:pb-24 lg:pt-8">
        <div className="catalog-surface mx-auto max-w-[1640px] rounded-[24px] px-3.5 pb-8 pt-6 sm:rounded-[38px] sm:px-7 sm:py-10 lg:px-10 lg:py-12">
          <div className="catalog-intro flex flex-col justify-between gap-4 border-b border-black/8 pb-5 sm:flex-row sm:items-end lg:pb-8">
            <div>
              <div className="inline-flex items-center gap-2 font-mono-ui text-[10px] font-bold uppercase tracking-[.18em] text-[#42594b]"><BrandGlyph kind={en ? 'yerba' : 'mate'} className="h-4 w-4" />{en ? 'Bien Yerbados' : 'Bien Amargos'}</div>
              <h1 className="mt-2 text-[clamp(2.2rem,8vw,5.3rem)] font-black leading-[.98] tracking-[-.065em] text-[#14241a]">{category && categories.data ? (categories.data.find(item=>item.slug===category)?.name || 'Categoría no encontrada') : 'La tienda.'}</h1>
              <p className="mt-2 max-w-xl text-[12px] font-semibold leading-relaxed text-[#536354]">Dos marcas, un solo carrito. Encontrá lo que buscás y armá tu ronda.</p>
            </div>
            <div className="flex w-full max-w-[360px] rounded-[15px] border border-black/8 bg-[#f8f3e8]/80 p-1 sm:w-fit" aria-label="Elegir marca">
              <button type="button" aria-pressed={!en} onClick={() => updateBrand('amargos')} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[11px] px-3 text-xs font-black sm:flex-none ${!en ? 'bg-[#164b36] text-white' : 'text-[#344c3e]'}`}><BrandGlyph kind="mate" className="h-4 w-4" />Amargos</button>
              <button type="button" aria-pressed={en} onClick={() => updateBrand('enyerbados')} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[11px] px-3 text-xs font-black sm:flex-none ${en ? 'bg-[#d7c6ad] text-[#17311f]' : 'text-[#344c3e]'}`}><BrandGlyph kind="yerba" className="h-4 w-4" />Yerbados</button>
            </div>
          </div>
          <div className="mt-4">
            <div className="hide-scrollbar flex gap-2 overflow-x-auto pb-2" aria-label="Categorías">
              <button type="button" onClick={() => updateCategory('')} aria-pressed={!category} className={`catalog-chip ${!category ? 'is-active' : ''}`}>Todo</button>
              {(categories.data || []).map(cat => <button type="button" key={cat.id} onClick={() => updateCategory(cat.slug)} aria-pressed={category === cat.slug} className={`catalog-chip ${category === cat.slug ? 'is-active' : ''}`}>{cat.name}</button>)}
            </div>
            <div className="catalog-toolbar mt-3 flex items-stretch gap-2">
              <label className="catalog-search min-w-0 flex-1"><Search size={17} aria-hidden="true" /><span className="sr-only">Buscar productos</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar producto…" aria-label="Buscar productos" /></label>
              <button ref={filtersTrigger} type="button" onClick={() => setFilterOpen(true)} className="catalog-filter-button inline-flex min-h-11 items-center gap-2 sm:hidden" aria-label="Abrir filtros y ordenar"><SlidersHorizontal size={18} /><span>Filtros{filtersCount ? ` (${filtersCount})` : ''}</span></button>
              <div className="hidden items-stretch gap-2 sm:flex">{sortSelect('catalog-sort-desktop')}<button type="button" onClick={toggleFavorites} aria-pressed={favoritesOnly} className={`catalog-stock-toggle ${favoritesOnly ? 'is-active' : ''}`}>Favoritos</button><button type="button" onClick={() => setInStock(v => !v)} aria-pressed={inStock} className={`catalog-stock-toggle ${inStock ? 'is-active' : ''}`}>Con stock</button></div>
            </div>
          </div>
          <div className="mt-4 flex min-h-6 items-center justify-between gap-2"><div className="font-mono-ui text-[10px] uppercase tracking-[.13em] text-[#617265]" aria-live="polite">{products.isLoading ? 'Cargando productos…' : `${filtered.length} productos`}</div>{(search || inStock || sort !== 'order' || favoritesOnly) && <button type="button" onClick={() => { setSearch(''); setInStock(false); setSort('order'); if(favoritesOnly)toggleFavorites(); }} className="min-h-11 text-[11px] font-bold text-[#255a41]">Limpiar filtros</button>}</div>
          <div className="catalog-product-grid premium-product-grid mt-3">
            {products.isLoading ? Array.from({length: 8}).map((_, i) => <ProductCardSkeleton key={i}/>)
              : filtered.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
          {products.isError && <div role="alert" className="mt-8 rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-800">No pudimos cargar los productos. Revisá tu conexión y volvé a intentar.</div>}
          {!products.isLoading && !products.isError && !filtered.length && <div className="mt-8 rounded-[22px] border border-dashed border-black/12 p-8 text-center"><p className="text-sm font-bold">No encontramos productos con esos filtros.</p><button className="mt-3 min-h-11 text-xs font-bold text-[#24543d]" onClick={() => { setSearch(''); setParams(new URLSearchParams({ brand })); setInStock(false); setSort('order'); }}>Ver todos los productos</button></div>}
          {!products.isLoading && (products.data?.length || 0) >= limit && limit < 120 && <div className="mt-8 flex justify-center"><button type="button" onClick={() => setLimit(current => Math.min(120, current + 48))} className="store-subtle-button min-h-11">Ver más productos</button></div>}
        </div>
      </section><Footer brand={brand} />
    </div>
    {filterOpen && <div className="catalog-filter-overlay fixed inset-0 z-[130] flex items-end justify-center" role="presentation">
      <button type="button" aria-label="Cerrar filtros" className="absolute inset-0 bg-[#07150d]/55" onClick={() => setFilterOpen(false)} />
      <div ref={filtersSheet} role="dialog" aria-modal="true" aria-labelledby="catalog-filters-title" className="catalog-filter-sheet relative w-full max-w-lg rounded-t-[26px] bg-[#fbf8f1] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-2xl">
        <div className="mb-5 flex items-center justify-between"><h2 id="catalog-filters-title" className="text-2xl font-black tracking-[-.04em]">Filtros</h2><button type="button" className="grid h-11 w-11 place-items-center rounded-full bg-[#eee9df]" onClick={() => setFilterOpen(false)} aria-label="Cerrar"><X size={20}/></button></div>
        <p className="mb-2 text-xs font-bold text-[#425649]">Ordenar por</p>{sortSelect('catalog-sort-mobile')}
        <button type="button" onClick={() => setInStock(v => !v)} aria-pressed={inStock} className="mt-4 flex min-h-12 w-full items-center justify-between rounded-[14px] border border-[#d8dbd1] px-4 text-sm font-bold"><span>Mostrar solo productos disponibles</span><span className={`grid h-6 w-6 place-items-center rounded-md border ${inStock ? 'border-[#174a36] bg-[#174a36] text-white' : 'border-[#b9c7bc]'}`}>{inStock && <Check size={15}/>}</span></button>
        <button type="button" onClick={toggleFavorites} aria-pressed={favoritesOnly} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-[14px] border border-[#d8dbd1] px-4 text-sm font-bold"><span>Solo mis favoritos</span><span className={`grid h-6 w-6 place-items-center rounded-md border ${favoritesOnly ? 'border-[#174a36] bg-[#174a36] text-white' : 'border-[#b9c7bc]'}`}>{favoritesOnly && <Check size={15}/>}</span></button>
        <div className="mt-6 flex gap-3"><button type="button" className="min-h-12 flex-1 rounded-[14px] border border-[#d8dbd1] text-sm font-bold" onClick={() => { setSort('order'); setInStock(false); if(favoritesOnly)toggleFavorites(); }}>Restablecer</button><button type="button" className="min-h-12 flex-[1.6] rounded-[14px] bg-[#164b36] text-sm font-black text-white" onClick={() => setFilterOpen(false)}>Ver {filtered.length} productos</button></div>
      </div>
    </div>}
  </main>;
}

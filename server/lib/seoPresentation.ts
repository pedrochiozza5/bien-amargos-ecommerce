/** V4.1: pure SEO presentation. Imported by Fastify and the React client.
 * Never calculates promotions: effectivePrice MUST come from the public catalog API.
 * Seller is intentionally omitted until the business identifies the legal seller.
 */
export type SeoVariant = {
  id?: number; name?: string; value?: string; sku?: string | null;
  price?: number | null; effectivePrice?: number | null;
  stockQty?: number | null; trackStock?: boolean | number; active?: boolean | number;
  imageUrl?: string | null;
};
export type SeoProduct = {
  id: number; brandId: string; name: string; slug: string; sku?: string | null;
  description?: string | null; shortDescription?: string | null;
  seoTitle?: string | null; seoDescription?: string | null;
  price: number; effectivePrice?: number | null;
  stockQty?: number | null; trackStock?: boolean | number;
  hasVariants?: boolean; variants?: SeoVariant[];
  imageUrl?: string | null;
  images?: Array<{ imageUrl?: string | null }>;
};
export const SEO_ORIGIN = 'https://bienamargos.com.ar';
export function brandLabel(brandId: string) { return brandId === 'enyerbados' ? 'Bien Yerbados' : 'Bien Amargos'; }
export function normalizedSeoText(value: unknown, max = 165) {
  const text = String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
export function safeProductPrice(base: unknown, promoted: unknown): number | null {
  const original = Number(base);
  if (!Number.isFinite(original) || original <= 0) return null;
  const effective = promoted == null ? NaN : Number(promoted);
  const price = Number.isFinite(effective) && effective >= 0 && effective <= original ? effective : original;
  return Math.round((price + Number.EPSILON) * 100) / 100;
}
export function availableProduct(product: SeoProduct, variant?: SeoVariant): boolean {
  if (variant) return !Boolean(variant.trackStock) || Number(variant.stockQty || 0) > 0;
  return !Boolean(product.trackStock) || Number(product.stockQty || 0) > 0;
}
export function publicPriceSummary(product: SeoProduct) {
  const variants = (product.variants || []).filter(v => Boolean(v.active));
  const hasVariants = Boolean(product.hasVariants || variants.length);
  if (hasVariants) {
    if (!variants.length) return {price: null, isStartingAt: true, available: false, variants};
    const inStock = variants.filter(v => availableProduct(product, v));
    const candidates = inStock.length ? inStock : variants;
    const prices = candidates.map(v => safeProductPrice(v.price ?? product.price, v.effectivePrice)).filter((n):n is number => n !== null);
    return { price: prices.length ? Math.min(...prices) : null, isStartingAt: variants.length > 1, available: inStock.length > 0, variants };
  }
  return { price: safeProductPrice(product.price, product.effectivePrice), isStartingAt: false, available: availableProduct(product), variants };
}
export function secureSeoImage(src: string | null | undefined, origin = SEO_ORIGIN) {
  if (!src) return '';
  try {
    const url = new URL(src, `${origin}/`);
    // Never put javascript:, data:, or untrusted HTTP URLs into SEO metadata.
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}
export function productStructuredData(product: SeoProduct, origin = SEO_ORIGIN) {
  const canonical = `${origin}/producto/${encodeURIComponent(product.slug)}`;
  const description = normalizedSeoText(product.seoDescription || product.shortDescription || product.description || `${product.name} en ${brandLabel(product.brandId)}.`);
  const brand = {'@type':'Brand', name: brandLabel(product.brandId)};
  const images = [product.imageUrl, ...(product.images || []).map(i => i.imageUrl)]
    .map(url => secureSeoImage(url, origin)).filter((url, index, list) => Boolean(url) && list.indexOf(url) === index);
  const summary = publicPriceSummary(product);
  const offerFor = (price: number | null, available: boolean) => price === null ? undefined : {
    '@type': 'Offer', url: canonical, priceCurrency: 'ARS', price,
    availability: `https://schema.org/${available ? 'InStock' : 'OutOfStock'}`,
  };
  const basic = { '@context': 'https://schema.org', name: product.name, description, brand, url: canonical,
    ...(images.length ? { image: images } : {}), ...(product.sku ? { sku: product.sku } : {}) };
  if (summary.variants.length) {
    const firstName = String(summary.variants[0]?.name || '').toLowerCase();
    const variesBy = firstName.includes('color') ? 'https://schema.org/color'
      : /tama|size/.test(firstName) ? 'https://schema.org/size' : undefined;
    return { ...basic, '@type':'ProductGroup', productGroupID: String(product.sku || product.id),
      ...(variesBy ? { variesBy: [variesBy] } : {}),
      hasVariant: summary.variants.map(v => {
        const image = secureSeoImage(v.imageUrl || product.imageUrl, origin);
        const offer = offerFor(safeProductPrice(v.price ?? product.price, v.effectivePrice), availableProduct(product, v));
        return { '@type': 'Product', name: `${product.name} — ${v.value || v.name || 'Variante'}`, brand, url: canonical,
          ...(v.sku ? { sku: v.sku } : {}), ...(image ? { image: [image] } : {}),
          ...(variesBy === 'https://schema.org/color' && v.value ? { color: v.value } : {}),
          ...(offer ? { offers: offer } : {}),
        };
      }),
    };
  }
  const offer = !product.hasVariants ? offerFor(summary.price, summary.available) : undefined;
  return { ...basic, '@type': 'Product', ...(offer ? { offers: offer } : {}) };
}
export function seoProductMeta(product: SeoProduct, origin = SEO_ORIGIN) {
  const name = brandLabel(product.brandId);
  return {
    title: normalizedSeoText(product.seoTitle || `${product.name} | ${name}`, 70),
    description: normalizedSeoText(product.seoDescription || product.shortDescription || product.description || `${product.name} en ${name}.`),
    canonical: `${origin}/producto/${encodeURIComponent(product.slug)}`,
    image: secureSeoImage(product.imageUrl, origin) || `${origin}/brand/bien-amargos-mark.png`,
  };
}

/** Shared route-level metadata for direct HTTP loads and SPA navigation. */
export function staticPageSeo(path: string, origin = SEO_ORIGIN) {
  const base = { type: 'website' as const, robots: 'index,follow,max-image-preview:large', siteName:'Bien Amargos' };
  if (path === '/' || path === '/tienda') return { ...base, title:'Bien Amargos | Mates y accesorios en Mar de Ajó',
    description:'Encontrá mates, bombillas, termos y accesorios en Bien Amargos. Compartí la ronda con productos seleccionados desde Mar de Ajó, Argentina.', canonical:`${origin}/` };
  if (path === '/yerbados') return { ...base, title:'Bien Yerbados | Yerbas para tu ronda',
    description:'Yerbas seleccionadas para acompañar tu ronda. Bien Yerbados, parte de Bien Amargos.', canonical:`${origin}/yerbados`, siteName:'Bien Yerbados' };
  if (path === '/materos-por-el-mundo') return { ...base, title:'Materos por el mundo | Bien Amargos',
    description:'Nuestros mates no tienen límite como la distancia. Descubrí todos los lugares de Bien Amargos.', canonical:`${origin}/materos-por-el-mundo` };
  if (path.startsWith('/admin')) return { ...base, title:'Ronda Admin | Bien Amargos',description:'Administración de Bien Amargos.',
    canonical:`${origin}${path}`,robots:'noindex,nofollow,noarchive' };
  if (path === '/checkout') return { ...base,title:'Finalizar pedido | Bien Amargos',description:'Finalizá tu pedido en Bien Amargos.',
    canonical:`${origin}/checkout`,robots:'noindex,nofollow' };
  if (path === '/resenas') return { ...base,title:'Dejar una reseña | Bien Amargos',description:'Compartí tu experiencia.',
    canonical:`${origin}/resenas`,robots:'noindex,nofollow' };
  return { ...base,title:'Página no encontrada | Bien Amargos',description:'La página que buscás no está disponible.',
    canonical:`${origin}/`,robots:'noindex,follow' };
}
export function catalogPageSeo(brandId: string, category: {name:string;slug:string}|null, origin = SEO_ORIGIN, hasFilter=false) {
  const name=brandLabel(brandId);
  const query=new URLSearchParams();
  if(brandId==='enyerbados')query.set('brand','enyerbados');
  if(category)query.set('category',category.slug);
  return { title:category?`${category.name} | ${name}`:`Tienda | ${name}`,
    description:category?`Explorá ${category.name.toLowerCase()} de ${name}.`:'Mates, bombillas, termos, accesorios y yerbas para tu ronda.',
    canonical:`${origin}/catalogo${query.size?`?${query.toString()}`:''}`,
    type:'website' as const,siteName:name,robots:hasFilter?'noindex,follow':'index,follow,max-image-preview:large',
  };
}

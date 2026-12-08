/** HTML inicial semántico para visitantes, buscadores y navegadores sin JS.
 * React lo sustituye cuando se hidrata; el contenido proviene de los mismos
 * productos públicos que expone la API. No hace user-agent sniffing.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char] || char));
}

export function initialMarkup(heading: string, description: string, links: Array<{href:string;label:string}>, image?: string): string {
  const list = links.filter(item => item.href.startsWith('/') && !item.href.startsWith('//')).slice(0, 18)
    .map(({href,label})=>`<li><a style="display:inline-block;color:#14553b;padding:7px 11px;border:1px solid #c7d1c7;border-radius:20px;text-decoration:none" href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join('');
  const img = image?.startsWith('https://') || image?.startsWith('/') && !image.startsWith('//')
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(heading)}" loading="lazy" width="320" style="max-width:100%;height:auto;border-radius:12px" />` : '';
  return `<main data-initial-seo="true" style="max-width:960px;margin:auto;padding:32px 20px;min-height:50vh;font:16px/1.6 system-ui,sans-serif;color:#123f31;background:#f6f2eb">
    <h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>${img}
    ${list ? `<nav aria-label="Explorar productos y secciones"><ul style="display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:20px 0 0;padding:0">${list}</ul></nav>` : ''}
  </main>`;
}

export function embedInitialMarkup(template: string, markup: string): string {
  return template.replace(/(<div\s+id=["']root["']\s*>)(<\/div>)/i, (_whole, begin, end) => `${begin}${markup}${end}`);
}

export function legacyRedirect(url: URL): string | null {
  if (url.pathname === '/index.php' || url.pathname === '/home.php') return '/';
  if (url.pathname === '/catalogo.php' || url.pathname === '/productos.php') return '/catalogo';
  if (url.pathname === '/enyerbados.php' || url.pathname === '/yerbados.php') return '/yerbados';
  if (url.pathname === '/producto.php') {
    const slug = url.searchParams.get('slug');
    return slug && /^[\p{L}\p{N}_-]{1,180}$/u.test(slug) ? `/producto/${encodeURIComponent(slug)}` : '/catalogo';
  }
  return null;
}

export type SitemapEntry={loc:string;lastmod?:string|null;image?:string|null};
export function createSitemap(entries:SitemapEntry[]):string {
  const xml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]||c));
  const nodes=entries.map(({loc,lastmod,image})=>{
    let date='';
    if(lastmod){const parsed=new Date(lastmod);if(Number.isFinite(parsed.getTime()))date=`<lastmod>${parsed.toISOString()}</lastmod>`;}
    const picture=image && /^https:\/\//.test(image)?`<image:image><image:loc>${xml(image)}</image:loc></image:image>`:'';
    return `<url><loc>${xml(loc)}</loc>${date}${picture}</url>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${nodes}\n</urlset>`;
}

/** Public product detail available in the HTTP HTML before React loads.
 * The price and stock state come from the same enriched DTO as /api/products/:slug.
 * We intentionally do not emit reviews, shipping promises or legal sellers.
 */
export function initialProductMarkup(detail: {
  name: string; description: string; image?: string | null;
  category?: string | null; categoryHref?: string | null;
  brand: string; brandHref: string; price: number | null;
  isStartingAt: boolean; available: boolean;
}): string {
  const validImage = detail.image && /^https:\/\/[^\s"'<>]+$/.test(detail.image)
    ? `<img src="${escapeHtml(detail.image)}" alt="${escapeHtml(detail.name)}" width="420" height="420" loading="eager" fetchpriority="high" decoding="async" style="max-width:100%;width:auto;height:auto;max-height:420px;object-fit:contain" />` : '';
  const category = detail.category && detail.categoryHref?.startsWith('/') && !detail.categoryHref.startsWith('//')
    ? `<li><a href="${escapeHtml(detail.categoryHref)}">${escapeHtml(detail.category)}</a></li>` : '';
  const price = detail.price === null ? ''
    : `<p aria-label="Precio en pesos argentinos"><strong>${detail.isStartingAt ? 'Desde ' : ''}$${escapeHtml(detail.price.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }))} ARS</strong></p>`;
  const stock = `<p>${detail.available ? 'Disponible para consultar y solicitar.' : 'Sin stock disponible por el momento.'}</p>`;
  return `<main data-initial-seo="true" style="max-width:1050px;margin:auto;padding:32px 20px;min-height:50vh;font:16px/1.65 system-ui,sans-serif;color:#123f31;background:#f6f2eb">
    <nav aria-label="Ruta de navegación"><ol><li><a href="/">Inicio</a></li><li><a href="${escapeHtml(detail.brandHref)}">${escapeHtml(detail.brand)}</a></li>${category}<li aria-current="page">${escapeHtml(detail.name)}</li></ol></nav>
    <article><h1>${escapeHtml(detail.name)}</h1><p>${escapeHtml(detail.description)}</p>${validImage}${price}${stock}</article>
    <p><a href="${escapeHtml(detail.brandHref)}">Explorar el catálogo de ${escapeHtml(detail.brand)}</a></p>
  </main>`;
}

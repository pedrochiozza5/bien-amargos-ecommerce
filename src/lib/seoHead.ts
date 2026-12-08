/** Single client-side writer for SEO metadata after SPA navigation.
 * Server/seo.ts renders the initial response. This module updates the same
 * tags when the route changes, not a competing set of tags.
 */
export type PageSeo = {
  title: string; description: string; canonical: string;
  image?: string; type?: 'website' | 'product';
  robots?: string; siteName?: string; jsonLd?: unknown;
};
const HOME='https://bienamargos.com.ar';
function meta(kind: 'name' | 'property', key: string, value: string) {
  let element=document.head.querySelector<HTMLMetaElement>(`meta[${kind}="${key}"]`);
  if(!element){element=document.createElement('meta');element.setAttribute(kind,key);document.head.appendChild(element);}
  element.content=value;
}
export function writeSeoHead(page: PageSeo) {
  const robots=page.robots ?? 'index,follow,max-image-preview:large';
  const image=page.image || `${HOME}/brand/hero-beach.webp`;
  document.title=page.title;
  meta('name','description',page.description);
  meta('name','robots',robots);
  meta('property','og:title',page.title);
  meta('property','og:description',page.description);
  meta('property','og:type',page.type||'website');
  meta('property','og:url',page.canonical);
  meta('property','og:image',image);
  meta('property','og:site_name',page.siteName||'Bien Amargos');
  meta('property','og:locale','es_AR');
  meta('name','twitter:card','summary_large_image');
  meta('name','twitter:title',page.title);
  meta('name','twitter:description',page.description);
  meta('name','twitter:image',image);
  let canonical=document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical);}
  canonical.href=page.canonical;
  let script=document.getElementById('seo-jsonld');
  if(page.jsonLd !== undefined){
    if(!script){script=document.createElement('script');script.id='seo-jsonld';document.head.appendChild(script);}
    script.setAttribute('type','application/ld+json');
    script.textContent=JSON.stringify(page.jsonLd).replace(/</g,'\\u003c');
  } else script?.remove();
}

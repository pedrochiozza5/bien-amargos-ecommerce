import type { FastifyPluginAsync } from 'fastify';
import { pool } from './db.js';
import { createSitemap, embedInitialMarkup, initialMarkup, initialProductMarkup } from './seoFallback.js';
import { loadPublicProductBySlug } from './routes/catalog.js';
import { brandLabel, productStructuredData, publicPriceSummary, seoProductMeta, secureSeoImage, staticPageSeo, catalogPageSeo } from './lib/seoPresentation.js';

const BASE_URL=(process.env.PUBLIC_URL||'https://bienamargos.com.ar').replace(/\/+$/,'');

const HTML_ENTITIES:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'};
const XML_ENTITIES:Record<string,string>={'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','\"':'&quot;'};
function htmlEscape(value:string){return value.replace(/[&<>\"]/g,(char)=>HTML_ENTITIES[char]||char);}
function xmlEscape(value:string){return value.replace(/[<>&'\"]/g,(char)=>XML_ENTITIES[char]||char);}
function absoluteUrl(value?:string|null){if(!value)return `${BASE_URL}/brand/bien-amargos-mark.png`;try{const url=new URL(value,`${BASE_URL}/`);return url.protocol==='https:' ? url.toString() : `${BASE_URL}/brand/bien-amargos-mark.png`;}catch{return `${BASE_URL}/brand/bien-amargos-mark.png`;}}
function cleanText(value?:string|null,max=165){const text=String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();if(text.length<=max)return text;return `${text.slice(0,max-1).trimEnd()}…`;}
function jsonLd(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c');}
function setTag(html:string,matcher:RegExp,replacement:string){return matcher.test(html)?html.replace(matcher,replacement):html.replace('</head>',`  ${replacement}\n</head>`);}

type SeoData={title:string;description:string;canonical:string;image:string;type:'website'|'product';robots:string;jsonLd?:unknown[];initialHtml?:string;statusCode?:number};

async function productSeo(slug: string): Promise<SeoData | null> {
  // The public API and server-generated HTML must resolve the same active
  // variants, offers, effective promotions and stock from one data source.
  const product = await loadPublicProductBySlug(slug);
  if (!product) return null;
  const meta = seoProductMeta(product, BASE_URL);
  const summary = publicPriceSummary(product);
  const brand = brandLabel(product.brandId);
  const categoryHref = product.categorySlug
    ? `/catalogo?${product.brandId === 'enyerbados' ? 'brand=enyerbados&' : ''}category=${encodeURIComponent(product.categorySlug)}`
    : null;
  const brandHref = product.brandId === 'enyerbados' ? '/catalogo?brand=enyerbados' : '/catalogo';
  const breadcrumbs = {
    '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:[
      {'@type':'ListItem', position:1, name:'Inicio', item:`${BASE_URL}/`},
      {'@type':'ListItem', position:2, name:brand, item:`${BASE_URL}${brandHref}`},
      ...(categoryHref && product.categoryName ? [{'@type':'ListItem', position:3, name:product.categoryName, item:`${BASE_URL}${categoryHref}`}] : []),
      {'@type':'ListItem', position:categoryHref && product.categoryName ? 4 : 3, name:product.name, item:meta.canonical},
    ],
  };
  return {
    ...meta, type:'product', robots:'index,follow,max-image-preview:large',
    jsonLd:[productStructuredData(product, BASE_URL), breadcrumbs],
    initialHtml:initialProductMarkup({
      name:product.name, description:meta.description, image:secureSeoImage(product.imageUrl, BASE_URL),
      category:product.categoryName, categoryHref, brand, brandHref,
      price:summary.price, isStartingAt:summary.isStartingAt, available:summary.available,
    }),
  };
}

async function categoryName(brand:string,slug:string){const[rows]=await pool.query<any[]>('SELECT name FROM categories WHERE brand_id=? AND slug=? AND active=1 LIMIT 1',[brand,slug]);return rows[0]?.name||null;}

export async function buildSeoData(rawUrl:string):Promise<SeoData>{
  const url=new URL(rawUrl,`${BASE_URL}/`);const path=url.pathname;const brand=url.searchParams.get('brand')==='enyerbados'?'enyerbados':'amargos';
  const siteImage=absoluteUrl('/brand/hero-beach.webp');
  const organization={ '@context':'https://schema.org','@type':'Organization',name:'Bien Amargos',url:`${BASE_URL}/`,logo:absoluteUrl('/brand/bien-amargos-mark.png') };
  const website={ '@context':'https://schema.org','@type':'WebSite',name:'Bien Amargos',url:`${BASE_URL}/`,inLanguage:'es-AR' };
  if(path.startsWith('/producto/')){
    let slug = '';
    try { slug = decodeURIComponent(path.slice('/producto/'.length)); } catch { /* malformed slug -> 404 */ }
    if (!slug || slug.includes('/') || slug.length > 190) return {title:'Producto no disponible | Bien Amargos',description:'El producto que buscás no está disponible.',canonical:`${BASE_URL}/catalogo`,image:siteImage,type:'website',robots:'noindex,follow',statusCode:404};
    const product=await productSeo(slug);
    if(product)return product;
    return{title:'Producto no disponible | Bien Amargos',description:'El producto que buscás no está disponible. Explorá el catálogo.',canonical:`${BASE_URL}/catalogo`,image:siteImage,type:'website',robots:'noindex,follow',statusCode:404,
      initialHtml:initialMarkup('Producto no disponible','Este enlace no corresponde a un producto publicado.',[{href:'/catalogo',label:'Explorar el catálogo'}])};
  }
  if(path.startsWith('/admin'))return{...staticPageSeo(path,BASE_URL),image:siteImage};
  if(path==='/resenas')return{...staticPageSeo(path,BASE_URL),image:siteImage};
  if(path==='/checkout')return{...staticPageSeo(path,BASE_URL),image:siteImage};
  if(path==='/materos-por-el-mundo')return{...staticPageSeo(path,BASE_URL),image:siteImage,jsonLd:[organization,website],initialHtml:initialMarkup('Materos por el mundo','Nuestros mates no tienen límite como la distancia. Descubrí todos los lugares de Bien Amargos.',[{href:'/',label:'Volver a Bien Amargos'},{href:'/catalogo',label:'Conocer nuestros mates'}])};
  if(path==='/yerbados')return{...staticPageSeo(path,BASE_URL),image:siteImage,jsonLd:[{'@context':'https://schema.org','@type':'Brand',name:'Bien Yerbados',url:`${BASE_URL}/yerbados`},website],initialHtml:initialMarkup('Bien Yerbados · Tu mate siempre bien acompañado','Conocé nuestras yerbas seleccionadas para compartir cada ronda.',[{href:'/catalogo?brand=enyerbados',label:'Comprar yerbas'},{href:'/',label:'Bien Amargos'}])};
  if(path==='/catalogo'){
    const category=url.searchParams.get('category');const q=url.searchParams.get('q');const cat=category?await categoryName(brand,category):null;const brandName=brand==='enyerbados'?'Bien Yerbados':'Bien Amargos';
    // Entregar nombres y enlaces de productos en el HTML inicial, sin depender de JS.
    // Misma fuente de información pública que el catálogo. Máximo 18 enlaces.
    const params:any[]=[brand];
    let sql=`SELECT p.name,p.slug,p.short_description AS shortDescription FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 AND p.brand_id=?`;
    if(category){sql+=' AND c.slug=? AND c.active=1';params.push(category);}
    sql+=' ORDER BY p.sort_order,p.id LIMIT 18';
    const [listed]=await pool.query<any[]>(sql,params);
    const links=listed.map((p:any)=>({href:`/producto/${encodeURIComponent(p.slug)}`,label:p.name}));
    const categoryInvalid=Boolean(category&&!cat);
    const seo=catalogPageSeo(brand,cat?{name:cat,slug:category!}:null,BASE_URL);
    if(categoryInvalid)return{title:`Categoría no encontrada | ${brandName}`,description:'Esta categoría no está disponible.',canonical:`${BASE_URL}/catalogo${brand==='enyerbados'?'?brand=enyerbados':''}`,image:siteImage,type:'website',robots:'noindex,follow',statusCode:404,initialHtml:initialMarkup('Categoría no encontrada','Podés explorar las categorías disponibles.',[{href:'/catalogo',label:'Ver catálogo'}])};
    const allowedParams = new Set(['brand','category']);
    const hasFilter = Boolean(q || url.searchParams.has('favorites') || [...url.searchParams.keys()].some(key => !allowedParams.has(key)));
    const breadcrumbs={
      '@context':'https://schema.org', '@type':'BreadcrumbList',
      itemListElement:[
        {'@type':'ListItem',position:1,name:'Inicio',item:`${BASE_URL}/`},
        ...(brand==='enyerbados'?[{'@type':'ListItem',position:2,name:brandName,item:`${BASE_URL}/yerbados`}]:[]),
        {'@type':'ListItem',position:brand==='enyerbados'?3:2,name:cat||'Tienda',item:seo.canonical},
      ],
    };
    const entity=brand==='enyerbados'?{'@context':'https://schema.org','@type':'Brand',name:'Bien Yerbados',url:`${BASE_URL}/yerbados`}:organization;
    return{...catalogPageSeo(brand,cat?{name:cat,slug:category!}:null,BASE_URL,hasFilter),image:siteImage,jsonLd:[entity,website,breadcrumbs],
      initialHtml:initialMarkup(cat?`${cat} · ${brandName}`:`Tienda de ${brandName}`,seo.description,[{href:brand==='enyerbados'?'/yerbados':'/',label:'Inicio'},...links])};
  }
  if(path==='/'||path==='/tienda')return{...staticPageSeo('/',BASE_URL),image:siteImage,jsonLd:[organization,website],
    initialHtml:initialMarkup('Bien Amargos · Mates y accesorios para tu ronda','Desde Mar de Ajó, elegimos mates, bombillas, termos y accesorios para compartir cada ronda.',[
      {href:'/catalogo',label:'Ver catálogo de mates y accesorios'},
      {href:'/yerbados',label:'Conocer Bien Yerbados'},
      {href:'/catalogo?brand=enyerbados',label:'Comprar yerbas'},
      {href:'/materos-por-el-mundo',label:'Materos por el mundo'},
    ])};
  return{...staticPageSeo(path,BASE_URL),image:siteImage,statusCode:404,initialHtml:initialMarkup('Página no encontrada','La página que buscás no está disponible.',[{href:'/',label:'Ir a inicio'},{href:'/catalogo',label:'Ver catálogo'}])};
}

export async function renderSeoDocument(template:string,rawUrl:string){
  const seo=await buildSeoData(rawUrl);let html=template;
  html=setTag(html,/<title[^>]*>.*?<\/title>/is,`<title>${htmlEscape(seo.title)}</title>`);
  html=setTag(html,/<meta\s+name=["']description["'][^>]*>/i,`<meta name="description" content="${htmlEscape(seo.description)}" />`);
  html=setTag(html,/<meta\s+name=["']robots["'][^>]*>/i,`<meta name="robots" content="${htmlEscape(seo.robots)}" />`);
  html=setTag(html,/<link\s+rel=["']canonical["'][^>]*>/i,`<link rel="canonical" href="${htmlEscape(seo.canonical)}" />`);
  const tags=[
    ['property','og:title',seo.title],['property','og:description',seo.description],['property','og:type',seo.type],['property','og:url',seo.canonical],['property','og:image',seo.image],
    ['name','twitter:card','summary_large_image'],['name','twitter:title',seo.title],['name','twitter:description',seo.description],['name','twitter:image',seo.image],
  ] as const;
  for(const [kind,key,value] of tags){const attr=kind==='property'?'property':'name';const re=new RegExp(`<meta\\s+${attr}=["']${key.replace(':','\\:')}["'][^>]*>`,'i');html=setTag(html,re,`<meta ${attr}="${key}" content="${htmlEscape(value)}" />`);}
  html=setTag(html,/<meta\s+property=["']og:locale["'][^>]*>/i,'<meta property="og:locale" content="es_AR" />');
  html=setTag(html,/<meta\s+property=["']og:site_name["'][^>]*>/i,`<meta property="og:site_name" content="${htmlEscape('siteName' in seo ? String(seo.siteName) : (seo.title.includes('Bien Yerbados') ? 'Bien Yerbados' : 'Bien Amargos'))}" />`);
  if(seo.initialHtml)html=embedInitialMarkup(html,seo.initialHtml);
  html=html.replace(/<script[^>]+id=["']seo-jsonld["'][^>]*>.*?<\/script>/is,'');
  if(seo.jsonLd?.length)html=html.replace('</head>',`  <script id="seo-jsonld" type="application/ld+json">${jsonLd(seo.jsonLd)}</script>\n</head>`);
  const bingVerification=process.env.BING_SITE_VERIFICATION?.trim();
  if(bingVerification)html=html.replace('</head>',`  <meta name="msvalidate.01" content="${htmlEscape(bingVerification)}" />\n</head>`);
  const verification=process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if(verification)html=html.replace('</head>',`  <meta name="google-site-verification" content="${htmlEscape(verification)}" />\n</head>`);
  return{html,seo};
}

export const seoRoutes:FastifyPluginAsync=async(app)=>{
  app.get('/sitemap.xml',async(_request,reply)=>{
    const [products]=await pool.query<any[]>('SELECT slug,updated_at AS updatedAt,image_url AS imageUrl FROM products WHERE active=1 ORDER BY id');
    const [categories]=await pool.query<any[]>('SELECT brand_id AS brandId,slug,updated_at AS updatedAt FROM categories WHERE active=1 ORDER BY brand_id,sort_order,id');
    const urls=[
      {loc:`${BASE_URL}/`},
      {loc:`${BASE_URL}/yerbados`},
      {loc:`${BASE_URL}/catalogo`},
      {loc:`${BASE_URL}/catalogo?brand=enyerbados`},
      {loc:`${BASE_URL}/materos-por-el-mundo`},
      ...categories.map((c:any)=>({loc:`${BASE_URL}/catalogo?${c.brandId==='enyerbados'?'brand=enyerbados&':''}category=${encodeURIComponent(c.slug)}`,lastmod:c.updatedAt?new Date(c.updatedAt).toISOString():undefined})),
      ...products.map((p:any)=>({loc:`${BASE_URL}/producto/${encodeURIComponent(p.slug)}`,lastmod:p.updatedAt?new Date(p.updatedAt).toISOString():undefined,
        image:p.imageUrl?absoluteUrl(p.imageUrl):undefined})),
    ];
    const body=createSitemap(urls);
    return reply.type('application/xml; charset=utf-8').header('Cache-Control','public, max-age=1800').send(body);
  });
};

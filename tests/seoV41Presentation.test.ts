import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialProductMarkup } from '../server/seoFallback.ts';
import {
  availableProduct, brandLabel, catalogPageSeo, productStructuredData,
  publicPriceSummary, safeProductPrice, secureSeoImage, seoProductMeta, staticPageSeo,
} from '../server/lib/seoPresentation.ts';

const simple = {
  id: 41, brandId: 'amargos', name: 'Mate imperial', slug: 'mate-imperial',
  sku:'MATE-41', price:25000, effectivePrice:19500, stockQty:5, trackStock:1,
  imageUrl:'/uploads/mate-imperial.webp', variants:[], hasVariants:false,
};
test('precio promocionado idéntico entre resumen, HTML y Product Offer',()=>{
  const summary=publicPriceSummary(simple);
  const json:any=productStructuredData(simple);
  const html=initialProductMarkup({...seoProductMeta(simple),name:simple.name,brand:brandLabel(simple.brandId),brandHref:'/catalogo',
    price:summary.price,isStartingAt:summary.isStartingAt,available:summary.available});
  assert.equal(summary.price,19500);
  assert.equal(json.offers.price,19500);
  assert.equal(json.offers.priceCurrency,'ARS');
  assert.match(html,/\$19\.500 ARS/);
  assert.match(html,/Disponible para consultar/);
  assert.doesNotMatch(JSON.stringify(json),/"seller"/);
});
test('variantes: precio inicial usa las disponibles, cada oferta utiliza su promoción',()=>{
  const product={...simple,hasVariants:true,variants:[
    {id:1,active:1,name:'Color',value:'Verde',price:14000,effectivePrice:12000,stockQty:0,trackStock:1},
    {id:2,active:1,name:'Color',value:'Negro',price:20000,effectivePrice:18000,stockQty:2,trackStock:1},
  ]};
  const summary=publicPriceSummary(product);
  const ld:any=productStructuredData(product);
  assert.equal(summary.price,18000);
  assert.equal(summary.isStartingAt,true);
  assert.equal(summary.available,true);
  assert.equal(ld['@type'],'ProductGroup');
  assert.deepEqual(ld.hasVariant.map((v:any)=>v.offers.price),[12000,18000]);
  assert.deepEqual(ld.hasVariant.map((v:any)=>v.offers.availability),['https://schema.org/OutOfStock','https://schema.org/InStock']);
});
test('agotados: no se anuncian disponibles; sin variantes activas no se inventa una oferta',()=>{
  assert.equal(publicPriceSummary({...simple,stockQty:0}).available,false);
  const product={...simple,hasVariants:true,variants:[{id:1,name:'Color',value:'Verde',active:0,price:20000,stockQty:3,trackStock:1}]};
  const summary=publicPriceSummary(product);
  assert.equal(summary.price,null);
  assert.equal(summary.available,false);
  assert.equal('offers' in productStructuredData(product),false);
});
test('precios inválidos y precios superiores nunca se promocionan ni se inventan',()=>{
  assert.equal(safeProductPrice(20000,22000),20000);
  assert.equal(safeProductPrice(20000,18000),18000);
  assert.equal(safeProductPrice(0,0),null);
  assert.equal(safeProductPrice(NaN,3),null);
  assert.equal(safeProductPrice(20000,'oops'),20000);
});
test('marca Yerbados correcta; vendedor legal no se inventa',()=>{
  const p={...simple,brandId:'enyerbados'};
  const json:any=productStructuredData(p);
  assert.equal(json.brand.name,'Bien Yerbados');
  assert.equal(seoProductMeta(p).title,'Mate imperial | Bien Yerbados');
  assert.equal(brandLabel(p.brandId),'Bien Yerbados');
  assert.equal(JSON.stringify(json).includes('"seller"'),false);
});
test('SEO en categorías mantiene misma URL y título de servidor/cliente',()=>{
  const item={name:'Mates artesanales',slug:'mates'};
  const data=catalogPageSeo('amargos',item);
  assert.equal(data.title,'Mates artesanales | Bien Amargos');
  assert.equal(data.canonical,'https://bienamargos.com.ar/catalogo?category=mates');
  assert.equal(catalogPageSeo('enyerbados',item).canonical,'https://bienamargos.com.ar/catalogo?brand=enyerbados&category=mates');
  assert.equal(catalogPageSeo('amargos',item,undefined,true).robots,'noindex,follow');
});
test('SEO estático por ruta no diverge; administración noindex',()=>{
  assert.equal(staticPageSeo('/yerbados').siteName,'Bien Yerbados');
  assert.equal(staticPageSeo('/materos-por-el-mundo').canonical,'https://bienamargos.com.ar/materos-por-el-mundo');
  assert.match(staticPageSeo('/admin/productos').robots,/noindex/);
  assert.equal(staticPageSeo('/').canonical,'https://bienamargos.com.ar/');
});
test('escapa atributos y texto de HTML inicial, imágenes sólo HTTPS',()=>{
  const html=initialProductMarkup({name:'Mate <script>alert(1)</script>',description:'"barato" & lindo',category:'<img src=x>',categoryHref:'/catalogo?category=m&brand=enyerbados',
    brand:'Bien Amargos',brandHref:'/catalogo',image:'https://example.org/a.webp',price:25000,isStartingAt:true,available:false});
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/);
  assert.match(html,/category=m&amp;brand=enyerbados/);
  assert.match(html,/Desde \$25\.000 ARS/);
  assert.match(html,/Sin stock disponible/);
  assert.equal(secureSeoImage('javascript:alert(1)'), '');
  assert.equal(secureSeoImage('http://example.org/logo'), '');
});
test('no incluir markup de seller ni rating cuando no hay evidencias',()=>{
  const ld=JSON.stringify(productStructuredData(simple));
  assert.doesNotMatch(ld,/aggregateRating|review|seller|shippingDetails|returnPolicy/);
});

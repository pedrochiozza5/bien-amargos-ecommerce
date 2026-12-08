import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSitemap, embedInitialMarkup, escapeHtml, initialMarkup, legacyRedirect} from '../server/seoFallback.ts';

test('HTML semántico seguro y sin contenido inyectable',()=>{
  const html=initialMarkup('Mate <único>', 'Un mate "especial" & seguro', [{href:'/producto/mate-indio',label:'Ver Mate Indio'},{href:'https://evil.com',label:'externo'}]);
  assert.match(html, /<h1>Mate &lt;único&gt;<\/h1>/);
  assert.match(html, /Un mate &quot;especial&quot; &amp; seguro/);
  assert.match(html, /href="\/producto\/mate-indio"/);
  assert.doesNotMatch(html,/evil.com/);
  assert.equal(escapeHtml('<script>alert(1)</script>'),'&lt;script&gt;alert(1)&lt;/script&gt;');
});
test('Inyecta fallback solo en raíz de React sin alterar scripts',()=>{
  const input='<html><head></head><body><div id="root"></div><script src="/src/main.tsx"></script></body></html>';
  const html=embedInitialMarkup(input,'<main>Bien Amargos</main>');
  assert.match(html, /<div id="root"><main>Bien Amargos<\/main><\/div>/);
  assert.match(html, /<script src="\/src\/main.tsx"><\/script>/);
});
test('Sitemap con productos, imágenes y fechas verificables',()=>{
  const xml=createSitemap([
    {loc:'https://bienamargos.com.ar/producto/mate-indio',lastmod:'2026-11-12T10:00:00.000Z',image:'https://bienamargos.com.ar/uploads/mate-indio.jpg'},
    {loc:'https://bienamargos.com.ar/catalogo?brand=enyerbados&category=yerbas',lastmod:'no-es-fecha'},
  ]);
  assert.match(xml,/xmlns:image=/);
  assert.match(xml,/2026-11-12T10:00:00.000Z/);
  assert.match(xml,/<image:image><image:loc>https:\/\/bienamargos.com.ar\/uploads\/mate-indio.jpg<\/image:loc><\/image:image>/);
  assert.match(xml,/brand=enyerbados&amp;category=yerbas/);
  assert.doesNotMatch(xml,/no-es-fecha/);
});
test('URLs PHP antiguas redirigen a rutas actuales',()=>{
  assert.equal(legacyRedirect(new URL('https://bienamargos.com.ar/catalogo.php')),'/catalogo');
  assert.equal(legacyRedirect(new URL('https://bienamargos.com.ar/index.php')),'/');
  assert.equal(legacyRedirect(new URL('https://bienamargos.com.ar/producto.php?slug=mate-indio')),'/producto/mate-indio');
  assert.equal(legacyRedirect(new URL('https://bienamargos.com.ar/producto.php?slug=../admin')),'/catalogo');
  assert.equal(legacyRedirect(new URL('https://bienamargos.com.ar/admin')) ,null);
});
test('robots.txt mantiene pública la API de catálogo que necesita Googlebot',async()=>{
  const fs=await import('node:fs/promises');
  const robots=await fs.readFile(new URL('../public/robots.txt',import.meta.url),'utf8');
  assert.match(robots,/Sitemap: https:\/\/bienamargos.com.ar\/sitemap.xml/);
  assert.doesNotMatch(robots,/Disallow:\s*\/api\/\s*$/m);
  assert.match(robots,/Disallow: \/api\/admin\//);
});

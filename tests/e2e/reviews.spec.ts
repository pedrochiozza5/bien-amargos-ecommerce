import { test, expect } from '@playwright/test';
const reviews=Array.from({length:5},(_,i)=>({id:i+1,author:`Cliente de prueba ${i+1}`,location:'Ciudad de prueba',quote:'Texto exclusivo del test automatizado.',rating:4,productName:'Mate de prueba',createdAt:'2026-11-16T15:00:00Z'}));
for(const width of [320,375,390,430,768,1024,1440,1920]){
  test(`Reseñas: carrusel y posición ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:900});
    await page.route('**/api/**',route=>route.fulfill({json:new URL(route.request().url()).pathname==='/api/reviews'?{reviews,total:reviews.length,average:4}:[]}));
    await page.goto('/');
    const section=page.getByRole('region',{name:'Historias de nuestra ronda.'});
    await expect(section).toBeVisible();
    const rail=section.locator('#reviews-rail');
    await expect(rail.locator('article')).toHaveCount(5);
    await expect(section.getByText('Las experiencias de quienes nos eligieron.')).toBeVisible();
    await expect(rail.getByText('Mate de prueba').first()).toBeVisible();
    await expect.poll(()=>rail.evaluate(el=>el.scrollWidth>el.clientWidth)).toBeTruthy();
    await expect.poll(()=>rail.evaluate(el=>el.getBoundingClientRect().right<=document.documentElement.clientWidth+1)).toBeTruthy();
    await expect(section.getByRole('button',{name:'Siguiente reseña'})).toBeEnabled();
    await rail.evaluate(el=>el.scrollBy({left:el.clientWidth,behavior:'instant'}));
    await expect.poll(()=>rail.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  });
}
test('No publica reseñas ficticias cuando la API está vacía',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({json:new URL(route.request().url()).pathname==='/api/reviews'?{reviews:[],total:0,average:0}:[]}));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'¿Quiénes somos?'})).toBeVisible();
  await expect(page.locator('#reviews-rail')).toHaveCount(0);
});

test('Invitación de pedido entregado: preselecciona artículo y envía reseña pendiente', async ({page})=>{
  let submission:any;
  const token='a'.repeat(64);
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/reviews/invitation')return route.fulfill({json:{author:'Cliente QA',canReviewGeneral:true,canReviewProducts:true,orderDate:'2026-11-13T15:00:00Z',items:[{id:42,productName:'Mate de prueba',variantName:'Negro',available:true}]}});
    if(path==='/api/reviews'&&route.request().method()==='POST'){submission=route.request().postDataJSON();return route.fulfill({status:201,json:{ok:true}});}
    return route.fulfill({json:path==='/api/reviews'?{reviews:[],total:0,average:0}:[]});
  });
  await page.goto(`/resenas#${token}`);
  await expect(page.getByLabel('¿Qué querés reseñar?')).toHaveValue('42');
  await page.getByLabel('5 de 5 estrellas',{exact:true}).check();
  await page.getByLabel('Tu comentario').fill('Prueba de formulario, no es una reseña real.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Enviar reseña'}).click();
  await expect(page.getByText('¡Gracias por compartir tu experiencia!')).toBeVisible();
  expect(submission.itemId).toBe(42);expect(submission.token).toBe(token);expect(submission.productId).toBeUndefined();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogImageContext, CATALOG_DESKTOP_DEFAULT, resolveImagePlacement, changeContextPlacement, resetContextPlacement, dragImagePosition, normalizeImageContexts } from '../src/lib/imagePresentation.ts';
import { productMediaItems } from '../src/lib/productMedia.ts';
const square={imageZoom:1.24,imagePositionX:40,imagePositionY:65,imageFit:'contain' as const};
const wide={imageZoom:1.12,imagePositionX:55,imagePositionY:0,imageFit:'cover' as const};
test('legacy square crops stay mobile; desktop defaults to cover without legacy zoom',()=>{
 const source={imageContexts:{catalog:square}};
 assert.deepEqual(resolveImagePlacement(source,'catalog'),square);
 assert.deepEqual(resolveImagePlacement(source,'catalogDesktop'),CATALOG_DESKTOP_DEFAULT);
});
test('desktop settings persist independently across JSON serialization, including position zero',()=>{
 const next=changeContextPlacement({catalog:square},'catalogDesktop',wide);
 const roundTrip=normalizeImageContexts(JSON.stringify(next));
 assert.deepEqual(resolveImagePlacement({imageContexts:roundTrip},'catalogDesktop'),wide);
 assert.deepEqual(resolveImagePlacement({imageContexts:roundTrip},'catalog'),square);
 assert.deepEqual(resetContextPlacement(roundTrip,'catalogDesktop'),{catalog:square});
});
test('desktop cover prevents margins from a zoom below one; contain is available explicitly',()=>{
 assert.equal(resolveImagePlacement({imageContexts:{catalogDesktop:{...wide,imageZoom:.8}}},'catalogDesktop').imageZoom,1);
 assert.equal(resolveImagePlacement({imageContexts:{catalogDesktop:{...wide,imageFit:'contain',imageZoom:.8}}},'catalogDesktop').imageZoom,.8);
});
test('preview formats override actual viewport',()=>{
 assert.equal(catalogImageContext(true,'mobile'),'catalog');
 assert.equal(catalogImageContext(false,'desktop'),'catalogDesktopSquare');
 assert.equal(catalogImageContext(true),'catalogDesktopSquare');assert.equal(catalogImageContext(false),'catalog');
});
test('variant cover and extra photo keep their own wide crops',()=>{
 const product={imageUrl:'/general.webp',imageContexts:{catalog:square}};
 const variant={imageUrl:'/negro.webp',imageContexts:{catalogDesktop:wide},images:[{imageUrl:'/negro-2.webp',imageContexts:{catalogDesktop:{...wide,imagePositionY:100}}}]};
 const photos=productMediaItems(product,variant);
 assert.equal(photos.length,2);assert.deepEqual(resolveImagePlacement(photos[0],'catalogDesktop'),wide);assert.equal(resolveImagePlacement(photos[1],'catalogDesktop').imagePositionY,100);
});
test('drag maps actual image overflow and fitted axis',()=>{
 assert.equal(dragImagePosition(50,50,300,400,1),0);
 assert.equal(dragImagePosition(50,-50,300,400,1),100);
 assert.equal(dragImagePosition(50,50,400,400,1),50);
 assert.equal(dragImagePosition(50,25,400,400,1.25),25);
});

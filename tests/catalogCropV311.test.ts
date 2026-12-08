import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveImagePlacement, changeContextPlacement, resetContextPlacement, normalizeImageContexts, catalogImageContext, CATALOG_DESKTOP_DEFAULT, EDITABLE_IMAGE_CONTEXTS } from '../src/lib/imagePresentation.ts';
import { productMediaItems } from '../src/lib/productMedia.ts';
const mobile={imageZoom:1.24,imagePositionX:40,imagePositionY:65,imageFit:'contain' as const};
const oldWide={imageZoom:1.7,imagePositionX:0,imagePositionY:100,imageFit:'cover' as const};
const square={imageZoom:1.12,imagePositionX:55,imagePositionY:0,imageFit:'cover' as const};
const detail={imageZoom:1.15,imagePositionX:20,imagePositionY:30,imageFit:'contain' as const};
test('desktop square uses mobile saved crop rather than old 4:3',()=>{
 const source={imageContexts:{catalog:mobile,catalogDesktop:oldWide,detailDesktop:detail}};
 assert.deepEqual(resolveImagePlacement(source,'catalogDesktopSquare'),mobile);
 assert.deepEqual(resolveImagePlacement(source,'catalog'),mobile);
 assert.deepEqual(resolveImagePlacement(source,'detailDesktop'),detail);
});
test('square desktop explicit crop wins and survives JSON storage; old 4:3 and mobile retained',()=>{
 const old={catalog:mobile,catalogDesktop:oldWide,detailMobile:detail};
 const next=changeContextPlacement(old,'catalogDesktopSquare',square);
 const stored=normalizeImageContexts(JSON.stringify(next));
 assert.deepEqual(resolveImagePlacement({imageContexts:stored},'catalogDesktopSquare'),square);
 assert.deepEqual(stored.catalogDesktop,oldWide);assert.deepEqual(stored.catalog,mobile);assert.deepEqual(stored.detailMobile,detail);
 assert.deepEqual(resetContextPlacement(stored,'catalogDesktopSquare'),old);
});
test('old wide-only crop is ignored, new square defaults to centered cover',()=>{
 assert.deepEqual(resolveImagePlacement({imageContexts:{catalogDesktop:oldWide}},'catalogDesktopSquare'),CATALOG_DESKTOP_DEFAULT);
 assert.deepEqual(resolveImagePlacement(undefined,'catalogDesktopSquare'),CATALOG_DESKTOP_DEFAULT);
 assert.deepEqual(resolveImagePlacement({imageZoom:1.08,imageFit:'auto'},'catalogDesktopSquare'),CATALOG_DESKTOP_DEFAULT);
});
test('general custom crop remains compatible, mobile is not altered',()=>{
 const source={imageZoom:1.25,imagePositionX:10,imagePositionY:0,imageFit:'auto' as const};
 assert.deepEqual(resolveImagePlacement(source,'catalogDesktopSquare'),source);
 assert.deepEqual(resolveImagePlacement(source,'catalog'),source);
});
test('copy mobile exactly even when deliberately zoomed below 100%',()=>{
 const original={catalog:{...mobile,imageZoom:.82,imageFit:'cover' as const},detailDesktop:detail,catalogDesktop:oldWide};
 const copied=changeContextPlacement(original,'catalogDesktopSquare',resolveImagePlacement({imageContexts:original},'catalog'));
 assert.deepEqual(resolveImagePlacement({imageContexts:copied},'catalogDesktopSquare'),original.catalog);
 assert.deepEqual(copied.detailDesktop,detail);assert.deepEqual(copied.catalogDesktop,oldWide);
});
test('copy to both square cards leaves detail contexts and legacy wide untouched',()=>{
 const original={catalog:mobile,catalogDesktop:oldWide,detailDesktop:detail,detailMobile:detail};
 const next=changeContextPlacement(changeContextPlacement(original,'catalog',square),'catalogDesktopSquare',square);
 assert.deepEqual(next.catalog,next.catalogDesktopSquare);assert.deepEqual(next.detailDesktop,detail);assert.deepEqual(next.detailMobile,detail);assert.deepEqual(next.catalogDesktop,oldWide);
});
test('variant cover and hover image resolve their own square crops independently',()=>{
 const product={imageUrl:'/mate.webp',imageContexts:{catalog:mobile}};
 const variant={imageUrl:'/negro.webp',imageContexts:{catalog:mobile,catalogDesktop:oldWide},images:[{imageUrl:'/otra.webp',imageContexts:{catalogDesktopSquare:square}}]};
 const photos=productMediaItems(product,variant);assert.deepEqual(photos.map(i=>i.imageUrl),['/negro.webp','/otra.webp']);
 assert.deepEqual(resolveImagePlacement(photos[0],'catalogDesktopSquare'),mobile);assert.deepEqual(resolveImagePlacement(photos[1],'catalogDesktopSquare'),square);
});
test('same context used by actual desktop and explicit preview, four UI tabs only',()=>{
 assert.equal(catalogImageContext(true),'catalogDesktopSquare');assert.equal(catalogImageContext(false,'desktop'),'catalogDesktopSquare');
 assert.equal(catalogImageContext(true,'mobile'),'catalog');assert.equal(catalogImageContext(false),'catalog');
 assert.deepEqual([...EDITABLE_IMAGE_CONTEXTS],['catalogDesktopSquare','catalog','detailDesktop','detailMobile']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeContextPlacement, normalizeImageContexts, normalizeImagePlacement,
  resetContextPlacement, resolveImagePlacement, SAFE_IMAGE_PLACEMENT,
} from '../src/lib/imagePresentation.ts';
import { productMediaItems } from '../src/lib/productMedia.ts';

test('legacy catalog crop is preserved while unsafe detail inheritance is prevented',()=>{
  const old={imageZoom:1.34,imagePositionX:41,imagePositionY:69,imageFit:'auto' as const};
  assert.equal(resolveImagePlacement(old,'catalog').imageZoom,1.34);
  assert.deepEqual(resolveImagePlacement(old,'detailDesktop'),SAFE_IMAGE_PLACEMENT);
  assert.deepEqual(resolveImagePlacement(old,'detailMobile'),SAFE_IMAGE_PLACEMENT);
});

test('three image contexts are independent and survive JSON round-trip from MySQL TEXT',()=>{
  const source={imageZoom:1.3,imagePositionX:40,imagePositionY:60,imageFit:'cover' as const};
  const desktop=normalizeImagePlacement({imageZoom:1.12,imageFit:'contain',imagePositionX:60,imagePositionY:45});
  const next=changeContextPlacement(null,'detailDesktop',desktop);
  assert.equal(resolveImagePlacement({...source,imageContexts:JSON.stringify(next)},'detailDesktop').imageZoom,1.12);
  assert.equal(resolveImagePlacement({...source,imageContexts:next},'catalog').imageZoom,1.3);
  assert.equal(resolveImagePlacement({...source,imageContexts:next},'detailMobile').imageZoom,1);
  assert.deepEqual(resetContextPlacement(next,'detailDesktop'),{});
});

test('placement normalization clamps invalid numbers and fit values',()=>{
  const p=normalizeImagePlacement({imageZoom:7,imagePositionX:-12,imagePositionY:300,imageFit:'cover'});
  assert.deepEqual(p,{imageZoom:1.8,imagePositionX:0,imagePositionY:100,imageFit:'cover'});
  assert.deepEqual(normalizeImageContexts('{bad-json'),{});
});

test('per-association gallery metadata is forwarded without mixing variants',()=>{
  const product={imageUrl:'/mate.webp',imageContexts:{catalog:{imageZoom:1.1,imagePositionX:50,imagePositionY:50,imageFit:'contain' as const}}};
  const variant={imageUrl:'/negro.webp',imageContexts:{detailMobile:{imageZoom:1,imagePositionX:55,imagePositionY:48,imageFit:'contain' as const}},images:[{imageUrl:'/negro-lateral.webp',imageContexts:{detailDesktop:{imageZoom:1.2,imagePositionX:50,imagePositionY:50,imageFit:'cover' as const}}}]};
  const images=productMediaItems(product,variant);
  assert.deepEqual(images.map(i=>i.imageUrl),['/negro.webp','/negro-lateral.webp']);
  assert.equal(resolveImagePlacement(images[1],'detailDesktop').imageZoom,1.2);
  assert.equal(resolveImagePlacement(images[0],'detailMobile').imagePositionX,55);
});

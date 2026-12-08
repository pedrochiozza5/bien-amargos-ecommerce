import test from 'node:test';
import assert from 'node:assert/strict';
import { productMediaItems, productMediaUrls } from '../src/lib/productMedia.ts';

test('gallery preserves per-photograph fit, zoom and position',()=>{
  const product={ imageUrl:'/cover.webp',imageZoom:1.3,imagePositionX:35,imagePositionY:65,imageFit:'cover' as const,
    images:[{imageUrl:'/angle.webp',imageFit:'contain' as const,imageZoom:1.12,imagePositionX:20,imagePositionY:44}] };
  const items=productMediaItems(product);
  assert.deepEqual(items.map(i=>i.imageUrl),['/cover.webp','/angle.webp']);
  assert.equal(items[0].imageFit,'cover');
  assert.equal(items[1].imageZoom,1.12);
  assert.equal(items[1].imagePositionX,20);
  assert.equal(items[1].imageFit,'contain');
});
test('variant with own media uses variant placement and never mixes unrelated product photos',()=>{
  const product={imageUrl:'/main.webp',images:[{imageUrl:'/main-angle.webp'}]};
  const variant={imageUrl:'/blue.webp',imageZoom:1.18,imagePositionX:45,imagePositionY:45,imageFit:'cover' as const,images:[{imageUrl:'/blue-side.webp',imageZoom:1.05,imageFit:'contain' as const}]};
  const media=productMediaItems(product,variant);
  assert.deepEqual(media.map(x=>x.imageUrl),['/blue.webp','/blue-side.webp']);
  assert.equal(media[1].imageFit,'contain');
  assert.equal(media[0].imageZoom,1.18);
});
test('variant without photos falls back to generic gallery without discarding metadata',()=>{
  const product={imageUrl:'/main.webp',images:[{imageUrl:'/another.webp',imageFit:'cover' as const}]};
  const variant={imageUrl:null,images:[]};
  assert.deepEqual(productMediaUrls(product,variant),['/main.webp','/another.webp']);
  assert.equal(productMediaItems(product,variant)[1].imageFit,'cover');
});

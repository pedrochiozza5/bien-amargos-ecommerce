import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBannerPayload } from '../src/lib/bannerPayload.ts';
const sample = {
  brandId: '' as const, campaignId: '' as const,
  startsAt: '', endsAt: '', title: '  Promo mate ', imageUrl: ' /uploads/banner.webp ',
  mobileImageUrl: '', objectPositionDesktop: '50% 50%', objectPositionMobile:'50% 50%',
  ctaLabel:'Ver más', href:'/catalogo', sortOrder:10, active:true,
};
test('Ambas marcas se envía como null, nunca como cadena vacía',()=>{
  const result=normalizeBannerPayload(sample);
  assert.equal(result.brandId,null);assert.equal(result.campaignId,null);
});
test('la marca concreta no se modifica',()=>{
  assert.equal(normalizeBannerPayload({...sample,brandId:'amargos' as const}).brandId,'amargos');
  assert.equal(normalizeBannerPayload({...sample,brandId:'enyerbados' as const}).brandId,'enyerbados');
});
test('las fechas opcionales vacías no se envían como cadenas vacías',()=>{
  const result=normalizeBannerPayload(sample);
  assert.equal(result.startsAt,null);assert.equal(result.endsAt,null);
});
test('campaña y fechas configuradas se conservan',()=>{
  const result=normalizeBannerPayload({...sample,campaignId:5,startsAt:'2026-11-26T13:00',endsAt:'2026-12-01T22:00'});
  assert.equal(result.campaignId,5);
  assert.equal(result.startsAt,'2026-11-26T13:00');
  assert.equal(result.endsAt,'2026-12-01T22:00');
});
test('normaliza espacios en título y URL sin cambiar el resto del banner',()=>{
  const result=normalizeBannerPayload(sample);
  assert.equal(result.title,'Promo mate'); assert.equal(result.imageUrl,'/uploads/banner.webp');
  assert.equal(result.sortOrder,10); assert.equal(result.href,'/catalogo');
  assert.equal(result.active,true);
});
test('no muta el borrador usado en la vista previa',()=>{
  const copy=structuredClone(sample);
  normalizeBannerPayload(sample);assert.deepEqual(sample,copy);
});

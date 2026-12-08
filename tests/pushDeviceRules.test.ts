import test from 'node:test';
import assert from 'node:assert/strict';
import {deviceAllowsEvent,defaultDeviceSettings,parseClock,quietDelaySeconds,validTimeZone,localMinuteOfDay} from '../server/lib/pushDeviceRules.js';
test('HH:mm validado estrictamente',()=>{
  assert.equal(parseClock('00:00'),0);assert.equal(parseClock('23:59'),1439);
  for(const bad of ['24:00','2:00','20:60','-1:00','13:6','13:10 '])assert.equal(parseClock(bad),null);
  assert.equal(parseClock(null),null);
});
test('zona horaria real y hora local argentina',()=>{
  assert.equal(validTimeZone('America/Argentina/Buenos_Aires'),true);
  assert.equal(validTimeZone('Not/A_Real_Zone'),false);
  assert.equal(localMinuteOfDay(new Date('2026-12-02T03:00:00Z'),'America/Argentina/Buenos_Aires'),0);
});
test('silencio 22:00 a 08:00 no bloquea avisos fuera del período',()=>{
  const s={quietStart:'22:00',quietEnd:'08:00',timeZone:'America/Argentina/Buenos_Aires'};
  assert.ok(quietDelaySeconds(new Date('2026-12-02T02:00:00Z'),s,'success','order.new')>0); // 23h AR
  assert.ok(quietDelaySeconds(new Date('2026-12-02T09:00:00Z'),s,'info','review.new')>0); // 06h AR
  assert.equal(quietDelaySeconds(new Date('2026-12-02T15:00:00Z'),s,'info','review.new'),0);
  assert.equal(quietDelaySeconds(new Date('2026-12-02T02:00:00Z'),s,'critical','stock.out'),0);
  assert.equal(quietDelaySeconds(new Date('2026-12-02T02:00:00Z'),s,'info','push.test'),0);
});
test('silencio del mismo día y horas iguales',()=>{
  const s={quietStart:'12:00',quietEnd:'13:00',timeZone:'America/Argentina/Buenos_Aires'};
  assert.ok(quietDelaySeconds(new Date('2026-12-02T15:30:00Z'),s,'info','review.new')>0);
  assert.equal(quietDelaySeconds(new Date('2026-12-02T17:00:00Z'),s,'info','review.new'),0);
  assert.equal(quietDelaySeconds(new Date('2026-12-02T15:30:00Z'),{...s,quietEnd:'12:00'},'info','review.new'),0);
});
test('categorías separadas por dispositivo, pruebas no bloqueadas',()=>{
  const s={...defaultDeviceSettings,notifyReviews:false};
  assert.equal(deviceAllowsEvent(s,'order.new'),true);
  assert.equal(deviceAllowsEvent(s,'review.new'),false);
  assert.equal(deviceAllowsEvent({...s,enabled:false},'push.test'),false);
  assert.equal(deviceAllowsEvent(s,'push.test'),true);
  assert.equal(deviceAllowsEvent({...s,notifySystem:false},'system.alert'),false);
});

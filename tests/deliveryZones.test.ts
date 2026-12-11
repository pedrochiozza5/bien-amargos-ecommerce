import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePickupZones, isPickupOnly, validDestination, normalizePostalCode } from '../server/lib/deliveryZones.js';
const dest=(locality:string,postalCode:string,province='Buenos Aires')=>({province,locality,postalCode});
test('default zones are pickup-only regardless of accents, case, or mismatched CP',()=>{
 const zones=parsePickupZones();
 for(const d of [dest('Mar de Ajo','7109'),dest('SAN BERNARDO','B7111AAA'),dest('Costa Azul','7112'),dest('Mar de Ajó','7600')])assert.equal(isPickupOnly(d,zones),true);
});
test('other towns with same CP or name remain eligible',()=>{
 const zones=parsePickupZones();
 assert.equal(isPickupOnly(dest('Aguas Verdes','7112'),zones),false);
 assert.equal(isPickupOnly(dest('San Bernardo','6561','Chaco'),zones),false);
 assert.equal(isPickupOnly(dest('Mar del Plata','7600'),zones),false);
});
test('settings can add or remove restrictions and invalid lines fail',()=>{
 assert.equal(parsePickupZones('').length,0);
 assert.equal(isPickupOnly(dest('Aguas Verdes','7112'),parsePickupZones('Buenos Aires | Aguas Verdes | 7112')),true);
 assert.throws(()=>parsePickupZones('Costa Azul'));
 assert.throws(()=>parsePickupZones('Buenos Aires | Costa Azul | abc'));
});
test('structured destination validates province and CP',()=>{
 assert.equal(validDestination(dest('Costa Azul','B7112XAD')),true);
 assert.equal(validDestination(dest('Costa Azul','abc')),false);
 assert.equal(validDestination(dest('Costa Azul','7112','Otra')),false);
 assert.equal(normalizePostalCode('B7112XAD'),'7112');
});

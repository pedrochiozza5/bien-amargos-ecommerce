import assert from 'node:assert/strict';
import {test} from 'node:test';
import {classifyPoint,findCountry,geographicStats,parseAreas,uniqueArea} from '../server/lib/worldGeography.js';

test('no agrupa países por proximidad ni convierte océanos en países',()=>{
  assert.equal(findCountry(-34.60,-58.38)?.name,'Argentina');
  assert.equal(findCountry(40.42,-3.70)?.name,'España');
  assert.equal(findCountry(-34.85,-56.17)?.name,'Uruguay');
  assert.equal(findCountry(0,-30),null);
});
test('cuenta regiones por país; ignora campos ausentes y ciudades sin nombre',()=>{
  assert.deepEqual(geographicStats([{country:'Argentina',province:'Buenos Aires',city:'Ranchos'},{country:' argentina ',province:'buenos aires',city:'ranchos'},{country:'España',province:'Buenos Aires'},{country:null,province:'Desconocida'}]),{locations:4,cities:1,provinces:2,countries:2});
});
test('polígonos, agujeros y coincidencias ambiguas',()=>{
  const square=[[0,0],[10,0],[10,10],[0,10],[0,0]], hole=[[2,2],[4,2],[4,4],[2,4],[2,2]];
  const a=parseAreas({type:'FeatureCollection',features:[{properties:{shapeName:'Provincia A'},geometry:{type:'Polygon',coordinates:[square,hole]}}]});
  assert.equal(uniqueArea(a,1,1),'Provincia A');assert.equal(uniqueArea(a,3,3),null);assert.equal(uniqueArea([...a,...a],1,1),null);
});
test('clasifica provincias por geometría y no por nombre del punto; datos externos simulados',async()=>{
  const saved=globalThis.fetch;
  const feature=(name:string,x:number,y:number)=>({type:'Feature',properties:{nombre:name},geometry:{type:'Polygon',coordinates:[[[x,y],[x+1,y],[x+1,y+1],[x,y+1],[x,y]]]}});
  const features=[feature('Buenos Aires',-59,-36),feature('Córdoba',-65,-32),...Array.from({length:22},(_,i)=>feature(`Otro ${i}`,i,1))];
  globalThis.fetch=async(input)=>{assert.equal(String(input),'https://apis.datos.gob.ar/georef/api/v2.0/provincias.geojson');return new Response(JSON.stringify({type:'FeatureCollection',features}),{status:200});};
  try{assert.deepEqual(await classifyPoint(-35.5,-58.5),{country:'Argentina',province:'Buenos Aires'});assert.deepEqual(await classifyPoint(-31.5,-64.5),{country:'Argentina',province:'Córdoba'});assert.deepEqual(await classifyPoint(0,-30),{country:null,province:null});}finally{globalThis.fetch=saved;}
});

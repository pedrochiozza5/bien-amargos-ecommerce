import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { googleMyMapsNetworkId, parseKmlPoints } from '../server/lib/kmlImport.ts';

test('KML entregado es un NetworkLink con cero puntos', () => {
  const kml = readFileSync(new URL('./fixtures/materos-networklink.kml', import.meta.url), 'utf8');
  assert.equal(parseKmlPoints(kml).length,0);
  assert.equal(googleMyMapsNetworkId(kml),'1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY');
});
test('KML con dos marcas de lugar, separadas por latitud y longitud', () => {
  const k = `<?xml version="1.0"?><kml><Placemark><name>A</name><Point><coordinates>-58.3,-35.5,0</coordinates></Point></Placemark><Placemark><name>B</name><Point><coordinates>-57.3,-34.5,0</coordinates></Point></Placemark></kml>`;
  const pts = parseKmlPoints(k);
  assert.equal(pts.length,2);
  assert.equal(pts[0].longitude,-58.3);assert.equal(pts[0].latitude,-35.5);
});
test('Ignora rutas, duplicados y rangos inválidos',()=>{
 const k=`<kml><Placemark><name>Ruta</name><LineString><coordinates>-10,10</coordinates></LineString></Placemark><Placemark><name>A</name><Point><coordinates>-58,-35</coordinates></Point></Placemark><Placemark><name>A</name><Point><coordinates>-58,-35</coordinates></Point></Placemark><Placemark><name>C</name><Point><coordinates>200,10</coordinates></Point></Placemark></kml>`;
 assert.equal(parseKmlPoints(k).length,1);
});
test('No acepta enlaces a dominios externos',()=>{
 const k=`<kml><NetworkLink><Link><href>https://example.org/maps/d/kml?mid=1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY</href></Link></NetworkLink></kml>`;
 assert.equal(googleMyMapsNetworkId(k),null);
});

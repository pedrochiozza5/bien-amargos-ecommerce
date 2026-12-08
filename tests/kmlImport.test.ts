import assert from 'node:assert/strict';
import { test } from 'node:test';
import { googleMyMapsNetworkId, parseKmlPoints } from '../server/lib/kmlImport.js';

const header = '<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>';
const footer = '</Document></kml>';

test('KML con enlace de red: extrae sólo el ID, no inventa ubicaciones', () => {
  const kml = `${header}<NetworkLink><name>Materos por el Mundo</name><Link><href><![CDATA[https://www.google.com/maps/d/u/0/kml?forcekml=1&mid=1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY]]></href></Link></NetworkLink>${footer}`;
  assert.equal(googleMyMapsNetworkId(kml), '1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY');
  assert.deepEqual(parseKmlPoints(kml), []);
});

test('KML completo: extrae ubicaciones, nombres y descripciones sanitizadas', () => {
  const kml = `${header}<Placemark><name>Mar del Plata &amp; ronda</name><description><![CDATA[<b>Una ronda</b><br>Argentina]]></description><Point><coordinates>-57.55,-38.00,0</coordinates></Point></Placemark>${footer}`;
  assert.deepEqual(parseKmlPoints(kml), [{name:'Mar del Plata & ronda',description:'Una ronda \nArgentina',latitude:-38,longitude:-57.55}]);
});

test('Importación: ignora polígonos, líneas, coordenadas inválidas y duplicados', () => {
  const kml = `${header}<Placemark><name>Ruta</name><LineString><coordinates>-57,-38 -58,-39</coordinates></LineString></Placemark><Placemark><name>Ronda</name><Point><coordinates>-57,-38</coordinates></Point></Placemark><Placemark><name>Ronda</name><Point><coordinates>-57,-38</coordinates></Point></Placemark><Placemark><name>Fuera</name><Point><coordinates>-201,-38</coordinates></Point></Placemark>${footer}`;
  assert.equal(parseKmlPoints(kml).length,1);
});

test('Importación: rechaza enlaces arbitrarios',()=>{
  const kml = `${header}<NetworkLink><Link><href><![CDATA[https://otro.example.com/maps/d/kml?mid=1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY]]></href></Link></NetworkLink>${footer}`;
  assert.equal(googleMyMapsNetworkId(kml),null);
});

// La validación de escritura en MySQL se verifica durante el despliegue en staging.

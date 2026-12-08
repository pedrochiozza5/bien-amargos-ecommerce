import { worldCountries } from './worldCountries.js';

type Polygons = number[][][][];
type Area = { name: string; polygons: Polygons; bounds: number[] };
export type Geography = { country: string | null; province: string | null };
const names = new Intl.DisplayNames(['es-AR'], {type:'region'});
function bounds(polygons: Polygons): number[] {
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  for(const p of polygons) for(const r of p) for(const [x,y] of r){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);}
  return b;
}
function inRing(x:number,y:number,ring:number[][]):boolean {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i], [c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
export function containsPoint(area:Area,lat:number,lng:number):boolean {
  const [minX,minY,maxX,maxY]=area.bounds;
  return lng>=minX&&lng<=maxX&&lat>=minY&&lat<=maxY&&area.polygons.some(p=>p.length>0&&inRing(lng,lat,p[0])&&!p.slice(1).some(r=>inRing(lng,lat,r)));
}
const countries=worldCountries.map(([iso,code,polygons])=>({iso,code,name:names.of(code)||code,polygons,bounds:bounds(polygons)}));
export function findCountry(lat:number,lng:number){return countries.find(c=>containsPoint(c,lat,lng))||null;}
export function parseAreas(data:any):Area[]{
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw new Error('GeoJSON inválido');
  return data.features.flatMap((f:any)=>{
    const raw=f?.properties?.shapeName||f?.properties?.nombre||f?.properties?.provincia_nombre||f?.properties?.name;
    const g=f?.geometry; const polygons=g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:null;
    if(typeof raw!=='string'||!raw.trim()||!Array.isArray(polygons)||!polygons.length)return [];
    return [{name:raw.trim().slice(0,160),polygons,bounds:bounds(polygons)}];
  });
}
export function uniqueArea(areas:Area[],lat:number,lng:number):string|null{
  const matches=areas.filter(a=>containsPoint(a,lat,lng));return matches.length===1?matches[0].name:null;
}
// Only public boundary files are requested. No customer coordinates leave the server.
const cache=new Map<string,{expires:number;promise:Promise<Area[]>}>();
async function fetchJson(url:string,limit=15*1024*1024):Promise<any>{
  const r=await fetch(url,{signal:AbortSignal.timeout(12_000),headers:{accept:'application/json,application/geo+json,*/*'},redirect:'error'});
  if(!r.ok||!r.body||Number(r.headers.get('content-length')||0)>limit)throw new Error('Límites geográficos no disponibles');
  const reader=r.body.getReader();const chunks:Uint8Array[]=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw new Error('GeoJSON demasiado grande');chunks.push(value);}}
  finally{await reader.cancel().catch(()=>{});}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function safeGithubUrl(raw:string):string{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('URL geográfica inválida');
  // GitHub raw URLs for geoBoundaries are LFS objects; use the direct media host.
  if(u.hostname==='github.com'&&u.pathname.startsWith('/wmgeolab/geoBoundaries/raw/')){
    return 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/'+u.pathname.slice('/wmgeolab/geoBoundaries/raw/'.length);
  }
  if(u.hostname==='raw.githubusercontent.com'&&u.pathname.startsWith('/wmgeolab/geoBoundaries/'))return 'https://media.githubusercontent.com/media'+u.pathname;
  if(u.hostname==='media.githubusercontent.com'&&u.pathname.startsWith('/media/wmgeolab/geoBoundaries/'))return u.href;
  throw new Error('Origen de límites geográficos no permitido');
}
async function loadAreas(iso:string):Promise<Area[]>{
  const now=Date.now();const previous=cache.get(iso);if(previous&&previous.expires>now)return previous.promise;
  const promise=(async()=>{
    if(iso==='ARG'){
      try{const areas=parseAreas(await fetchJson('https://apis.datos.gob.ar/georef/api/v2.0/provincias.geojson'));if(areas.length>=24)return areas;}catch{/* fallback */}
    }
    const meta=await fetchJson(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/ADM1/`,1024*1024);
    return parseAreas(await fetchJson(safeGithubUrl(meta.simplifiedGeometryGeoJSON||meta.gjDownloadURL)));
  })().catch(()=>{const entry=cache.get(iso);if(entry)entry.expires=Date.now()+60_000;return [];});
  if(cache.size>=16&&!cache.has(iso))cache.delete(cache.keys().next().value!);
  cache.set(iso,{expires:now+30*60_000,promise});return promise;
}
export async function classifyPoint(lat:number,lng:number):Promise<Geography>{
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return {country:null,province:null};
  const country=findCountry(lat,lng);
  // More detailed official Argentine polygons can recognize coastal locations missed by the coarse global map.
  if(country?.iso==='ARG'||(!country&&lat>=-56&&lat<=-21&&lng>=-74&&lng<=-53)){
    const province=uniqueArea(await loadAreas('ARG'),lat,lng);
    if(province)return {country:'Argentina',province};
  }
  if(!country)return {country:null,province:null};
  const province=uniqueArea(await loadAreas(country.iso),lat,lng);
  return {country:country.name,province};
}
export async function classifyPoints<T extends {latitude:number;longitude:number}>(points:T[]):Promise<Array<T&Geography>>{
  const output:Array<T&Geography>=[];
  // Bound simultaneous downloads and memory usage. Cache shares a request for each country.
  for(let i=0;i<points.length;i+=8)output.push(...await Promise.all(points.slice(i,i+8).map(async p=>({...p,...await classifyPoint(Number(p.latitude),Number(p.longitude))}))));
  return output;
}
const clean=(x:unknown)=>String(x??'').trim().toLocaleLowerCase('es');
export function geographicStats(rows:Array<{city?:string|null;province?:string|null;country?:string|null}>){
  const cities=new Set<string>(),provinces=new Set<string>(),countries=new Set<string>();
  for(const r of rows){const c=clean(r.country),p=clean(r.province),t=clean(r.city);if(c)countries.add(c);if(c&&p)provinces.add(`${c}|${p}`);if(c&&t)cities.add(`${c}|${p}|${t}`);}
  return {locations:rows.length,cities:cities.size,provinces:provinces.size,countries:countries.size};
}

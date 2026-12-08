import type { FastifyPluginAsync } from 'fastify';
import type { ResultSetHeader } from 'mysql2';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { pool } from '../db.js';
import { canAccessBrand, requirePermission } from '../auth.js';
import { parseKmlPoints, googleMyMapsNetworkId } from '../lib/kmlImport.js';
import { classifyPoints, findCountry, geographicStats } from '../lib/worldGeography.js';

const MAP_ID = '1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY';
const KML_URL = `https://www.google.com/maps/d/kml?mid=${MAP_ID}&forcekml=1`;

const locationSchema = z.object({
  name: z.string().min(1).max(190),
  city: z.string().max(160).nullable().optional(),
  province: z.string().max(160).nullable().optional(),
  country: z.string().max(160).nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().max(4000).nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  brandId: z.enum(['amargos','enyerbados']).nullable().optional(),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999999).default(0),
});

async function auditWorld(request:any,action:string,entityId?:string|number|null,detail?:unknown){
  try{await pool.query('INSERT INTO audit_logs (admin_id,action,entity_type,entity_id,detail_json,ip_address) VALUES (?,?,?,?,?,?)',[request.user?.id||null,action,'matero_location',entityId==null?null:String(entityId),detail?JSON.stringify(detail):null,request.ip||null]);}catch{}
}

const MAX_KML_BYTES = 8 * 1024 * 1024;
const KML_FILE_SCHEMA = z.object({ kml: z.string().min(20).max(MAX_KML_BYTES) });

async function loadMyMapsExport() {
  let response: Response;
  try {
    response = await fetch(KML_URL, {
      headers: { 'user-agent': 'BienAmargos/2.5 KML importer', 'accept': 'application/vnd.google-earth.kml+xml,application/xml,text/xml,*/*' },
      signal: AbortSignal.timeout(20_000),
      redirect: 'follow',
    });
  } catch {
    throw new Error('No se pudo conectar con Google My Maps. Si el mapa es privado o la exportación está bloqueada, descargá un KML completo (sin enlace de red) y subilo al administrador.');
  }
  if (!response.ok) throw new Error(`Google My Maps respondió HTTP ${response.status}. Exportá el mapa completo como KML e importalo desde archivo.`);
  if (Number(response.headers.get('content-length') || '0') > MAX_KML_BYTES) throw new Error('El mapa supera los 8 MB permitidos.');
  const body = await response.text();
  if (body.length > MAX_KML_BYTES) throw new Error('La exportación de Google supera el límite de 8 MB.');
  if (body.startsWith('PK')) throw new Error('Google devolvió un archivo KMZ. En My Maps exportá a KML, sin enlace de red.');
  if (/<(?:!doctype\s+html|html\b)/i.test(body.slice(0, 1000))) throw new Error('Google devolvió una página de acceso en vez de un KML. Compartí el mapa o exportá un KML completo.');
  return body;
}

/**
 * Importación aditiva e idempotente: jamás borra ni modifica los puntos existentes,
 * sus fotografías ni los cambios manuales realizados en el administrador.
 */
async function importMap(uploadedKml?: string) {
  let body = uploadedKml || await loadMyMapsExport();
  let mode: 'archivo_kml' | 'google_my_maps' = uploadedKml ? 'archivo_kml' : 'google_my_maps';
  let points = parseKmlPoints(body);
  if (!points.length && uploadedKml) {
    const linkedMapId = googleMyMapsNetworkId(body);
    if (linkedMapId && linkedMapId !== MAP_ID) throw new Error('Este archivo enlaza a otro mapa de Google. Exportá los puntos completos en KML para importarlos.');
    if (linkedMapId === MAP_ID) {
      body = await loadMyMapsExport();
      points = parseKmlPoints(body);
      mode = 'google_my_maps';
    }
  }
  if (!points.length) throw new Error('No se encontraron puntos con coordenadas. En Google My Maps exportá «Todo el mapa» a KML y desmarcá «Mantener los datos actualizados con un enlace de red».');
  if (points.length > 2000) throw new Error('El archivo contiene más de 2.000 puntos. Dividilo en capas antes de importar.');

  const conn = await pool.getConnection();
  let imported = 0;
  let ignored = 0;
  try {
    await conn.beginTransaction();
    for (const point of points) {
      // Compatible con las huellas creadas por el importador anterior.
      const fingerprint = createHash('sha1').update(`${point.name}|${point.latitude.toFixed(6)}|${point.longitude.toFixed(6)}`).digest('hex');
      const externalId = `placemark-${fingerprint}`;
      const [existing] = await conn.query<any[]>(
        `SELECT id FROM materos_locations WHERE (source='google_my_maps' AND source_external_id=?) OR source_fingerprint=? OR (name=? AND latitude=? AND longitude=?) LIMIT 1`,
        [externalId, fingerprint, point.name, point.latitude, point.longitude],
      );
      if (existing.length) {
        ignored++;
        continue;
      }
      await conn.query(
        `INSERT INTO materos_locations (name,latitude,longitude,description,country,source,source_external_id,source_fingerprint,active,sort_order) VALUES (?,?,?,?,?, 'google_my_maps', ?, ?, 1, ?)`,
        [point.name, point.latitude, point.longitude, point.description, findCountry(point.latitude,point.longitude)?.name||null, externalId, fingerprint, (imported + ignored) * 10],
      );
      imported++;
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
  return { found: points.length, imported, updated: 0, ignored, errors: 0, mapId: MAP_ID, mode };
}

export const worldRoutes:FastifyPluginAsync=async(app)=>{
  app.get('/api/world-maters',async()=>{
    const [locations]=await pool.query<any[]>(`SELECT id,name,city,province,country,latitude,longitude,description,image_url AS imageUrl,brand_id AS brandId,featured,sort_order AS sortOrder FROM materos_locations WHERE active=1 ORDER BY featured DESC,sort_order ASC,id ASC`);
    const safe=locations.map(r=>({...r,latitude:Number(r.latitude),longitude:Number(r.longitude),featured:Boolean(r.featured)}));
    return {locations:safe,stats:geographicStats(safe)};
  });

  app.get('/api/admin/world-maters',{preHandler:requirePermission('materos.manage')},async()=>{
    const [rows]=await pool.query<any[]>(`SELECT id,name,city,province,country,latitude,longitude,description,image_url AS imageUrl,brand_id AS brandId,source,source_external_id AS sourceExternalId,featured,active,sort_order AS sortOrder,created_at AS createdAt,updated_at AS updatedAt FROM materos_locations ORDER BY sort_order,id`);
    return rows.map(r=>({...r,latitude:Number(r.latitude),longitude:Number(r.longitude),featured:Boolean(r.featured),active:Boolean(r.active)}));
  });

  app.post('/api/admin/world-maters/classify', {preHandler:requirePermission('materos.manage'),config:{rateLimit:{max:120,timeWindow:'10 minutes'}}}, async(request,reply)=>{
    const parsed=z.object({ids:z.array(z.number().int().positive()).min(1).max(8)}).safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Seleccioná entre 1 y 8 puntos.'});
    const ids=[...new Set(parsed.data.ids)];
    const [rows]=await pool.query<any[]>(`SELECT id,latitude,longitude,country,province,brand_id AS brandId FROM materos_locations WHERE source='google_my_maps' AND id IN (${ids.map(()=>'?').join(',')})`,ids);
    const allowed=rows.filter(r=>!r.brandId||canAccessBrand(request,r.brandId));
    const classified=await classifyPoints(allowed.map(r=>({id:Number(r.id),brandId:r.brandId as string|null,latitude:Number(r.latitude),longitude:Number(r.longitude),oldCountry:r.country as string|null,oldProvince:r.province as string|null})));
    let updated=0, pending=0, unchanged=0;
    for(const r of classified){
      // No inventar etiquetas; conservar datos no confirmados. Si cambia país, no arrastrar la antigua provincia.
      if(!r.country||!r.province){
        if(r.country&&!r.oldCountry&&!r.oldProvince){
          const [result]=await pool.query<ResultSetHeader>(`UPDATE materos_locations SET country=? WHERE id=? AND source='google_my_maps' AND latitude=? AND longitude=? AND country <=> ? AND province <=> ? AND brand_id <=> ?`,[r.country,r.id,r.latitude,r.longitude,r.oldCountry,r.oldProvince,r.brandId]);
          if(result.affectedRows)updated++;
        }
        pending++;continue;
      }
      if(r.country===r.oldCountry&&r.province===r.oldProvince){unchanged++;continue;}
      const [result]=await pool.query<ResultSetHeader>(`UPDATE materos_locations SET country=?,province=? WHERE id=? AND source='google_my_maps' AND latitude=? AND longitude=? AND country <=> ? AND province <=> ? AND brand_id <=> ?`,[r.country,r.province,r.id,r.latitude,r.longitude,r.oldCountry,r.oldProvince,r.brandId]);
      if(result.affectedRows)updated++;else pending++;
    }
    await auditWorld(request,'world_mater.classify',null,{updated,pending,unchanged});
    return {updated,pending,unchanged,skipped:ids.length-allowed.length};
  });

  app.get('/api/admin/world-maters/geocode',{preHandler:requirePermission('materos.manage'),config:{rateLimit:{max:20,timeWindow:'1 minute'}}},async(request,reply)=>{
    const query=String((request.query as any).q||'').trim(); if(query.length<3)return reply.code(400).send({error:'Escribí al menos 3 caracteres.'});
    try{
      const url=`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`;
      const response=await fetch(url,{headers:{'user-agent':'BienAmargos/8.0 (admin geocoder)'}}); if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const data:any[]=await response.json(); return data.map(x=>({name:x.display_name,latitude:Number(x.lat),longitude:Number(x.lon),type:x.type||null})).filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude));
    }catch{return reply.code(502).send({error:'No se pudo consultar el geocodificador ahora.'});}
  });

  app.post('/api/admin/world-maters',{preHandler:requirePermission('materos.manage')},async(request,reply)=>{
    const parsed=locationSchema.safeParse(request.body); if(!parsed.success)return reply.code(400).send({error:'Ubicación inválida.'}); const x=parsed.data;
    if(x.brandId&&!canAccessBrand(request,x.brandId))return reply.code(403).send({error:'Sin acceso a esta marca.'});
    const fingerprint=createHash('sha1').update(`${x.name}|${x.latitude.toFixed(6)}|${x.longitude.toFixed(6)}|admin`).digest('hex');
    const [r]=await pool.query<ResultSetHeader>(`INSERT INTO materos_locations (name,city,province,country,latitude,longitude,description,image_url,brand_id,source,source_fingerprint,featured,active,sort_order) VALUES (?,?,?,?,?,?,?,?,?,'admin',?,?,?,?)`,[x.name,x.city||null,x.province||null,x.country||null,x.latitude,x.longitude,x.description||null,x.imageUrl||null,x.brandId||null,fingerprint,x.featured?1:0,x.active?1:0,x.sortOrder]);
    await auditWorld(request,'world_mater.create',r.insertId,{name:x.name}); return reply.code(201).send({ok:true,id:Number(r.insertId)});
  });
  app.put('/api/admin/world-maters/:id',{preHandler:requirePermission('materos.manage')},async(request,reply)=>{
    const id=Number((request.params as any).id); const parsed=locationSchema.safeParse(request.body); if(!parsed.success)return reply.code(400).send({error:'Ubicación inválida.'}); const x=parsed.data;
    const [old]=await pool.query<any[]>('SELECT brand_id AS brandId FROM materos_locations WHERE id=? LIMIT 1',[id]); if(!old.length)return reply.code(404).send({error:'Ubicación inexistente.'});
    if((old[0].brandId&&!canAccessBrand(request,old[0].brandId))||(x.brandId&&!canAccessBrand(request,x.brandId)))return reply.code(403).send({error:'Sin acceso a esta marca.'});
    await pool.query(`UPDATE materos_locations SET name=?,city=?,province=?,country=?,latitude=?,longitude=?,description=?,image_url=?,brand_id=?,featured=?,active=?,sort_order=? WHERE id=?`,[x.name,x.city||null,x.province||null,x.country||null,x.latitude,x.longitude,x.description||null,x.imageUrl||null,x.brandId||null,x.featured?1:0,x.active?1:0,x.sortOrder,id]);
    await auditWorld(request,'world_mater.update',id,{name:x.name}); return {ok:true};
  });
  app.delete('/api/admin/world-maters/:id',{preHandler:requirePermission('materos.manage')},async(request)=>{const id=Number((request.params as any).id);await pool.query('DELETE FROM materos_locations WHERE id=?',[id]);await auditWorld(request,'world_mater.delete',id);return{ok:true};});
  app.post('/api/admin/world-maters/import',{preHandler:requirePermission('materos.manage'),config:{rateLimit:{max:3,timeWindow:'10 minutes'}}},async(request,reply)=>{
    try { const result=await importMap();await auditWorld(request,'world_mater.import',null,result);return result; }
    catch(error:any){ return reply.code(502).send({error:error.message||'No se pudo importar el mapa.'}); }
  });
  app.post('/api/admin/world-maters/import-kml',{
    preHandler:requirePermission('materos.manage'),
    bodyLimit: MAX_KML_BYTES + 1024,
    config:{rateLimit:{max:3,timeWindow:'10 minutes'}},
  },async(request,reply)=>{
    const parsed=KML_FILE_SCHEMA.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Archivo KML inválido o demasiado grande (máximo 8 MB).'});
    try {
      const result=await importMap(parsed.data.kml);
      await auditWorld(request,'world_mater.import_file',null,result);
      return result;
    } catch(error:any) {
      return reply.code(422).send({error:error.message||'No se pudo importar el archivo KML.'});
    }
  });
};

export { importMap, MAP_ID, KML_URL };

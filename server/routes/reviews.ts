import { recordNotification } from '../lib/notificationEvents.js';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import type { ResultSetHeader } from 'mysql2';
import { z } from 'zod';
import { pool } from '../db.js';
import { requirePermission, canAccessBrand, hasPermission } from '../auth.js';
import { createReviewInvitation, tokenHash, reviewKey } from '../lib/reviewInvitations.js';
import { validInvite, canReviewProducts } from '../lib/reviewRules.js';
const idSchema=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const tokenSchema=z.string().regex(/^[a-f0-9]{64}$/);
const states=z.enum(['pending','published','hidden','rejected']);
const publicReviewSchema=z.object({author:z.string().trim().min(1).max(120),location:z.string().trim().max(160).default(''),quote:z.string().trim().min(1).max(1200),rating:z.number().int().min(1).max(5),consent:z.literal(true),website:z.string().max(200).default(''),productId:idSchema.optional(),variantId:idSchema.optional(),itemId:idSchema.optional(),token:tokenSchema.optional()}).strict();
const baseColumns='r.id,r.author,r.location,r.quote,r.rating,r.product_name AS productName,r.variant_name AS variantName,r.created_at AS createdAt,r.published_at AS publishedAt, p.slug AS productSlug';
const join=' LEFT JOIN products p ON p.id=r.product_id AND p.active=1 ';
function missing(error:unknown){return ['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR'].includes((error as {code?:string})?.code||'');}
async function authorize(request:FastifyRequest,reply:FastifyReply){await requirePermission('content.manage')(request,reply);if(!reply.sent&&!canAccessBrand(request,'amargos'))return reply.code(403).send({error:'No tenés acceso a Bien Amargos.'});}
async function audit(request:FastifyRequest,action:string,id:number){try{await pool.query('INSERT INTO audit_logs (admin_id,action,entity_type,entity_id,ip_address) VALUES (?,?,?,?,?)',[request.user.id,action,'review',String(id),request.ip]);}catch(error){request.log.warn({err:error},'No se pudo registrar auditoría de reseña');}}
const itemSQL=`SELECT id,sku,product_id AS productId,variant_id AS variantId,product_name AS productName,CONCAT_WS(' · ',variant_name,variant_value) AS variantName,brand_id AS brandId FROM order_items WHERE order_id=? ORDER BY id`;
const inviteSQL=`SELECT i.order_id AS orderId,i.purpose,o.status,o.customer_name AS customerName,o.created_at AS orderDate FROM review_invitations i JOIN orders o ON o.id=i.order_id WHERE i.token_hash=? AND i.expires_at>NOW()`;
export const reviewRoutes:FastifyPluginAsync=async app=>{
  app.get('/api/reviews',async(request,reply)=>{
    reply.header('Cache-Control','no-store');const parsed=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0)}).safeParse(request.query);if(!parsed.success)return reply.code(400).send({error:'Página inválida.'});
    try{const [rows]=await pool.query<any[]>(`SELECT ${baseColumns} FROM community_reviews r ${join} WHERE r.active=1 AND r.status='published' ORDER BY r.sort_order,r.id DESC LIMIT 24 OFFSET ?`,[parsed.data.offset]);const [[stats]]=await pool.query<any[]>("SELECT COUNT(*) AS total, AVG(rating) AS average FROM community_reviews WHERE active=1 AND status='published'");return {reviews:rows,total:Number(stats.total),average:Number(stats.average||0)};}catch(error){if(missing(error)){try{const [rows]=await pool.query<any[]>('SELECT id,author,location,quote,rating,created_at AS createdAt FROM community_reviews WHERE active=1 ORDER BY sort_order,id DESC LIMIT 24 OFFSET ?',[parsed.data.offset]);const [[stats]]=await pool.query<any[]>('SELECT COUNT(*) AS total,AVG(rating) AS average FROM community_reviews WHERE active=1');return {reviews:rows,total:Number(stats.total),average:Number(stats.average||0)};}catch(fallback){if(missing(fallback))return {reviews:[],total:0,average:0};throw fallback;}}throw error;}
  });
  app.get('/api/reviews/products',async(request,reply)=>{const term=z.string().trim().max(100).safeParse((request.query as any).q||'');if(!term.success)return reply.code(400).send({error:'Búsqueda inválida.'});const [rows]=await pool.query<any[]>(`SELECT id,name FROM products WHERE active=1 AND name LIKE ? ORDER BY name LIMIT 60`,[`%${term.data}%`]);return rows;});
  app.get('/api/reviews/products/:id/variants',async(request,reply)=>{const id=idSchema.safeParse((request.params as any).id);if(!id.success)return reply.code(400).send({error:'Producto inválido.'});const [rows]=await pool.query<any[]>("SELECT v.id,CONCAT_WS(' · ',v.name,v.value) AS name FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.product_id=? AND v.active=1 AND v.archived=0 AND p.active=1 ORDER BY v.id",[id.data]);return rows;});
  app.post('/api/reviews/invitation',{config:{rateLimit:{max:30,timeWindow:'10 minutes'}}},async(request,reply)=>{
    reply.header('Cache-Control','no-store');const parsed=z.object({token:tokenSchema}).safeParse(request.body);if(!parsed.success)return reply.code(400).send({error:'Enlace inválido.'});
    const [[invite]]=await pool.query<any[]>(inviteSQL,[tokenHash(parsed.data.token)]);if(!validInvite(invite))return reply.code(404).send({error:'Este enlace venció o ya no está disponible.'});
    const [items]=await pool.query<any[]>(itemSQL,[invite.orderId]);const [used]=await pool.query<any[]>('SELECT review_key AS reviewKey FROM community_reviews WHERE order_id=?',[invite.orderId]);const keys=new Set(used.map(x=>x.reviewKey));
    const productReviewAllowed=canReviewProducts(invite);
    return {author:String(invite.customerName||'').split(/\s+/)[0].slice(0,120),canReviewGeneral:!keys.has('general'),canReviewProducts:productReviewAllowed,orderDate:invite.orderDate,items:items.map(x=>({id:Number(x.id),productName:x.productName,variantName:x.variantName,available:!keys.has(reviewKey(x))&&productReviewAllowed}))};
  });
  app.post('/api/reviews',{bodyLimit:16*1024,config:{rateLimit:{max:5,timeWindow:'10 minutes'}}},async(request,reply)=>{
    reply.header('Cache-Control','no-store');const origin=request.headers.origin;if(process.env.NODE_ENV==='production'&&origin){let expected='https://bienamargos.com.ar';try{expected=new URL(process.env.PUBLIC_URL||expected).origin;}catch{}if(origin!==expected)return reply.code(403).send({error:'Origen no autorizado.'});}
    const parsed=publicReviewSchema.safeParse(request.body);if(!parsed.success||parsed.data.website.trim())return reply.code(400).send({error:'Revisá los campos y la autorización de publicación.'});const r=parsed.data;
    const conn=await pool.getConnection();try{await conn.beginTransaction();let orderId:number|null=null;let item:any=null;let key:string|null=null;let source='general';
      if(r.token){const [[invite]]=await conn.query<any[]>(inviteSQL+' FOR UPDATE',[tokenHash(r.token)]);if(!validInvite(invite)){await conn.rollback();return reply.code(404).send({error:'Enlace vencido o inválido.'});}orderId=Number(invite.orderId);source=invite.purpose; if(r.productId||r.variantId){await conn.rollback();return reply.code(400).send({error:'Seleccioná un producto del pedido.'});}if(r.itemId){if(!canReviewProducts(invite)){await conn.rollback();return reply.code(400).send({error:'Podés valorar el producto cuando recibas el pedido.'});}const [items]=await conn.query<any[]>(itemSQL,[orderId]);item=items.find(x=>Number(x.id)===r.itemId);if(!item){await conn.rollback();return reply.code(400).send({error:'El producto no pertenece al pedido.'});}}key=reviewKey(item);
      }else{if(r.itemId||r.variantId&&!r.productId){await conn.rollback();return reply.code(400).send({error:'Producto inválido.'});}if(r.productId){const [[product]]=await conn.query<any[]>('SELECT id AS productId,name AS productName FROM products WHERE id=? AND active=1',[r.productId]);if(!product){await conn.rollback();return reply.code(400).send({error:'Producto no disponible.'});}item=product;if(r.variantId){const [[variant]]=await conn.query<any[]>("SELECT id AS variantId,CONCAT_WS(' · ',name,value) AS variantName FROM product_variants WHERE id=? AND product_id=? AND active=1 AND archived=0",[r.variantId,r.productId]);if(!variant){await conn.rollback();return reply.code(400).send({error:'Variante inválida.'});}Object.assign(item,variant);}}const [existing]=await conn.query<any[]>('SELECT id FROM community_reviews WHERE author=? AND location=? AND quote=? AND rating=? AND product_id <=> ? AND created_at>=NOW()-INTERVAL 1 DAY LIMIT 1',[r.author,r.location,r.quote,r.rating,r.productId||null]);if(existing.length){await conn.rollback();return reply.code(409).send({error:'Ya enviaste esta misma reseña.'});}}
      const submissionHash=orderId===null?tokenHash(JSON.stringify([new Date().toISOString().slice(0,10),r.author.toLocaleLowerCase('es-AR'),r.location.toLocaleLowerCase('es-AR'),r.quote,r.rating,r.productId||null,r.variantId||null])):null;
      const [created]=await conn.execute<ResultSetHeader>('INSERT INTO community_reviews (author,location,quote,rating,product_id,product_name,variant_id,variant_name,order_id,review_key,source,submission_hash,status,active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,\'pending\',0)',[r.author,r.location,r.quote,r.rating,item?.productId||null,item?.productName||null,item?.variantId||null,item?.variantName||null,orderId,key,source,submissionHash]);
      await recordNotification(conn,{type:'review.new',severity:'info',brandId:'amargos',title:'Nueva reseña pendiente',
        body:`${r.author.slice(0,60)} dejó una valoración de ${r.rating}/5${item?.productName?' sobre '+item.productName:''}. Revisá antes de publicar.`,
        href:'/admin/resenas',dedupeKey:`review:${Number(created.insertId)}`,entityType:'review',entityId:Number(created.insertId)},request.log);
      await conn.commit();return reply.code(201).send({ok:true});
    }catch(error){await conn.rollback();if((error as any)?.code==='ER_DUP_ENTRY')return reply.code(409).send({error:'Ya dejaste una reseña para esta experiencia o producto.'});if(missing(error))return reply.code(503).send({error:'Las reseñas no están disponibles por el momento.'});throw error;}finally{conn.release();}
  });
  app.get('/api/admin/reviews/count',{preHandler:authorize},async()=>{try{const [[r]]=await pool.query<any[]>("SELECT COUNT(*) AS total FROM community_reviews WHERE status='pending'");return {total:Number(r.total)};}catch(error){if(missing(error))return {total:0};throw error;}});
  app.get('/api/admin/reviews',{preHandler:authorize},async(request,reply)=>{try{const scope=request.user.brandScope||null;const [rows]=await pool.query<any[]>(`SELECT ${baseColumns},r.sort_order AS sortOrder,r.active,r.status,r.source,o.id AS orderId,r.product_id AS productId,o.code AS orderCode,o.created_at AS orderDate FROM community_reviews r ${join} LEFT JOIN orders o ON o.id=r.order_id AND ?=1 AND (? IS NULL OR EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.brand_id=?)) ORDER BY r.sort_order,r.id DESC`,[hasPermission(request,'orders.view')?1:0,scope,scope]);return rows.map(r=>({...r,active:Boolean(r.active)}));}catch(error){if(missing(error))return reply.code(503).send({error:'Aplicá la migración V3.0.7 de reseñas.'});throw error;}});
  app.put('/api/admin/reviews/:id',{preHandler:authorize},async(request,reply)=>{
    const id=idSchema.safeParse((request.params as any).id);
    const parsed=z.object({status:states,sortOrder:z.number().int().min(0).max(999999)}).strict().safeParse(request.body);
    if(!id.success||!parsed.success)return reply.code(400).send({error:'Estado u orden inválido.'});
    const r=parsed.data;
    // Select a fixed statement instead of binding a parameter inside a CASE expression.
    // Keep publication date on first publication; never rewrite the customer's opinion.
    const sql=r.status==='published'
      ? "UPDATE community_reviews SET sort_order=?,status='published',active=1,published_at=COALESCE(published_at,CURRENT_TIMESTAMP) WHERE id=?"
      : 'UPDATE community_reviews SET sort_order=?,status=?,active=0 WHERE id=?';
    const params=r.status==='published'?[r.sortOrder,id.data]:[r.sortOrder,r.status,id.data];
    try{
      const [result]=await pool.query<ResultSetHeader>(sql,params);
      if(!result.affectedRows){
        const [existing]=await pool.query<any[]>('SELECT id FROM community_reviews WHERE id=?',[id.data]);
        if(!existing.length)return reply.code(404).send({error:'Reseña inexistente.'});
      }
    }catch(error){
      const code=(error as {code?:string})?.code||'UNKNOWN';
      request.log.error({err:error,reviewId:id.data,requestedStatus:r.status,dbCode:code},'Error al moderar reseña');
      if(missing(error))return reply.code(503).send({error:'Falta completar la migración SQL V3.0.7 de reseñas.'});
      return reply.code(500).send({error:'No se pudo guardar el estado de la reseña. Revisá el registro del servidor (código '+(/^[A-Z0-9_]+$/.test(code)?code:'UNKNOWN')+').'});
    }
    await audit(request,'review.update',id.data);
    return {ok:true};
  });
  app.delete('/api/admin/reviews/:id',{preHandler:authorize},async(request,reply)=>{const id=idSchema.safeParse((request.params as any).id);if(!id.success)return reply.code(400).send({error:'Reseña inválida.'});const [result]=await pool.execute<ResultSetHeader>('DELETE FROM community_reviews WHERE id=?',[id.data]);if(!result.affectedRows)return reply.code(404).send({error:'Reseña inexistente.'});await audit(request,'review.delete',id.data);return {ok:true};});
  app.post('/api/admin/orders/:id/review-invitation',{preHandler:requirePermission('orders.update_status'),config:{rateLimit:{max:15,timeWindow:'10 minutes'}}},async(request,reply)=>{reply.header('Cache-Control','no-store');const id=idSchema.safeParse((request.params as any).id);if(!id.success)return reply.code(400).send({error:'Pedido inválido.'});const [[order]]=await pool.query<any[]>('SELECT status,customer_phone AS phone FROM orders WHERE id=?',[id.data]);const [items]=await pool.query<any[]>(itemSQL,[id.data]);if(!order||!items.length)return reply.code(404).send({error:'Pedido inexistente.'});if(items.some(x=>!canAccessBrand(request,x.brandId)))return reply.code(403).send({error:'No tenés permiso para operar este pedido.'});if(order.status!=='completed')return reply.code(409).send({error:'El pedido debe estar entregado.'});const phone=String(order.phone||'').replace(/\D/g,'');if(phone.length<8||phone.length>15)return reply.code(400).send({error:'Teléfono inválido.'});const token=await createReviewInvitation(id.data,'delivery');let base='https://bienamargos.com.ar';try{base=new URL(process.env.PUBLIC_URL||base).origin;}catch{}const url=`${base}/resenas#${token}`;return {url,whatsappUrl:`https://wa.me/${phone}?text=${encodeURIComponent('¡Hola! ¿Cómo fue tu experiencia con tu pedido? Nos encantaría conocer tu opinión: '+url+' ¡Gracias por ser parte de nuestra ronda!')}`};});
};

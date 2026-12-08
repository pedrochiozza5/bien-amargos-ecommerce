import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { pool } from '../db.js';
import { requirePermission, effectiveBrand, hasPermission } from '../auth.js';
import { notificationAllowedForAdmin, notificationCategory, permissionForNotification } from '../lib/notificationEvents.js';
import { endpointHash, publicVapidKey, pushConfigured, verifySubscription } from '../lib/webPush.js';

const preferenceSchema=z.object({notifyOrders:z.boolean(),notifyReviews:z.boolean(),notifyStock:z.boolean(),notifySystem:z.boolean(),browserToasts:z.boolean(),pushEnabled:z.boolean()}).strict();
const subscriptionSchema=z.object({endpoint:z.string().url().max(2048),keys:z.object({p256dh:z.string().max(255),auth:z.string().max(255)}).strict(),deviceLabel:z.string().max(120).optional()}).strict();
const paramId=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const defaults={notifyOrders:true,notifyReviews:true,notifyStock:true,notifySystem:true,browserToasts:true,pushEnabled:true};

async function preferences(adminId:number){
  const [rows]=await pool.query<any[]>('SELECT notify_orders notifyOrders,notify_reviews notifyReviews,notify_stock notifyStock,notify_system notifySystem,browser_toasts browserToasts,push_enabled pushEnabled FROM admin_notification_preferences WHERE admin_id=? LIMIT 1',[adminId]);
  if(!rows.length)return defaults;
  const r=rows[0];return {notifyOrders:Boolean(r.notifyOrders),notifyReviews:Boolean(r.notifyReviews),notifyStock:Boolean(r.notifyStock),notifySystem:Boolean(r.notifySystem),browserToasts:Boolean(r.browserToasts),pushEnabled:Boolean(r.pushEnabled)};
}

function visibleEventSQL(request:FastifyRequest, brand:string|null) {
  const scoped=effectiveBrand(request,brand);
  if(scoped==='__forbidden__')return null;
  const cond:string[]=['(e.target_admin_id IS NULL OR e.target_admin_id=?)'];const args:any[]=[request.user.id];
  if(scoped){cond.push('e.brand_id=?');args.push(scoped);}
  if(request.user.brandScope==='enyerbados'||!hasPermission(request,'content.manage'))cond.push("e.event_type NOT LIKE 'review.%'");
  if(!hasPermission(request,'orders.view'))cond.push("e.event_type NOT LIKE 'order.%'");
  if(!hasPermission(request,'inventory.view'))cond.push("e.event_type NOT LIKE 'stock.%'");
  if(request.user.role!=='superadmin')cond.push("e.event_type NOT LIKE 'system.%'");
  return {where:cond.join(' AND '),args};
}

export const notificationCenterRoutes:FastifyPluginAsync=async app=>{
  app.get('/api/admin/notification-center',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const query=z.object({brand:z.enum(['amargos','enyerbados']).optional(),cursor:z.coerce.number().int().positive().optional(),limit:z.coerce.number().int().min(1).max(100).default(30),state:z.enum(['all','unread','archived']).default('all')}).safeParse(request.query);
    if(!query.success)return reply.code(400).send({error:'Filtro de notificaciones inválido.'});
    const prefs=await preferences(request.user.id),visibility=visibleEventSQL(request,query.data.brand||null);
    if(!visibility)return reply.code(403).send({error:'Sin acceso a la marca.'});
    const stateClause=query.data.state==='unread'?'AND r.read_at IS NULL AND r.archived_at IS NULL':query.data.state==='archived'?'AND r.archived_at IS NOT NULL':'AND r.archived_at IS NULL';
    const cursorClause=query.data.cursor?'AND e.id<?':'';
    const values=[request.user.id,...visibility.args,...(query.data.cursor?[query.data.cursor]:[]),query.data.limit+1];
    const [rows]=await pool.query<any[]>(`SELECT e.id,e.event_type AS eventType,e.severity,e.brand_id AS brandId,e.title,e.body,e.href,e.entity_id AS entityId,e.created_at AS createdAt,r.read_at AS readAt,r.archived_at AS archivedAt
      FROM admin_notification_events e LEFT JOIN admin_notification_receipts r ON r.notification_id=e.id AND r.admin_id=?
      WHERE ${visibility.where} ${stateClause} ${cursorClause} ORDER BY e.id DESC LIMIT ?`,values);
    const [counts]=await pool.query<any[]>(`SELECT COUNT(*) total FROM admin_notification_events e
      LEFT JOIN admin_notification_receipts r ON r.notification_id=e.id AND r.admin_id=?
      WHERE ${visibility.where} AND r.read_at IS NULL AND r.archived_at IS NULL`,[request.user.id,...visibility.args]);
    const items=rows.slice(0,query.data.limit);
    return {items,unread:Number(counts[0]?.total||0),nextCursor:rows.length>query.data.limit?Number(items[items.length-1].id):null,preferences:prefs};
  });

  app.get('/api/admin/notification-center/preferences',{preHandler:requirePermission('dashboard.view')},async(request)=>preferences(request.user.id));
  app.put('/api/admin/notification-center/preferences',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const r=preferenceSchema.safeParse(request.body);if(!r.success)return reply.code(400).send({error:'Preferencias inválidas.'});
    const p=r.data,previous=await preferences(request.user.id);
    const changedPushRouting=(['notifyOrders','notifyReviews','notifyStock','notifySystem','pushEnabled'] as const)
      .some(key=>p[key]!==previous[key]);
    const conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      await conn.query(`INSERT INTO admin_notification_preferences(admin_id,notify_orders,notify_reviews,notify_stock,notify_system,browser_toasts,push_enabled)
        VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE notify_orders=VALUES(notify_orders),notify_reviews=VALUES(notify_reviews),notify_stock=VALUES(notify_stock),notify_system=VALUES(notify_system),browser_toasts=VALUES(browser_toasts),push_enabled=VALUES(push_enabled)`,
        [request.user.id,+p.notifyOrders,+p.notifyReviews,+p.notifyStock,+p.notifySystem,+p.browserToasts,+p.pushEnabled]);
      if(changedPushRouting){
        // No replay of events created while Push or a category was switched off.
        await conn.query(`INSERT INTO admin_push_device_settings(subscription_id,activated_at)
          SELECT id,NOW() FROM admin_push_subscriptions WHERE admin_id=?
          ON DUPLICATE KEY UPDATE activated_at=NOW()`,[request.user.id]);
        await conn.query(`UPDATE admin_push_deliveries d JOIN admin_push_subscriptions s ON s.id=d.subscription_id
          SET d.state='dead',d.last_error='Preferencias globales actualizadas'
          WHERE s.admin_id=? AND d.state IN ('pending','retry')`,[request.user.id]);
      }
      await conn.commit();
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
    return {ok:true,preferences:p};
  });

  // Read and archive are per-user, scoped and permission-checked.
  async function mutateReceipt(request:FastifyRequest,reply:any,archive:boolean){
    const id=paramId.safeParse((request.params as any).id);if(!id.success)return reply.code(400).send({error:'Aviso inválido.'});
    const [[event]]=await pool.query<any[]>('SELECT event_type eventType,brand_id brandId,target_admin_id targetAdminId FROM admin_notification_events WHERE id=? LIMIT 1',[id.data]);
    if(!event)return reply.code(404).send({error:'Aviso inexistente.'});
    if((event.targetAdminId!=null&&Number(event.targetAdminId)!==request.user.id)||!notificationAllowedForAdmin(event,request.user,defaults)||!hasPermission(request,permissionForNotification(event.eventType) as any))return reply.code(403).send({error:'Sin acceso a este aviso.'});
    await pool.query(`INSERT INTO admin_notification_receipts (admin_id,notification_id,read_at,archived_at) VALUES (?,?,NOW(),${archive?'NOW()':'NULL'})
      ON DUPLICATE KEY UPDATE read_at=COALESCE(read_at,NOW())${archive?',archived_at=NOW()':''}`,[request.user.id,id.data]);
    return {ok:true};
  }
  app.patch('/api/admin/notification-center/:id/read',{preHandler:requirePermission('dashboard.view')},async(req,rep)=>mutateReceipt(req,rep,false));
  app.patch('/api/admin/notification-center/:id/archive',{preHandler:requirePermission('dashboard.view')},async(req,rep)=>mutateReceipt(req,rep,true));
  app.post('/api/admin/notification-center/read-all',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const query=z.object({brand:z.enum(['amargos','enyerbados']).optional()}).safeParse(request.query);
    if(!query.success)return reply.code(400).send({error:'Marca inválida.'});
    const visibility=visibleEventSQL(request,query.data.brand||null);
    if(!visibility)return reply.code(403).send({error:'Sin acceso a la marca.'});
    await pool.query(`INSERT INTO admin_notification_receipts(admin_id,notification_id,read_at)
      SELECT ?,e.id,NOW() FROM admin_notification_events e WHERE ${visibility.where}
      ON DUPLICATE KEY UPDATE read_at=COALESCE(read_at,NOW())`,[request.user.id,...visibility.args]);
    return {ok:true};
  });

  app.get('/api/admin/push/config',{preHandler:requirePermission('dashboard.view')},async(request)=>{
    const [[row]]=await pool.query<any[]>('SELECT COUNT(*) total FROM admin_push_subscriptions WHERE admin_id=?',[request.user.id]);
    return {enabled:pushConfigured(),publicKey:pushConfigured()?publicVapidKey():'',devices:Number(row?.total||0)};
  });
  app.post('/api/admin/push/subscribe',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    if(!pushConfigured())return reply.code(503).send({error:'El servidor todavía no tiene configuradas las claves VAPID.'});
    const parsed=subscriptionSchema.safeParse(request.body);
    if(!parsed.success||!verifySubscription(parsed.data))return reply.code(400).send({error:'Suscripción push inválida o proveedor no compatible.'});
    const s=parsed.data,hash=endpointHash(s.endpoint),conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [[prior]]=await conn.query<any[]>('SELECT id,admin_id AS adminId FROM admin_push_subscriptions WHERE endpoint_hash=? LIMIT 1 FOR UPDATE',[hash]);
      let subscriptionId:number;
      if(prior){
        subscriptionId=Number(prior.id);
        if(Number(prior.adminId)!==request.user.id){
          // A shared browser changed accounts: old deliveries must never reach its new owner.
          await conn.query('DELETE FROM admin_push_deliveries WHERE subscription_id=?',[subscriptionId]);
          await conn.query('DELETE FROM admin_push_device_settings WHERE subscription_id=?',[subscriptionId]);
          await conn.query(`UPDATE admin_push_subscriptions SET admin_id=?,p256dh=?,auth_secret=?,device_label=?,created_at=NOW(),updated_at=NOW() WHERE id=?`,
            [request.user.id,s.keys.p256dh,s.keys.auth,(s.deviceLabel||'Navegador').slice(0,120),subscriptionId]);
        }else{
          await conn.query('UPDATE admin_push_subscriptions SET p256dh=?,auth_secret=?,updated_at=NOW() WHERE id=? AND admin_id=?',
            [s.keys.p256dh,s.keys.auth,subscriptionId,request.user.id]);
        }
      }else{
        const [created]=await conn.query<any>('INSERT INTO admin_push_subscriptions (admin_id,endpoint_hash,endpoint,p256dh,auth_secret,device_label) VALUES (?,?,?,?,?,?)',
          [request.user.id,hash,s.endpoint,s.keys.p256dh,s.keys.auth,(s.deviceLabel||'Navegador').slice(0,120)]);
        subscriptionId=Number(created.insertId);
      }
      // Existing registered devices get safe defaults without losing custom settings.
      await conn.query('INSERT IGNORE INTO admin_push_device_settings (subscription_id) VALUES (?)',[subscriptionId]);
      await conn.commit();
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
    return {ok:true};
  });
  app.post('/api/admin/push/unsubscribe',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const parsed=z.object({endpoint:z.string().url().max(2048)}).strict().safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Dispositivo inválido.'});
    const conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [[existing]]=await conn.query<any[]>('SELECT id FROM admin_push_subscriptions WHERE admin_id=? AND endpoint_hash=? FOR UPDATE',[request.user.id,endpointHash(parsed.data.endpoint)]);
      if(existing){
        await conn.query('DELETE FROM admin_push_deliveries WHERE subscription_id=?',[existing.id]);
        await conn.query('DELETE FROM admin_push_device_settings WHERE subscription_id=?',[existing.id]);
        await conn.query('DELETE FROM admin_push_subscriptions WHERE id=? AND admin_id=?',[existing.id,request.user.id]);
      }
      await conn.commit();
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
    return {ok:true};
  });
  app.post('/api/admin/notification-center/test',{preHandler:requirePermission('dashboard.view'),config:{rateLimit:{max:3,timeWindow:'1 minute'}}},async(request)=>{
    const id=randomUUID(),brandId=request.user.brandScope||((request.body as any)?.brandId==='amargos'?'amargos':(request.body as any)?.brandId==='enyerbados'?'enyerbados':null);
    await pool.query(`INSERT INTO admin_notification_events (event_type,severity,brand_id,target_admin_id,title,body,href,dedupe_key,entity_type)
      VALUES('system.alert','success',?,?,'Prueba de notificaciones','Las alertas de Ronda Admin están funcionando.','/admin/notificaciones',?,'system')`,
      [brandId,request.user.id,`test:${request.user.id}:${id}`]);
    // The system event is superadmin-only: a manager/operator gets a test
    // notification within the events they are authorized to view.
    if(request.user.role!=='superadmin'){
      await pool.query(`UPDATE admin_notification_events SET event_type='order.new',title='Aviso de prueba',body='Probaste las notificaciones de Ronda Admin.' WHERE dedupe_key=?`,[`test:${request.user.id}:${id}`]);
    }
    return {ok:true};
  });
};

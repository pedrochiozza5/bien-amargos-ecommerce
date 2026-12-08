import type { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { pool } from '../db.js';
import { requirePermission } from '../auth.js';
import { endpointHash, pushConfigured } from '../lib/webPush.js';
import { parseClock, validTimeZone } from '../lib/pushDeviceRules.js';

const deviceId=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const deviceOptions=z.object({
  deviceLabel:z.string().trim().min(1).max(60),
  enabled:z.boolean(),notifyOrders:z.boolean(),notifyReviews:z.boolean(),notifyStock:z.boolean(),notifySystem:z.boolean(),
  quietStart:z.string().nullable(),quietEnd:z.string().nullable(),timeZone:z.string().max(64),
}).strict().superRefine((o,ctx)=>{
  if(!validTimeZone(o.timeZone))ctx.addIssue({code:'custom',message:'Zona horaria inválida.',path:['timeZone']});
  if((o.quietStart===null)!==(o.quietEnd===null))ctx.addIssue({code:'custom',message:'Completá ambos horarios o desactivá el silencio.',path:['quietStart']});
  if(o.quietStart!==null&&parseClock(o.quietStart)===null)ctx.addIssue({code:'custom',message:'Hora de inicio inválida.',path:['quietStart']});
  if(o.quietEnd!==null&&parseClock(o.quietEnd)===null)ctx.addIssue({code:'custom',message:'Hora de fin inválida.',path:['quietEnd']});
});
const defaultZone='America/Argentina/Buenos_Aires';

/** Never return push endpoints or device cryptographic keys to the browser. */
export const pushDeviceRoutes:FastifyPluginAsync=async app=>{
  app.get('/api/admin/push/devices',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const [rows]=await pool.query<any[]>(`SELECT s.id,s.device_label AS deviceLabel,s.created_at AS createdAt,s.updated_at AS updatedAt,
      COALESCE(ds.enabled,1) AS enabled,COALESCE(ds.notify_orders,1) AS notifyOrders,
      COALESCE(ds.notify_reviews,1) AS notifyReviews,COALESCE(ds.notify_stock,1) AS notifyStock,
      COALESCE(ds.notify_system,1) AS notifySystem,ds.quiet_start AS quietStart,ds.quiet_end AS quietEnd,
      COALESCE(ds.time_zone,?) AS timeZone,
      (SELECT d.state FROM admin_push_deliveries d WHERE d.subscription_id=s.id ORDER BY d.id DESC LIMIT 1) AS lastState,
      (SELECT d.sent_at FROM admin_push_deliveries d WHERE d.subscription_id=s.id AND d.state='sent' ORDER BY d.id DESC LIMIT 1) AS lastSentAt
      FROM admin_push_subscriptions s LEFT JOIN admin_push_device_settings ds ON ds.subscription_id=s.id
      WHERE s.admin_id=? ORDER BY s.updated_at DESC LIMIT 50`,[defaultZone,request.user.id]);
    return {items:rows.map(r=>({...r,id:Number(r.id),enabled:!!r.enabled,notifyOrders:!!r.notifyOrders,notifyReviews:!!r.notifyReviews,notifyStock:!!r.notifyStock,notifySystem:!!r.notifySystem}))};
  });

  app.post('/api/admin/push/devices/current',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const parsed=z.object({endpoint:z.string().url().max(2048)}).strict().safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Dispositivo inválido.'});
    const [[device]]=await pool.query<any[]>('SELECT id FROM admin_push_subscriptions WHERE admin_id=? AND endpoint_hash=? LIMIT 1',[request.user.id,endpointHash(parsed.data.endpoint)]);
    return {deviceId:device?Number(device.id):null};
  });

  app.patch('/api/admin/push/devices/:id',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const id=deviceId.safeParse((request.params as any).id),settings=deviceOptions.safeParse(request.body);
    if(!id.success||!settings.success)return reply.code(400).send({error:'Revisá nombre, categorías y horas del dispositivo.'});
    const o=settings.data,conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [[current]]=await conn.query<any[]>('SELECT id FROM admin_push_subscriptions WHERE id=? AND admin_id=? FOR UPDATE',[id.data,request.user.id]);
      if(!current){await conn.rollback();return reply.code(404).send({error:'Este dispositivo ya no está registrado.'});}
      await conn.query('UPDATE admin_push_subscriptions SET device_label=? WHERE id=? AND admin_id=?',[o.deviceLabel,id.data,request.user.id]);
      await conn.query(`INSERT INTO admin_push_device_settings
        (subscription_id,enabled,notify_orders,notify_reviews,notify_stock,notify_system,quiet_start,quiet_end,time_zone,activated_at)
        VALUES (?,?,?,?,?,?,?,?,?,NOW()) ON DUPLICATE KEY UPDATE
        enabled=VALUES(enabled),notify_orders=VALUES(notify_orders),notify_reviews=VALUES(notify_reviews),
        notify_stock=VALUES(notify_stock),notify_system=VALUES(notify_system),quiet_start=VALUES(quiet_start),
        quiet_end=VALUES(quiet_end),time_zone=VALUES(time_zone),activated_at=NOW()`,
        [id.data,+o.enabled,+o.notifyOrders,+o.notifyReviews,+o.notifyStock,+o.notifySystem,o.quietStart,o.quietEnd,o.timeZone]);
      // Prevent replay of old queued notifications after a device is paused or settings change.
      await conn.query("UPDATE admin_push_deliveries SET state='dead',last_error='Preferencias del dispositivo actualizadas' WHERE subscription_id=? AND state IN ('pending','retry')",[id.data]);
      await conn.commit();return {ok:true};
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
  });

  app.delete('/api/admin/push/devices/:id',{preHandler:requirePermission('dashboard.view')},async(request,reply)=>{
    const id=deviceId.safeParse((request.params as any).id);
    if(!id.success)return reply.code(400).send({error:'Dispositivo inválido.'});
    const conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [[device]]=await conn.query<any[]>('SELECT id FROM admin_push_subscriptions WHERE id=? AND admin_id=? FOR UPDATE',[id.data,request.user.id]);
      if(!device){await conn.rollback();return reply.code(404).send({error:'Dispositivo no encontrado.'});}
      await conn.query('DELETE FROM admin_push_deliveries WHERE subscription_id=?',[id.data]);
      await conn.query('DELETE FROM admin_push_device_settings WHERE subscription_id=?',[id.data]);
      await conn.query('DELETE FROM admin_push_subscriptions WHERE id=? AND admin_id=?',[id.data,request.user.id]);
      await conn.commit();return {ok:true};
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
  });

  app.post('/api/admin/push/devices/:id/test',{preHandler:requirePermission('dashboard.view'),config:{rateLimit:{max:3,timeWindow:'1 minute'}}},async(request,reply)=>{
    const id=deviceId.safeParse((request.params as any).id);
    if(!id.success)return reply.code(400).send({error:'Dispositivo inválido.'});
    if(!pushConfigured())return reply.code(503).send({error:'Las claves VAPID no están configuradas.'});
    const conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [[device]]=await conn.query<any[]>(`SELECT s.id,COALESCE(ds.enabled,1) AS enabled,COALESCE(p.push_enabled,1) AS pushEnabled
        FROM admin_push_subscriptions s LEFT JOIN admin_push_device_settings ds ON ds.subscription_id=s.id
        LEFT JOIN admin_notification_preferences p ON p.admin_id=s.admin_id
        WHERE s.id=? AND s.admin_id=? FOR UPDATE`,[id.data,request.user.id]);
      if(!device){await conn.rollback();return reply.code(404).send({error:'Dispositivo no encontrado.'});}
      if(!device.enabled||!device.pushEnabled){await conn.rollback();return reply.code(409).send({error:'Activá las notificaciones de este dispositivo primero.'});}
      const [result]=await conn.query<any>(`INSERT INTO admin_notification_events
        (event_type,severity,brand_id,target_admin_id,title,body,href,dedupe_key,entity_type)
        VALUES('push.test','info',?,?,'Prueba en dispositivo','Este equipo está recibiendo avisos de Ronda Admin.','/admin/notificaciones',?,'system')`,
        [request.user.brandScope||null,request.user.id,`device-test:${request.user.id}:${randomUUID()}`]);
      await conn.query('INSERT INTO admin_push_deliveries(notification_id,subscription_id) VALUES (?,?)',[result.insertId,id.data]);
      await conn.commit();return {ok:true,queued:true};
    }catch(err){await conn.rollback();throw err;}finally{conn.release();}
  });
};

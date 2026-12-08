import type { FastifyBaseLogger } from 'fastify';
import { pool } from '../db.js';
import { pushConfigured, sendWebPush } from './webPush.js';
import { quietDelaySeconds } from './pushDeviceRules.js';

const PERMITTED=`(e.target_admin_id IS NULL OR e.target_admin_id=a.id) AND a.active=1 AND (a.brand_scope IS NULL OR a.brand_scope=e.brand_id)
  AND (e.event_type NOT LIKE 'review.%' OR (a.role<>'operator' AND (a.brand_scope IS NULL OR a.brand_scope='amargos')))
  AND (e.event_type NOT LIKE 'system.%' OR a.role='superadmin')
  AND (e.event_type NOT LIKE 'order.%' OR COALESCE(p.notify_orders,1)=1)
  AND (e.event_type NOT LIKE 'review.%' OR COALESCE(p.notify_reviews,1)=1)
  AND (e.event_type NOT LIKE 'stock.%' OR COALESCE(p.notify_stock,1)=1)
  AND (e.event_type NOT LIKE 'system.%' OR COALESCE(p.notify_system,1)=1)
  AND COALESCE(p.push_enabled,1)=1
  AND COALESCE(ds.enabled,1)=1
  AND (e.event_type NOT LIKE 'order.%' OR COALESCE(ds.notify_orders,1)=1)
  AND (e.event_type NOT LIKE 'review.%' OR COALESCE(ds.notify_reviews,1)=1)
  AND (e.event_type NOT LIKE 'stock.%' OR COALESCE(ds.notify_stock,1)=1)
  AND (e.event_type NOT LIKE 'system.%' OR COALESCE(ds.notify_system,1)=1)`;

export async function dispatchPendingPush(log:Pick<FastifyBaseLogger,'warn'|'error'>){
  if(!pushConfigured())return;
  const conn=await pool.getConnection();
  let held=false;
  try {
    const [[lock]]=await conn.query<any[]>('SELECT GET_LOCK(?,0) AS locked',['ronda_notification_delivery_v313']);
    if(!Number(lock?.locked))return;
    held=true;
    // Outbox fanout: individual per-device deliveries, deduplicated by unique key.
    await conn.query(`INSERT IGNORE INTO admin_push_deliveries(notification_id,subscription_id)
      SELECT e.id,s.id FROM admin_notification_events e
      JOIN admin_push_subscriptions s ON s.created_at<=e.created_at
      LEFT JOIN admin_push_device_settings ds ON ds.subscription_id=s.id
      JOIN admins a ON a.id=s.admin_id
      LEFT JOIN admin_notification_preferences p ON p.admin_id=a.id
      WHERE e.created_at>=NOW()-INTERVAL 7 DAY AND e.event_type<>'push.test'
        AND COALESCE(ds.activated_at,s.created_at)<=e.created_at AND ${PERMITTED}`);
    await conn.query("UPDATE admin_push_deliveries SET state='retry',next_attempt_at=NOW() WHERE state='sending' AND updated_at<DATE_SUB(NOW(),INTERVAL 3 MINUTE)");
    const [pending]=await conn.query<any[]>(`SELECT d.id,d.attempts,s.endpoint,s.p256dh,s.auth_secret AS auth,
      e.id AS eventId,e.title,e.body,e.href,e.severity,e.event_type AS eventType,e.brand_id AS brandId,
      ds.quiet_start AS quietStart,ds.quiet_end AS quietEnd,ds.time_zone AS timeZone
      FROM admin_push_deliveries d JOIN admin_push_subscriptions s ON s.id=d.subscription_id
      JOIN admin_notification_events e ON e.id=d.notification_id
      LEFT JOIN admin_push_device_settings ds ON ds.subscription_id=s.id
      JOIN admins a ON a.id=s.admin_id LEFT JOIN admin_notification_preferences p ON p.admin_id=a.id
      WHERE d.state IN ('pending','retry') AND d.next_attempt_at<=NOW() AND ${PERMITTED}
      ORDER BY d.id LIMIT 20`);
    for(const row of pending){
      const quietDelay=quietDelaySeconds(new Date(),{quietStart:row.quietStart,quietEnd:row.quietEnd,timeZone:row.timeZone||'America/Argentina/Buenos_Aires'},row.severity,row.eventType);
      if(quietDelay>0){
        // Do not consume retry attempts while the administrator is in quiet hours.
        await conn.query('UPDATE admin_push_deliveries SET next_attempt_at=DATE_ADD(NOW(),INTERVAL ? SECOND) WHERE id=?',[quietDelay,row.id]);
        continue;
      }
      await conn.query("UPDATE admin_push_deliveries SET state='sending',attempts=attempts+1 WHERE id=?",[row.id]);
      try {
        await sendWebPush({endpoint:row.endpoint,p256dh:row.p256dh,auth:row.auth},{id:Number(row.eventId),title:row.title,body:row.body,href:row.href,type:row.eventType,brandId:row.brandId});
        await conn.query("UPDATE admin_push_deliveries SET state='sent',sent_at=NOW(),last_error=NULL WHERE id=?",[row.id]);
      }catch(error:any){
        const status=Number(error?.status||0),dead=[400,401,403,404,410,413].includes(status)||Number(row.attempts)>=4;
        const nextDelay=[30,120,360,1200,3600][Math.min(4,Number(row.attempts))];
        await conn.query(`UPDATE admin_push_deliveries SET state=?,last_error=?,next_attempt_at=DATE_ADD(NOW(),INTERVAL ? SECOND) WHERE id=?`,[dead?'dead':'retry',String(error?.message||'Fallo de proveedor').slice(0,240),nextDelay,row.id]);
        if(status===404||status===410){
          const [[device]]=await conn.query<any[]>('SELECT id FROM admin_push_subscriptions WHERE endpoint_hash=SHA2(?,256) LIMIT 1',[row.endpoint]);
          if(device){
            await conn.query('DELETE FROM admin_push_device_settings WHERE subscription_id=?',[device.id]);
            await conn.query('DELETE FROM admin_push_deliveries WHERE subscription_id=?',[device.id]);
            await conn.query('DELETE FROM admin_push_subscriptions WHERE id=?',[device.id]);
          }
        }
        log.warn({status,deliveryId:row.id},'No se pudo entregar push (se reintentará cuando corresponda)');
      }
    }
  }catch(error:any){
    if(error?.code!=='ER_NO_SUCH_TABLE')log.error({err:error},'Error en cola de notificaciones');
  }finally{
    if(held)await conn.query('SELECT RELEASE_LOCK(?)',['ronda_notification_delivery_v313']).catch(()=>{});
    conn.release();
  }
}

export function startNotificationWorker(log:Pick<FastifyBaseLogger,'warn'|'error'>){
  if(!pushConfigured())return ()=>{};
  const run=()=>{void dispatchPendingPush(log);};
  const handle=setInterval(run,20000);handle.unref();
  setTimeout(run,3000).unref();
  return ()=>clearInterval(handle);
}

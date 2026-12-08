import type { PoolConnection } from 'mysql2/promise';
import type { BrandId } from '../types.js';

type EventType = 'order.new'|'review.new'|'stock.low'|'order.overdue'|'system.alert';
type Severity = 'info'|'success'|'warning'|'critical';
type NotificationInput = {
  type:EventType; severity:Severity; brandId:BrandId|null;
  title:string; body:string; href:string; dedupeKey:string;
  entityType?:string; entityId?:number|null;
};

// Notification registration is transactional with the business write. If a
// deploy missed the additive migration, never make checkout or reviews fail.
// This is a soft-degradation path, not permission to skip the migration.
export async function recordNotification(conn:PoolConnection, event:NotificationInput, logger?:{warn:(...args:any[])=>void}) {
  try {
    await conn.query(`INSERT INTO admin_notification_events
      (event_type,severity,brand_id,title,body,href,dedupe_key,entity_type,entity_id)
      VALUES (?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id`,
    [event.type,event.severity,event.brandId,event.title.slice(0,190),event.body.slice(0,400),event.href,
     event.dedupeKey,event.entityType||null,event.entityId??null]);
    return true;
  } catch(error:any) {
    if(error?.code==='ER_NO_SUCH_TABLE') { logger?.warn({code:error.code},'Migración de notificaciones pendiente; evento omitido'); return false; }
    throw error;
  }
}

export function notificationCategory(type:string):'orders'|'reviews'|'stock'|'system' {
  if(type==='push.test')return 'system';
  if(type.startsWith('order.'))return 'orders';
  if(type.startsWith('review.'))return 'reviews';
  if(type.startsWith('stock.'))return 'stock';
  return 'system';
}

export function permissionForNotification(type:string):string {
  const category=notificationCategory(type);
  return category==='orders'?'orders.view':category==='reviews'?'content.manage':category==='stock'?'inventory.view':'dashboard.view';
}

export function notificationAllowedForAdmin(event:{eventType:string;brandId:string|null}, user:{role:string;brandScope:string|null},prefs:{notifyOrders:boolean;notifyReviews:boolean;notifyStock:boolean;notifySystem:boolean}) {
  if(user.brandScope && event.brandId!==user.brandScope)return false;
  const category=notificationCategory(event.eventType);
  if(category==='reviews'&&user.brandScope==='enyerbados')return false;
  if(category==='system'&&event.eventType!=='push.test'&&user.role!=='superadmin')return false;
  if(category==='reviews'&&user.role==='operator')return false;
  const key=category==='orders'?'notifyOrders':category==='reviews'?'notifyReviews':category==='stock'?'notifyStock':'notifySystem';
  return event.eventType==='push.test'||Boolean(prefs[key]);
}

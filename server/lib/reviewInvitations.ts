import { randomBytes } from 'node:crypto';
import { tokenHash, invitationDays } from './reviewRules.js';
export { tokenHash, reviewKey, invitationDays } from './reviewRules.js';
import type { PoolConnection } from 'mysql2/promise';
import { pool } from '../db.js';
export async function createReviewInvitation(orderId:number,purpose:'checkout'|'delivery',connection?:PoolConnection){
  const token=randomBytes(32).toString('hex');
  await (connection||pool).execute('INSERT INTO review_invitations (token_hash,order_id,purpose,expires_at) VALUES (?,?,?,DATE_ADD(NOW(), INTERVAL ? DAY))',[tokenHash(token),orderId,purpose,invitationDays()]);
  return token;
}

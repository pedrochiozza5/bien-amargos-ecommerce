import { createHash } from 'node:crypto';
export const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
// Use immutable order snapshots so deleting or renaming a catalogue product cannot reopen its review slot.
export const reviewKey=(item:{sku?:string;productName?:string;brandId?:string;id:number}|null)=>item?`product:${tokenHash(JSON.stringify([item.brandId,item.sku||item.productName||item.id]))}`:'general';
export function invitationDays(raw=process.env.REVIEW_INVITATION_DAYS){const days=Number(raw||30);return Number.isFinite(days)?Math.min(90,Math.max(1,Math.trunc(days))):30;}
export function validInvite(i:{status:string;purpose:string}|null|undefined){return Boolean(i&&!['cancelled','expired'].includes(i.status)&&(i.purpose!=='delivery'||i.status==='completed'));}
export function canReviewProducts(i:{status:string}){return i.status==='completed';}

import type { FastifyPluginAsync } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { pool } from '../db.js';
import { restoreStockForOrder } from './orders.js';
import { marketingScheduleSnapshot } from '../lib/marketing.js';

function sameSecret(left: string, right: string) {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cronAuthorized(request: any) {
  const configured = String(process.env.CRON_SECRET || '');
  if (!configured) return false;
  const authorization = String(request.headers.authorization || '');
  const bearer = authorization.replace(/^Bearer\s+/i, '');
  const header = String(request.headers['x-cron-secret'] || bearer || '');
  if (header && sameSecret(header, configured)) return true;
  // Query secrets are intentionally opt-in only while old Hostinger jobs are
  // moved to POST + x-cron-secret. They can otherwise leak into access logs.
  const legacy = String((request.query as any)?.secret || '');
  return process.env.ALLOW_LEGACY_CRON_QUERY === 'true' && !!legacy && sameSecret(legacy, configured);
}

export const cronRoutes: FastifyPluginAsync = async (app) => {
  const releaseStock = async (request: any, reply: any) => {
    if (!cronAuthorized(request)) {
      return reply.code(401).send({ error: 'No autorizado.' });
    }
    const [orders] = await pool.query<any[]>(
      `SELECT id FROM orders WHERE status='pending' AND reserved_until IS NOT NULL AND reserved_until < NOW() LIMIT 100`,
    );
    let released = 0;
    for (const order of orders) {
      if (await restoreStockForOrder(Number(order.id), 'expire_restore')) released += 1;
    }
    return { ok: true, released };
  };
  app.post('/api/cron/release-stock', releaseStock);
  // Existing jobs can be retained temporarily by setting
  // ALLOW_LEGACY_CRON_QUERY=true, then migrated to the POST route above.
  app.get('/api/cron/release-stock', releaseStock);

  app.post('/api/cron/marketing', async (request, reply) => {
    if (!cronAuthorized(request)) return reply.code(401).send({ error: 'No autorizado.' });
    // Publication is derived from DB dates on every public request, so a
    // deploy or missed cron cannot leave a campaign stale. This endpoint gives
    // Hostinger a verifiable scheduled health check without mutating campaigns.
    return { ok: true, ...(await marketingScheduleSnapshot(pool)) };
  });
};

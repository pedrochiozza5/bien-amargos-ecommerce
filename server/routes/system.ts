import type { FastifyPluginAsync } from 'fastify';
import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { pool } from '../db.js';
import { requirePermission } from '../auth.js';
import { getUploadRoot } from '../uploads.js';
import { marketingScheduleSnapshot } from '../lib/marketing.js';

/**
 * A deliberately small, authorized health view for the admin dashboard.
 * It reports only readiness booleans/counts, never connection strings,
 * filesystem paths, credentials, customer data, or raw error messages.
 */
export const systemRoutes: FastifyPluginAsync = async app => {
  app.get('/api/admin/system-health', { preHandler: requirePermission('dashboard.view') }, async (_request, reply) => {
    let database = false;
    let uploads = false;
    try { await pool.query('SELECT 1'); database = true; } catch { /* represented below */ }
    try { await access(getUploadRoot(), constants.R_OK | constants.W_OK); uploads = true; } catch { /* represented below */ }

    const marketing = database
      ? await marketingScheduleSnapshot(pool).catch(() => ({ timezone: 'America/Argentina/Buenos_Aires', campaigns: 0, promotions: 0, banners: 0 }))
      : { timezone: 'America/Argentina/Buenos_Aires', campaigns: 0, promotions: 0, banners: 0 };

    const ok = database && uploads;
    return reply.code(ok ? 200 : 503).send({
      ok,
      checkedAt: new Date().toISOString(),
      database,
      uploads,
      marketing,
    });
  });
};

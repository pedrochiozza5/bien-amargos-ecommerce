import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { ResultSetHeader } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { z } from 'zod';
import { pool } from '../db.js';
import { canAccessBrand, effectiveBrand, requirePermission } from '../auth.js';
import { argentinaNowSql, marketingScheduleSnapshot, normalizeArgentinaDate } from '../lib/marketing.js';

const brandSchema = z.enum(['amargos', 'enyerbados']).nullable().optional();
const localDateSchema = z.string().max(32).nullable().optional();
const identifiers = z.array(z.number().int().positive()).max(500).default([]).transform(values => [...new Set(values)]);
const campaignSchema = z.object({
  name: z.string().trim().min(2).max(190), brandId: brandSchema, description: z.string().max(8000).nullable().optional(),
  type: z.string().trim().min(2).max(80).default('campaign'), status: z.enum(['draft', 'published', 'paused', 'archived']).default('draft'),
  startsAt: localDateSchema, endsAt: localDateSchema, priority: z.number().int().min(0).max(999999).default(0), ctaHref: z.string().max(500).nullable().optional(),
  productIds: identifiers, categoryIds: identifiers,
});
const promotionSchema = z.object({
  name: z.string().trim().min(2).max(190), brandId: brandSchema, campaignId: z.number().int().positive().nullable().optional(), description: z.string().max(8000).nullable().optional(),
  discountType: z.enum(['percent', 'fixed', 'price']), discountValue: z.number().nonnegative(), minPrice: z.number().nonnegative().nullable().optional(),
  startsAt: localDateSchema, endsAt: localDateSchema, priority: z.number().int().min(0).max(999999).default(0), stackable: z.boolean().default(false),
  active: z.boolean().default(false), status: z.enum(['draft', 'published', 'paused', 'archived']).optional(),
  productIds: identifiers, variantIds: identifiers, categoryIds: identifiers,
});

function windowFor(input: { startsAt?: string | null; endsAt?: string | null }) {
  const startsAt = normalizeArgentinaDate(input.startsAt);
  const endsAt = normalizeArgentinaDate(input.endsAt);
  if (startsAt && endsAt && endsAt <= startsAt) throw new Error('La fecha de finalización debe ser posterior al inicio.');
  return { startsAt, endsAt };
}

function assertBrand(request: FastifyRequest, brandId?: string | null) {
  if (request.user.brandScope && brandId !== request.user.brandScope) throw new Error('Tu alcance solo permite administrar tu propia marca.');
  if (brandId && !canAccessBrand(request, brandId)) throw new Error('Sin acceso a esta marca.');
}

function assertCampaignResourceBrand(campaignBrandId?: string | null, resourceBrandId?: string | null, resource = 'recurso') {
  if (campaignBrandId && campaignBrandId !== (resourceBrandId || null)) {
    throw new Error(`El ${resource} y su campaña deben pertenecer a la misma marca.`);
  }
}

async function assertExistingCampaignLinksCompatible(conn: PoolConnection, campaignId: number, brandId?: string | null) {
  const brand = brandId || null;
  if (!brand) return;
  const [[banner]] = await conn.query<any[]>(
    'SELECT id FROM home_banners WHERE campaign_id=? AND (brand_id IS NULL OR brand_id<>?) LIMIT 1',
    [campaignId, brand],
  );
  const [[promotion]] = await conn.query<any[]>(
    'SELECT id FROM promotions WHERE campaign_id=? AND (brand_id IS NULL OR brand_id<>?) LIMIT 1',
    [campaignId, brand],
  );
  if (banner || promotion) throw new Error('No podés asignar esa marca: hay banners o promociones vinculados de otra marca o globales.');
}

async function audit(request: FastifyRequest, action: string, entityType: string, entityId: number, detail?: unknown) {
  try {
    await pool.query('INSERT INTO audit_logs (admin_id,action,entity_type,entity_id,detail_json,ip_address) VALUES (?,?,?,?,?,?)', [request.user?.id || null, action, entityType, String(entityId), detail ? JSON.stringify(detail) : null, request.ip || null]);
  } catch { /* logging never breaks a commercial action */ }
}

async function assertTargets(conn: PoolConnection, request: FastifyRequest, target: 'product' | 'variant' | 'category', ids: number[], expectedBrand?: string | null) {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  const query = target === 'product'
    ? `SELECT id,brand_id AS brandId FROM products WHERE id IN (${placeholders})`
    : target === 'category'
      ? `SELECT id,brand_id AS brandId FROM categories WHERE id IN (${placeholders})`
      : `SELECT v.id,p.brand_id AS brandId FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id IN (${placeholders})`;
  const [rows] = await conn.query<any[]>(query, ids);
  if (rows.length !== ids.length || rows.some(row => !canAccessBrand(request, String(row.brandId)) || (expectedBrand && row.brandId !== expectedBrand))) {
    throw new Error('Uno de los recursos seleccionados no existe, no corresponde a la marca o está fuera de tu alcance.');
  }
}

async function syncLinks(conn: PoolConnection, table: string, ownerColumn: string, ownerId: number, targetColumn: string, ids: number[]) {
  await conn.query(`DELETE FROM ${table} WHERE ${ownerColumn}=?`, [ownerId]);
  if (!ids.length) return;
  const values = ids.map(() => '(?,?)').join(',');
  await conn.query(`INSERT INTO ${table} (${ownerColumn},${targetColumn}) VALUES ${values}`, ids.flatMap(id => [ownerId, id]));
}

function relationMap(rows: any[], ownerKey: string, targetKey: string) {
  const map = new Map<number, number[]>();
  for (const row of rows) map.set(Number(row[ownerKey]), [...(map.get(Number(row[ownerKey])) || []), Number(row[targetKey])]);
  return map;
}

async function hydrateCampaigns(rows: any[]) {
  if (!rows.length) return [];
  const ids = rows.map(row => Number(row.id)); const placeholders = ids.map(() => '?').join(',');
  const [[productRows], [categoryRows], [bannerCounts], [promotionCounts]] = await Promise.all([
    pool.query<any[]>(`SELECT campaign_id AS ownerId,product_id AS targetId FROM campaign_products WHERE campaign_id IN (${placeholders})`, ids),
    pool.query<any[]>(`SELECT campaign_id AS ownerId,category_id AS targetId FROM campaign_categories WHERE campaign_id IN (${placeholders})`, ids),
    pool.query<any[]>(`SELECT campaign_id AS ownerId,COUNT(*) AS total FROM home_banners WHERE campaign_id IN (${placeholders}) GROUP BY campaign_id`, ids),
    pool.query<any[]>(`SELECT campaign_id AS ownerId,COUNT(*) AS total FROM promotions WHERE campaign_id IN (${placeholders}) GROUP BY campaign_id`, ids),
  ]);
  const products = relationMap(productRows, 'ownerId', 'targetId'); const categories = relationMap(categoryRows, 'ownerId', 'targetId');
  const banners = new Map(bannerCounts.map(row => [Number(row.ownerId), Number(row.total || 0)])); const promotions = new Map(promotionCounts.map(row => [Number(row.ownerId), Number(row.total || 0)]));
  return rows.map(row => ({ ...row, brandId: row.brandId || null, startsAt: row.startsAt || null, endsAt: row.endsAt || null, priority: Number(row.priority || 0), productIds: products.get(Number(row.id)) || [], categoryIds: categories.get(Number(row.id)) || [], bannerCount: banners.get(Number(row.id)) || 0, promotionCount: promotions.get(Number(row.id)) || 0 }));
}

async function hydratePromotions(rows: any[]) {
  if (!rows.length) return [];
  const ids = rows.map(row => Number(row.id)); const placeholders = ids.map(() => '?').join(',');
  const [[productRows], [variantRows], [categoryRows]] = await Promise.all([
    pool.query<any[]>(`SELECT promotion_id AS ownerId,product_id AS targetId FROM promotion_products WHERE promotion_id IN (${placeholders})`, ids),
    pool.query<any[]>(`SELECT promotion_id AS ownerId,variant_id AS targetId FROM promotion_variants WHERE promotion_id IN (${placeholders})`, ids),
    pool.query<any[]>(`SELECT promotion_id AS ownerId,category_id AS targetId FROM promotion_categories WHERE promotion_id IN (${placeholders})`, ids),
  ]);
  const products = relationMap(productRows, 'ownerId', 'targetId'); const variants = relationMap(variantRows, 'ownerId', 'targetId'); const categories = relationMap(categoryRows, 'ownerId', 'targetId');
  return rows.map(row => ({ ...row, brandId: row.brandId || null, campaignId: row.campaignId || null, discountValue: Number(row.discountValue || 0), minPrice: row.minPrice == null ? null : Number(row.minPrice), priority: Number(row.priority || 0), stackable: Boolean(row.stackable), active: row.status === 'published', startsAt: row.startsAt || null, endsAt: row.endsAt || null, productIds: products.get(Number(row.id)) || [], variantIds: variants.get(Number(row.id)) || [], categoryIds: categories.get(Number(row.id)) || [] }));
}

async function readCampaign(id: number) {
  const [rows] = await pool.query<any[]>(`SELECT c.id,c.name,c.brand_id AS brandId,c.description,c.campaign_type AS type,c.lifecycle AS status,c.starts_at AS startsAt,c.ends_at AS endsAt,c.priority,c.cta_href AS ctaHref,c.created_at AS createdAt,c.updated_at AS updatedAt,CASE WHEN c.lifecycle<>'published' THEN c.lifecycle WHEN c.starts_at IS NOT NULL AND c.starts_at>${argentinaNowSql} THEN 'scheduled' WHEN c.ends_at IS NOT NULL AND c.ends_at<=${argentinaNowSql} THEN 'expired' ELSE 'active' END AS effectiveStatus FROM marketing_campaigns c WHERE c.id=?`, [id]);
  return (await hydrateCampaigns(rows))[0] || null;
}

async function readPromotion(id: number) {
  const [rows] = await pool.query<any[]>(`SELECT p.id,p.name,p.brand_id AS brandId,p.campaign_id AS campaignId,p.description,p.promotion_type AS discountType,p.value AS discountValue,p.minimum_price AS minPrice,p.priority,p.stackable,p.lifecycle AS status,p.starts_at AS startsAt,p.ends_at AS endsAt,p.created_at AS createdAt,p.updated_at AS updatedAt,CASE WHEN p.lifecycle<>'published' THEN p.lifecycle WHEN p.starts_at IS NOT NULL AND p.starts_at>${argentinaNowSql} THEN 'scheduled' WHEN p.ends_at IS NOT NULL AND p.ends_at<=${argentinaNowSql} THEN 'expired' ELSE 'active' END AS effectiveStatus FROM promotions p WHERE p.id=?`, [id]);
  return (await hydratePromotions(rows))[0] || null;
}

async function assertCampaign(request: FastifyRequest, id: number) {
  const [rows] = await pool.query<any[]>('SELECT id,brand_id AS brandId FROM marketing_campaigns WHERE id=? LIMIT 1', [id]);
  if (!rows.length) throw new Error('La campaña seleccionada no existe.');
  assertBrand(request, rows[0].brandId || null);
  return rows[0];
}

export const marketingRoutes: FastifyPluginAsync = async app => {
  app.get('/api/admin/marketing/campaigns', { preHandler: requirePermission('marketing.manage') }, async request => {
    const requested = (request.query as { brand?: string }).brand || null; const brand = effectiveBrand(request, requested);
    if (brand === '__forbidden__') return [];
    const params: any[] = []; const where = brand ? 'WHERE (c.brand_id=? OR c.brand_id IS NULL)' : '';
    if (brand) params.push(brand);
    const [rows] = await pool.query<any[]>(`SELECT c.id,c.name,c.brand_id AS brandId,c.description,c.campaign_type AS type,c.lifecycle AS status,c.starts_at AS startsAt,c.ends_at AS endsAt,c.priority,c.cta_href AS ctaHref,c.created_at AS createdAt,c.updated_at AS updatedAt,CASE WHEN c.lifecycle<>'published' THEN c.lifecycle WHEN c.starts_at IS NOT NULL AND c.starts_at>${argentinaNowSql} THEN 'scheduled' WHEN c.ends_at IS NOT NULL AND c.ends_at<=${argentinaNowSql} THEN 'expired' ELSE 'active' END AS effectiveStatus FROM marketing_campaigns c ${where} ORDER BY c.priority DESC,c.starts_at DESC,c.id DESC`, params);
    return hydrateCampaigns(rows);
  });

  app.post('/api/admin/marketing/campaigns', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const parsed = campaignSchema.safeParse(request.body); if (!parsed.success) return reply.code(400).send({ error: 'Campaña inválida.' }); const input = parsed.data;
    const conn = await pool.getConnection();
    try {
      assertBrand(request, input.brandId || null); const time = windowFor(input);
      await conn.beginTransaction();
      await assertTargets(conn, request, 'product', input.productIds, input.brandId || null); await assertTargets(conn, request, 'category', input.categoryIds, input.brandId || null);
      const [result] = await conn.query<ResultSetHeader>('INSERT INTO marketing_campaigns (name,brand_id,description,campaign_type,lifecycle,starts_at,ends_at,priority,cta_href,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)', [input.name, input.brandId || null, input.description || null, input.type, input.status, time.startsAt, time.endsAt, input.priority, input.ctaHref || null, request.user.id]);
      const id = Number(result.insertId); await syncLinks(conn, 'campaign_products', 'campaign_id', id, 'product_id', input.productIds); await syncLinks(conn, 'campaign_categories', 'campaign_id', id, 'category_id', input.categoryIds); await conn.commit();
      await audit(request, 'campaign.create', 'campaign', id, { name: input.name, brandId: input.brandId || null }); return reply.code(201).send({ ok: true, campaign: await readCampaign(id) });
    } catch (error: any) { await conn.rollback(); return reply.code(400).send({ error: error.message || 'No se pudo crear la campaña.' }); } finally { conn.release(); }
  });

  app.put('/api/admin/marketing/campaigns/:id', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const id = Number((request.params as any).id); const parsed = campaignSchema.safeParse(request.body); if (!Number.isInteger(id) || !parsed.success) return reply.code(400).send({ error: 'Campaña inválida.' }); const input = parsed.data;
    const conn = await pool.getConnection();
    try {
      const old = await assertCampaign(request, id); assertBrand(request, input.brandId || null); const time = windowFor(input);
      await conn.beginTransaction(); await assertExistingCampaignLinksCompatible(conn, id, input.brandId || null); await assertTargets(conn, request, 'product', input.productIds, input.brandId || null); await assertTargets(conn, request, 'category', input.categoryIds, input.brandId || null);
      await conn.query('UPDATE marketing_campaigns SET name=?,brand_id=?,description=?,campaign_type=?,lifecycle=?,starts_at=?,ends_at=?,priority=?,cta_href=? WHERE id=?', [input.name, input.brandId || null, input.description || null, input.type, input.status, time.startsAt, time.endsAt, input.priority, input.ctaHref || null, id]);
      await syncLinks(conn, 'campaign_products', 'campaign_id', id, 'product_id', input.productIds); await syncLinks(conn, 'campaign_categories', 'campaign_id', id, 'category_id', input.categoryIds); await conn.commit();
      await audit(request, 'campaign.update', 'campaign', id, { name: input.name, brandId: input.brandId || null, previousBrandId: old.brandId || null }); return { ok: true, campaign: await readCampaign(id) };
    } catch (error: any) { await conn.rollback(); return reply.code(400).send({ error: error.message || 'No se pudo guardar la campaña.' }); } finally { conn.release(); }
  });

  app.delete('/api/admin/marketing/campaigns/:id', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const id = Number((request.params as any).id); if (!Number.isInteger(id)) return reply.code(400).send({ error: 'Campaña inválida.' });
    try { await assertCampaign(request, id); await pool.query("UPDATE marketing_campaigns SET lifecycle='archived' WHERE id=?", [id]); await audit(request, 'campaign.archive', 'campaign', id); return { ok: true }; } catch (error: any) { return reply.code(400).send({ error: error.message || 'No se pudo archivar la campaña.' }); }
  });

  app.get('/api/admin/marketing/promotions', { preHandler: requirePermission('marketing.manage') }, async request => {
    const requested = (request.query as { brand?: string }).brand || null; const brand = effectiveBrand(request, requested); if (brand === '__forbidden__') return [];
    const params: any[] = []; const where = brand ? 'WHERE (p.brand_id=? OR p.brand_id IS NULL)' : ''; if (brand) params.push(brand);
    const [rows] = await pool.query<any[]>(`SELECT p.id,p.name,p.brand_id AS brandId,p.campaign_id AS campaignId,p.description,p.promotion_type AS discountType,p.value AS discountValue,p.minimum_price AS minPrice,p.priority,p.stackable,p.lifecycle AS status,p.starts_at AS startsAt,p.ends_at AS endsAt,p.created_at AS createdAt,p.updated_at AS updatedAt,CASE WHEN p.lifecycle<>'published' THEN p.lifecycle WHEN p.starts_at IS NOT NULL AND p.starts_at>${argentinaNowSql} THEN 'scheduled' WHEN p.ends_at IS NOT NULL AND p.ends_at<=${argentinaNowSql} THEN 'expired' ELSE 'active' END AS effectiveStatus FROM promotions p ${where} ORDER BY p.priority DESC,p.starts_at DESC,p.id DESC`, params);
    return hydratePromotions(rows);
  });

  app.post('/api/admin/marketing/promotions', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const parsed = promotionSchema.safeParse(request.body); if (!parsed.success) return reply.code(400).send({ error: 'Promoción inválida.' }); const input = parsed.data;
    const conn = await pool.getConnection();
    try {
      assertBrand(request, input.brandId || null); const time = windowFor(input); const status = input.status || (input.active ? 'published' : 'draft');
      if (input.discountType === 'percent' && input.discountValue > 100) throw new Error('Un descuento porcentual no puede superar el 100%.');
      if (input.campaignId) { const campaign = await assertCampaign(request, input.campaignId); assertCampaignResourceBrand(campaign.brandId, input.brandId || null, 'promoción'); }
      await conn.beginTransaction(); await assertTargets(conn, request, 'product', input.productIds, input.brandId || null); await assertTargets(conn, request, 'variant', input.variantIds, input.brandId || null); await assertTargets(conn, request, 'category', input.categoryIds, input.brandId || null);
      const [result] = await conn.query<ResultSetHeader>('INSERT INTO promotions (name,brand_id,campaign_id,description,promotion_type,value,minimum_price,priority,stackable,lifecycle,starts_at,ends_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [input.name, input.brandId || null, input.campaignId || null, input.description || null, input.discountType, input.discountValue, input.minPrice ?? null, input.priority, input.stackable ? 1 : 0, status, time.startsAt, time.endsAt, request.user.id]);
      const id = Number(result.insertId); await syncLinks(conn, 'promotion_products', 'promotion_id', id, 'product_id', input.productIds); await syncLinks(conn, 'promotion_variants', 'promotion_id', id, 'variant_id', input.variantIds); await syncLinks(conn, 'promotion_categories', 'promotion_id', id, 'category_id', input.categoryIds); await conn.commit();
      await audit(request, 'promotion.create', 'promotion', id, { name: input.name, brandId: input.brandId || null }); return reply.code(201).send({ ok: true, promotion: await readPromotion(id) });
    } catch (error: any) { await conn.rollback(); return reply.code(400).send({ error: error.message || 'No se pudo crear la promoción.' }); } finally { conn.release(); }
  });

  app.put('/api/admin/marketing/promotions/:id', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const id = Number((request.params as any).id); const parsed = promotionSchema.safeParse(request.body); if (!Number.isInteger(id) || !parsed.success) return reply.code(400).send({ error: 'Promoción inválida.' }); const input = parsed.data;
    const conn = await pool.getConnection();
    try {
      const [existing] = await pool.query<any[]>('SELECT brand_id AS brandId FROM promotions WHERE id=?', [id]); if (!existing.length) throw new Error('Promoción inexistente.'); assertBrand(request, existing[0].brandId || null); assertBrand(request, input.brandId || null);
      const time = windowFor(input); const status = input.status || (input.active ? 'published' : 'draft'); if (input.discountType === 'percent' && input.discountValue > 100) throw new Error('Un descuento porcentual no puede superar el 100%.');
      if (input.campaignId) { const campaign = await assertCampaign(request, input.campaignId); assertCampaignResourceBrand(campaign.brandId, input.brandId || null, 'promoción'); }
      await conn.beginTransaction(); await assertTargets(conn, request, 'product', input.productIds, input.brandId || null); await assertTargets(conn, request, 'variant', input.variantIds, input.brandId || null); await assertTargets(conn, request, 'category', input.categoryIds, input.brandId || null);
      await conn.query('UPDATE promotions SET name=?,brand_id=?,campaign_id=?,description=?,promotion_type=?,value=?,minimum_price=?,priority=?,stackable=?,lifecycle=?,starts_at=?,ends_at=? WHERE id=?', [input.name, input.brandId || null, input.campaignId || null, input.description || null, input.discountType, input.discountValue, input.minPrice ?? null, input.priority, input.stackable ? 1 : 0, status, time.startsAt, time.endsAt, id]);
      await syncLinks(conn, 'promotion_products', 'promotion_id', id, 'product_id', input.productIds); await syncLinks(conn, 'promotion_variants', 'promotion_id', id, 'variant_id', input.variantIds); await syncLinks(conn, 'promotion_categories', 'promotion_id', id, 'category_id', input.categoryIds); await conn.commit();
      await audit(request, 'promotion.update', 'promotion', id, { name: input.name, brandId: input.brandId || null }); return { ok: true, promotion: await readPromotion(id) };
    } catch (error: any) { await conn.rollback(); return reply.code(400).send({ error: error.message || 'No se pudo guardar la promoción.' }); } finally { conn.release(); }
  });

  app.delete('/api/admin/marketing/promotions/:id', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const id = Number((request.params as any).id); if (!Number.isInteger(id)) return reply.code(400).send({ error: 'Promoción inválida.' });
    const [rows] = await pool.query<any[]>('SELECT brand_id AS brandId FROM promotions WHERE id=?', [id]); if (!rows.length) return reply.code(404).send({ error: 'Promoción inexistente.' });
    try { assertBrand(request, rows[0].brandId || null); await pool.query("UPDATE promotions SET lifecycle='archived' WHERE id=?", [id]); await audit(request, 'promotion.archive', 'promotion', id); return { ok: true }; } catch (error: any) { return reply.code(400).send({ error: error.message || 'No se pudo archivar la promoción.' }); }
  });

  app.get('/api/admin/marketing/calendar', { preHandler: requirePermission('marketing.manage') }, async request => {
    const requested = (request.query as { brand?: string }).brand || null; const brand = effectiveBrand(request, requested); if (brand === '__forbidden__') return { campaigns: [], promotions: [], banners: [] };
    const params: any[] = []; const campaignWhere = brand ? 'WHERE (c.brand_id=? OR c.brand_id IS NULL)' : ''; const promoWhere = brand ? 'WHERE (p.brand_id=? OR p.brand_id IS NULL)' : ''; const bannerWhere = brand ? 'WHERE (b.brand_id=? OR b.brand_id IS NULL)' : ''; if (brand) params.push(brand);
    const [campaignRows] = await pool.query<any[]>(`SELECT c.id,c.name,c.brand_id AS brandId,c.description,c.campaign_type AS type,c.lifecycle AS status,c.starts_at AS startsAt,c.ends_at AS endsAt,c.priority,c.cta_href AS ctaHref FROM marketing_campaigns c ${campaignWhere} ORDER BY c.starts_at IS NULL,c.starts_at,c.id`, brand ? [brand] : []);
    const [promotionRows] = await pool.query<any[]>(`SELECT p.id,p.name,p.brand_id AS brandId,p.campaign_id AS campaignId,p.promotion_type AS discountType,p.value AS discountValue,p.minimum_price AS minPrice,p.priority,p.stackable,p.lifecycle AS status,p.starts_at AS startsAt,p.ends_at AS endsAt FROM promotions p ${promoWhere} ORDER BY p.starts_at IS NULL,p.starts_at,p.id`, brand ? [brand] : []);
    const [banners] = await pool.query<any[]>(`SELECT b.id,b.title,b.brand_id AS brandId,b.campaign_id AS campaignId,b.starts_at AS startsAt,b.ends_at AS endsAt,b.publication_state AS status,b.active,b.sort_order AS sortOrder FROM home_banners b ${bannerWhere} ORDER BY b.starts_at IS NULL,b.starts_at,b.id`, brand ? [brand] : []);
    const campaigns = await hydrateCampaigns(campaignRows); const promotions = await hydratePromotions(promotionRows); const bannerItems = banners.map(row => ({ ...row, active: Boolean(row.active) }));
    const items = [
      ...campaigns.map(campaign => ({ ...campaign, kind: 'campaign', title: campaign.name })),
      ...promotions.map(promotion => ({ ...promotion, kind: 'promotion', title: promotion.name })),
      ...bannerItems.map(banner => ({ ...banner, kind: 'banner', title: banner.title })),
    ];
    return { campaigns, promotions, banners: bannerItems, items, timezone: 'America/Argentina/Buenos_Aires' };
  });

  app.get('/api/admin/marketing/analytics', { preHandler: requirePermission('marketing.manage') }, async (request, reply) => {
    const query = request.query as { brand?: string; campaignId?: string; days?: string }; const brand = effectiveBrand(request, query.brand || null); if (brand === '__forbidden__') return reply.code(403).send({ error: 'Sin acceso a esta marca.' });
    const days = Math.max(1, Math.min(365, Number(query.days || 30) || 30)); const campaignId = Number(query.campaignId || 0) || null; const conditions = ['occurred_at>=DATE_SUB(UTC_TIMESTAMP(),INTERVAL ? DAY)']; const params: any[] = [days]; if (brand) { conditions.push('brand_id=?'); params.push(brand); } if (campaignId) { conditions.push('campaign_id=?'); params.push(campaignId); }
    const [byEvent] = await pool.query<any[]>(`SELECT event_type AS eventType,COUNT(*) AS total FROM commerce_events WHERE ${conditions.join(' AND ')} GROUP BY event_type ORDER BY total DESC`, params);
    const campaignConditions = ['e.occurred_at>=DATE_SUB(UTC_TIMESTAMP(),INTERVAL ? DAY)']; const campaignParams: any[] = [days]; if (brand) { campaignConditions.push('(e.brand_id=? OR c.brand_id=?)'); campaignParams.push(brand, brand); } if (campaignId) { campaignConditions.push('e.campaign_id=?'); campaignParams.push(campaignId); }
    const [campaigns] = await pool.query<any[]>(`SELECT c.id,c.name,c.brand_id AS brandId,COUNT(e.id) AS events,SUM(e.event_type='campaign_view') AS views,SUM(e.event_type='campaign_click') AS clicks,SUM(e.event_type='add_to_cart') AS carts,SUM(e.event_type='checkout_start') AS checkouts,SUM(e.event_type='whatsapp_click') AS whatsapps FROM marketing_campaigns c LEFT JOIN commerce_events e ON e.campaign_id=c.id AND ${campaignConditions.join(' AND ')} ${brand ? 'WHERE (c.brand_id=? OR c.brand_id IS NULL)' : ''} GROUP BY c.id,c.name,c.brand_id ORDER BY clicks DESC,views DESC,c.id DESC LIMIT 100`, brand ? [...campaignParams, brand] : campaignParams);
    const events = byEvent.map(row => ({ eventType: row.eventType, total: Number(row.total || 0) })); const totalFor = (eventType: string) => events.find(event => event.eventType === eventType)?.total || 0;
    return { days, timezone: 'America/Argentina/Buenos_Aires', byEvent: events, impressions: totalFor('campaign_view'), clicks: totalFor('campaign_click'), productViews: totalFor('product_view'), addToCart: totalFor('add_to_cart'), checkoutStarts: totalFor('checkout_start'), whatsappClicks: totalFor('whatsapp_click'), campaigns: campaigns.map(row => ({ ...row, events: Number(row.events || 0), views: Number(row.views || 0), clicks: Number(row.clicks || 0), carts: Number(row.carts || 0), checkouts: Number(row.checkouts || 0), whatsapps: Number(row.whatsapps || 0) })) };
  });

  app.get('/api/admin/marketing/health', { preHandler: requirePermission('marketing.manage') }, async () => marketingScheduleSnapshot(pool));
};

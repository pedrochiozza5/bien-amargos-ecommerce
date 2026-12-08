import type { Pool, PoolConnection } from 'mysql2/promise';

/**
 * Commercial dates are stored as Argentina wall-clock datetimes. Hosting can
 * run in another timezone, so eligibility never relies on MySQL's session TZ.
 */
export const argentinaNowSql = 'DATE_ADD(UTC_TIMESTAMP(), INTERVAL -3 HOUR)';

type Queryable = Pick<Pool, 'query'> | Pick<PoolConnection, 'query'>;

type MysqlSchemaError = { code?: unknown; errno?: unknown; message?: unknown; sqlMessage?: unknown };
const V30_FALLBACK_TABLES = /(?:marketing_campaigns|campaign_products|campaign_categories|promotions|promotion_products|promotion_variants|promotion_categories|commerce_events)/i;
const V30_FALLBACK_COLUMNS = /(?:publication_state|campaign_id|starts_at|ends_at|base_unit_price|promotion_id|promotion_name|discount_amount|promotion_snapshot|discount_total|sha256)/i;
const V30_FALLBACK_RETRY_MS = 60_000;
let v30FallbackUntil = 0;

/**
 * V3 must not make an existing V2 storefront unavailable during a staged
 * rollout. Only absent V3 tables/columns use the legacy read path; a bad
 * connection, permissions problem or any unrelated SQL error still surfaces.
 */
export function isV30SchemaCompatibilityError(error: unknown) {
  const candidate = (error || {}) as MysqlSchemaError;
  const code = String(candidate.code || '');
  const errno = Number(candidate.errno || 0);
  const message = `${String(candidate.message || '')} ${String(candidate.sqlMessage || '')}`;
  if (code === 'ER_NO_SUCH_TABLE' || errno === 1146) return V30_FALLBACK_TABLES.test(message);
  if (code === 'ER_BAD_FIELD_ERROR' || errno === 1054) return V30_FALLBACK_COLUMNS.test(message);
  return false;
}

export function isV30CompatibilityFallbackActive() {
  return Date.now() < v30FallbackUntil;
}

export function activateV30CompatibilityFallback(error: unknown) {
  if (!isV30SchemaCompatibilityError(error)) return false;
  v30FallbackUntil = Date.now() + V30_FALLBACK_RETRY_MS;
  return true;
}

export type MarketingTarget = {
  productId: number;
  variantId?: number | null;
  categoryId?: number | null;
  brandId: string;
  basePrice: number;
};

export type AppliedPromotion = {
  id: number;
  name: string;
  type: 'percent' | 'fixed' | 'price';
  value: number;
  discount: number;
};

export type PromotionQuote = {
  basePrice: number;
  finalPrice: number;
  discount: number;
  promotionId: number | null;
  promotionName: string | null;
  applied: AppliedPromotion[];
};

export type PromotionRule = {
  id: number;
  name: string;
  brandId: string | null;
  type: AppliedPromotion['type'];
  value: number;
  minimumPrice: number | null;
  priority: number;
  stackable: boolean;
  productIds: Set<number>;
  variantIds: Set<number>;
  categoryIds: Set<number>;
};

function money(value: number) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/** Converts a datetime-local value into the SQL representation we persist. */
export function normalizeArgentinaDate(value?: string | null): string | null {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (!match) throw new Error('La fecha debe usar el formato AAAA-MM-DD HH:MM.');
  const normalized = `${match[1]} ${match[2]}:${match[3] || '00'}`;
  const parsed = new Date(`${normalized.replace(' ', 'T')}-03:00`);
  if (Number.isNaN(parsed.getTime())) throw new Error('La fecha programada no es válida.');
  return normalized;
}

export function campaignIsLiveClause(alias = 'c') {
  return `${alias}.lifecycle='published'
    AND (${alias}.starts_at IS NULL OR ${alias}.starts_at <= ${argentinaNowSql})
    AND (${alias}.ends_at IS NULL OR ${alias}.ends_at > ${argentinaNowSql})`;
}

/**
 * Resolves promotions from source-of-truth rules. Checkout calls this instead
 * of trusting a discount or price received from a browser.
 */
export async function loadActivePromotions(db: Queryable): Promise<PromotionRule[]> {
  if (isV30CompatibilityFallbackActive()) return [];
  try {
    const [rows] = await db.query<any[]>(
      `SELECT p.id,p.name,p.brand_id AS brandId,p.promotion_type AS promotionType,p.value,
            p.minimum_price AS minimumPrice,p.priority,p.stackable
       FROM promotions p
      WHERE p.lifecycle='published'
        AND (p.starts_at IS NULL OR p.starts_at <= ${argentinaNowSql})
        AND (p.ends_at IS NULL OR p.ends_at > ${argentinaNowSql})
        AND (p.campaign_id IS NULL OR EXISTS (
          SELECT 1 FROM marketing_campaigns c
           WHERE c.id=p.campaign_id
             AND ${campaignIsLiveClause('c')}
             AND (c.brand_id IS NULL OR (p.brand_id IS NOT NULL AND c.brand_id=p.brand_id))
        ))
      ORDER BY p.priority DESC,p.id DESC
      LIMIT 200`,
    );
    if (!rows.length) return [];
    const ids = rows.map(row => Number(row.id));
    const placeholders = ids.map(() => '?').join(',');
    const [[productRows], [variantRows], [categoryRows]] = await Promise.all([
      db.query<any[]>(`SELECT promotion_id AS promotionId,product_id AS productId FROM promotion_products WHERE promotion_id IN (${placeholders})`, ids),
      db.query<any[]>(`SELECT promotion_id AS promotionId,variant_id AS variantId FROM promotion_variants WHERE promotion_id IN (${placeholders})`, ids),
      db.query<any[]>(`SELECT promotion_id AS promotionId,category_id AS categoryId FROM promotion_categories WHERE promotion_id IN (${placeholders})`, ids),
    ]);
    const productIds = new Map<number, Set<number>>();
    const variantIds = new Map<number, Set<number>>();
    const categoryIds = new Map<number, Set<number>>();
    for (const row of productRows) productIds.set(Number(row.promotionId), new Set([...(productIds.get(Number(row.promotionId)) || []), Number(row.productId)]));
    for (const row of variantRows) variantIds.set(Number(row.promotionId), new Set([...(variantIds.get(Number(row.promotionId)) || []), Number(row.variantId)]));
    for (const row of categoryRows) categoryIds.set(Number(row.promotionId), new Set([...(categoryIds.get(Number(row.promotionId)) || []), Number(row.categoryId)]));
    return rows.map(row => ({
      id: Number(row.id), name: String(row.name), brandId: row.brandId || null,
      type: String(row.promotionType) as AppliedPromotion['type'], value: Number(row.value || 0),
      minimumPrice: row.minimumPrice == null ? null : Number(row.minimumPrice), priority: Number(row.priority || 0), stackable: Boolean(row.stackable),
      productIds: productIds.get(Number(row.id)) || new Set(), variantIds: variantIds.get(Number(row.id)) || new Set(), categoryIds: categoryIds.get(Number(row.id)) || new Set(),
    }));
  } catch (error) {
    if (activateV30CompatibilityFallback(error)) return [];
    throw error;
  }
}

export function resolvePromotionFromRules(rules: PromotionRule[], target: MarketingTarget): PromotionQuote {
  const basePrice = money(Math.max(0, Number(target.basePrice || 0)));
  const productId = Number(target.productId);
  const variantId = target.variantId == null ? null : Number(target.variantId);
  const categoryId = target.categoryId == null ? null : Number(target.categoryId);
  const eligible = rules.filter(rule => {
    if (rule.brandId && rule.brandId !== target.brandId) return false;
    const hasTargets = rule.productIds.size || rule.variantIds.size || rule.categoryIds.size;
    return !hasTargets || rule.productIds.has(productId) || (variantId != null && rule.variantIds.has(variantId)) || (categoryId != null && rule.categoryIds.has(categoryId));
  });

  let current = basePrice;
  const applied: AppliedPromotion[] = [];
  for (const row of eligible) {
    const before = current;
    const type = row.type;
    const value = Math.max(0, Number(row.value || 0));
    const minimum = Math.max(0, Number(row.minimumPrice || 0));
    if (type === 'percent') current = current * Math.max(0, 1 - value / 100);
    else if (type === 'fixed') current = current - value;
    else if (type === 'price') current = value;
    else continue;
    // A commercial rule must never turn into a surcharge. This also makes an
    // accidentally high floor or fixed-price rule a no-op for that item.
    current = money(Math.min(before, Math.max(minimum, current)));
    const discount = money(Math.max(0, before - current));
    if (discount > 0) {
      applied.push({ id: Number(row.id), name: String(row.name), type, value, discount });
      // A rule only composes with the next one when an administrator opted in.
      if (!Boolean(row.stackable)) break;
    }
  }

  const first = applied[0] || null;
  return {
    basePrice,
    finalPrice: current,
    discount: money(Math.max(0, basePrice - current)),
    promotionId: first?.id || null,
    promotionName: first?.name || null,
    applied,
  };
}

export async function resolvePromotion(db: Queryable, target: MarketingTarget): Promise<PromotionQuote> {
  return resolvePromotionFromRules(await loadActivePromotions(db), target);
}

export async function marketingScheduleSnapshot(db: Queryable) {
  const empty = { timezone: 'America/Argentina/Buenos_Aires', campaigns: 0, promotions: 0, banners: 0 };
  if (isV30CompatibilityFallbackActive()) return empty;
  try {
    const [[campaigns]] = await db.query<any[]>(`SELECT COUNT(*) AS total FROM marketing_campaigns c WHERE ${campaignIsLiveClause('c')}`);
    const [[promotions]] = await db.query<any[]>(
      `SELECT COUNT(*) AS total FROM promotions p
      WHERE p.lifecycle='published'
        AND (p.starts_at IS NULL OR p.starts_at <= ${argentinaNowSql})
        AND (p.ends_at IS NULL OR p.ends_at > ${argentinaNowSql})
        AND (p.campaign_id IS NULL OR EXISTS (SELECT 1 FROM marketing_campaigns c WHERE c.id=p.campaign_id AND ${campaignIsLiveClause('c')} AND (c.brand_id IS NULL OR (p.brand_id IS NOT NULL AND c.brand_id=p.brand_id))))`,
    );
    const [[banners]] = await db.query<any[]>(
      `SELECT COUNT(*) AS total FROM home_banners b
      WHERE b.active=1 AND b.publication_state='published'
        AND (b.starts_at IS NULL OR b.starts_at <= ${argentinaNowSql})
        AND (b.ends_at IS NULL OR b.ends_at > ${argentinaNowSql})
        AND (b.campaign_id IS NULL OR EXISTS (SELECT 1 FROM marketing_campaigns c WHERE c.id=b.campaign_id AND ${campaignIsLiveClause('c')} AND (c.brand_id IS NULL OR (b.brand_id IS NOT NULL AND c.brand_id=b.brand_id))))`,
    );
    return { timezone: 'America/Argentina/Buenos_Aires', campaigns: Number(campaigns?.total || 0), promotions: Number(promotions?.total || 0), banners: Number(banners?.total || 0) };
  } catch (error) {
    if (activateV30CompatibilityFallback(error)) return empty;
    throw error;
  }
}

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { pool } from '../db.js';
import {
  activateV30CompatibilityFallback,
  argentinaNowSql,
  campaignIsLiveClause,
  isV30CompatibilityFallbackActive,
  loadActivePromotions,
  resolvePromotionFromRules,
} from '../lib/marketing.js';

const PUBLIC_CACHE = 'public, max-age=30, stale-while-revalidate=120';
const DETAIL_CACHE = 'public, max-age=20, stale-while-revalidate=60';

export async function attachPromotionPresentation(products: any[]) {
  if (!products.length) return products;
  const rules = await loadActivePromotions(pool);
  return products.map(product => {
    const productQuote = resolvePromotionFromRules(rules, {
      productId: Number(product.id), categoryId: product.categoryId == null ? null : Number(product.categoryId),
      brandId: String(product.brandId), basePrice: Number(product.price),
    });
    const variants = (product.variants || []).map((variant: any) => {
      const quote = resolvePromotionFromRules(rules, {
        productId: Number(product.id), variantId: Number(variant.id), categoryId: product.categoryId == null ? null : Number(product.categoryId),
        brandId: String(product.brandId), basePrice: Number(variant.price ?? product.price),
      });
      return { ...variant, effectivePrice: quote.finalPrice, promotionDiscount: quote.discount, promotionLabel: quote.promotionName, promotionId: quote.promotionId };
    });
    const activeVariantPrices = variants.filter((variant: any) => Boolean(variant.active)).map((variant: any) => Number(variant.effectivePrice));
    const effectivePrice = activeVariantPrices.length ? Math.min(...activeVariantPrices) : productQuote.finalPrice;
    return {
      ...product, variants, effectivePrice,
      promotionDiscount: activeVariantPrices.length ? Math.max(0, Number(product.price) - effectivePrice) : productQuote.discount,
      promotionLabel: productQuote.promotionName, promotionId: productQuote.promotionId,
    };
  });
}

/**
 * A staged V3 deploy can reach an existing V2 database before its migration.
 * Keep the public home usable in that window, but do not hide real database
 * problems behind a legacy response.
 */
async function loadPublicBanners(brand?: string) {
  const loadLegacy = async () => {
    const params: unknown[] = [];
    let where = 'WHERE active=1';
    if (brand) {
      where += ' AND (brand_id IS NULL OR brand_id=?)';
      params.push(brand);
    }
    const [rows] = await pool.query<any[]>(
      `SELECT id,brand_id AS brandId,eyebrow,title,subtitle,image_url AS imageUrl,
              mobile_image_url AS mobileImageUrl,object_position_desktop AS objectPositionDesktop,
              object_position_mobile AS objectPositionMobile,cta_label AS ctaLabel,href,sort_order AS sortOrder
       FROM home_banners
       ${where}
       ORDER BY sort_order,id
       LIMIT 10`,
      params,
    );
    return rows.map(row => ({ ...row, campaignId: null }));
  };

  if (isV30CompatibilityFallbackActive()) return loadLegacy();
  const params: unknown[] = [];
  let where = `WHERE active=1 AND publication_state='published'
    AND (starts_at IS NULL OR starts_at <= ${argentinaNowSql})
    AND (ends_at IS NULL OR ends_at > ${argentinaNowSql})
    AND (campaign_id IS NULL OR EXISTS (SELECT 1 FROM marketing_campaigns c WHERE c.id=home_banners.campaign_id AND ${campaignIsLiveClause('c')} AND (c.brand_id IS NULL OR (home_banners.brand_id IS NOT NULL AND c.brand_id=home_banners.brand_id))))`;
  if (brand) {
    where += ' AND (brand_id IS NULL OR brand_id=?)';
    params.push(brand);
  }
  try {
    const [rows] = await pool.query<any[]>(
      `SELECT id,brand_id AS brandId,campaign_id AS campaignId,eyebrow,title,subtitle,image_url AS imageUrl,
              mobile_image_url AS mobileImageUrl,object_position_desktop AS objectPositionDesktop,
              object_position_mobile AS objectPositionMobile,cta_label AS ctaLabel,href,sort_order AS sortOrder
       FROM home_banners
       ${where}
       ORDER BY sort_order,id
       LIMIT 10`,
      params,
    );
    return rows;
  } catch (error) {
    if (activateV30CompatibilityFallback(error)) return loadLegacy();
    throw error;
  }
}

function groupRows(rows:any[], key:string) {
  const grouped = new Map<number, any[]>();
  for (const row of rows) {
    const id = Number(row[key]);
    const list = grouped.get(id) || [];
    list.push(row);
    grouped.set(id, list);
  }
  return grouped;
}

async function enrichProductList(products:any[]) {
  if (!products.length) return products;

  const ids = products.map(product => Number(product.id));
  const placeholders = ids.map(() => '?').join(',');

  const [images, variants] = await Promise.all([
    pool.query<any[]>(
      `SELECT id, productId, imageUrl, altText, sortOrder, imageZoom, imagePositionX, imagePositionY, imageFit, imageContexts
       FROM (
         SELECT id,
                product_id AS productId,
                image_url AS imageUrl,
                alt_text AS altText, image_zoom AS imageZoom, image_position_x AS imagePositionX, image_position_y AS imagePositionY, image_fit AS imageFit, image_contexts AS imageContexts,
                sort_order AS sortOrder,
                ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sort_order, id) AS mediaRank
         FROM product_images
         WHERE product_id IN (${placeholders})
       ) ranked
       WHERE mediaRank <= 2
       ORDER BY productId, sortOrder, id`,
      ids,
    ).then(([rows]) => rows),
    pool.query<any[]>(
      `SELECT id, product_id AS productId, name, value, color_hex AS colorHex, sku, price,
              compare_at_price AS compareAtPrice, stock_qty AS stockQty, track_stock AS trackStock,
              image_url AS imageUrl, image_zoom AS imageZoom, image_position_x AS imagePositionX,
              image_position_y AS imagePositionY, image_blend_mode AS imageBlendMode, image_fit AS imageFit, image_contexts AS imageContexts,
              active, sort_order AS sortOrder
       FROM product_variants
       WHERE product_id IN (${placeholders}) AND archived=0
       ORDER BY product_id, sort_order, id`,
      ids,
    ).then(([rows]) => rows),
  ]);

  // The list DTO must include each variant's first gallery images.
  // Previously variants exposed only image_url, so swiping within a variant
  // worked on its detail page but not reliably in the product cards.
  const variantIds = variants.map(variant => Number(variant.id));
  let variantImages:any[] = [];
  if (variantIds.length) {
    const holders = variantIds.map(() => '?').join(',');
    const [rows] = await pool.query<any[]>(
      `SELECT id, variantId, imageUrl, altText, sortOrder, imageZoom, imagePositionX, imagePositionY, imageFit, imageContexts
       FROM (
         SELECT id, variant_id AS variantId, image_url AS imageUrl,
                alt_text AS altText, image_zoom AS imageZoom, image_position_x AS imagePositionX, image_position_y AS imagePositionY, image_fit AS imageFit, image_contexts AS imageContexts, sort_order AS sortOrder,
                ROW_NUMBER() OVER (PARTITION BY variant_id ORDER BY sort_order,id) AS mediaRank
         FROM product_variant_images WHERE variant_id IN (${holders})
       ) ranked WHERE mediaRank <= 3 ORDER BY variantId, sortOrder, id`,
      variantIds,
    );
    variantImages = rows;
  }
  const imagesByVariant = groupRows(variantImages, 'variantId');
  for (const variant of variants) variant.images = imagesByVariant.get(Number(variant.id)) || [];
  const imagesByProduct = groupRows(images, 'productId');
  const variantsByProduct = groupRows(variants, 'productId');

  return products.map(product => {
    const allVariants = variantsByProduct.get(Number(product.id)) || [];
    const productVariants = allVariants.filter(variant => Boolean(variant.active));
    const totalVariantStock = productVariants.reduce((sum, variant) => sum + Number(variant.stockQty || 0), 0);
    const variantPrices = productVariants
      .map(variant => Number(variant.price ?? product.price))
      .filter(Number.isFinite);

    // Keep one alternate generic image; each variant can carry up to 3 media previews.
    const alternateImages = (imagesByProduct.get(Number(product.id)) || [])
      .filter(image => image.imageUrl && image.imageUrl !== product.imageUrl)
      .slice(0, 1);

    return {
      ...product,
      stockQty: allVariants.length ? totalVariantStock : Number(product.stockQty),
      // Keep the base price: null-priced variants inherit it. displayPrice selects the minimum when appropriate.
      price: Number(product.price),
      // Preserve the fact that variants exist even when every option is inactive.
      // Otherwise quick-add offers an invalid base product and checkout rejects it.
      hasVariants: allVariants.length > 0,
      variantCount: productVariants.length,
      variants: productVariants,
      images: alternateImages,
    };
  });
}

export async function enrichProductDetail(products:any[]) {
  if (!products.length) return products;

  const ids = products.map(product => Number(product.id));
  const placeholders = ids.map(() => '?').join(',');

  const [images, variants] = await Promise.all([
    pool.query<any[]>(
      `SELECT id, product_id AS productId, image_url AS imageUrl, alt_text AS altText, image_zoom AS imageZoom, image_position_x AS imagePositionX, image_position_y AS imagePositionY, image_fit AS imageFit, image_contexts AS imageContexts, sort_order AS sortOrder
       FROM product_images
       WHERE product_id IN (${placeholders})
       ORDER BY product_id, sort_order, id`,
      ids,
    ).then(([rows]) => rows),
    pool.query<any[]>(
      `SELECT id, product_id AS productId, name, value, color_hex AS colorHex, sku, price,
              compare_at_price AS compareAtPrice, wholesale_price AS wholesalePrice,
              stock_qty AS stockQty, low_stock_threshold AS lowStockThreshold,
              track_stock AS trackStock, image_url AS imageUrl, image_zoom AS imageZoom,
              image_position_x AS imagePositionX, image_position_y AS imagePositionY,
              image_blend_mode AS imageBlendMode, image_fit AS imageFit, image_contexts AS imageContexts, active, sort_order AS sortOrder
       FROM product_variants
       WHERE product_id IN (${placeholders}) AND archived=0
       ORDER BY product_id, sort_order, id`,
      ids,
    ).then(([rows]) => rows),
  ]);

  const variantIds = variants.map(variant => Number(variant.id));
  let variantImages:any[] = [];
  if (variantIds.length) {
    const placeholdersVariants = variantIds.map(() => '?').join(',');
    const [rows] = await pool.query<any[]>(
      `SELECT id, variant_id AS variantId, image_url AS imageUrl, alt_text AS altText, image_zoom AS imageZoom, image_position_x AS imagePositionX, image_position_y AS imagePositionY, image_fit AS imageFit, image_contexts AS imageContexts, sort_order AS sortOrder
       FROM product_variant_images
       WHERE variant_id IN (${placeholdersVariants})
       ORDER BY variant_id, sort_order, id`,
      variantIds,
    );
    variantImages = rows;
  }

  const imagesByProduct = groupRows(images, 'productId');
  const imagesByVariant = groupRows(variantImages, 'variantId');
  const variantsByProduct = new Map<number, any[]>();

  for (const variant of variants) {
    variant.images = imagesByVariant.get(Number(variant.id)) || [];
    const id = Number(variant.productId);
    const list = variantsByProduct.get(id) || [];
    list.push(variant);
    variantsByProduct.set(id, list);
  }

  return products.map(product => {
    const allVariants = variantsByProduct.get(Number(product.id)) || [];
    const activeVariants = allVariants.filter(variant => Boolean(variant.active));
    const totalVariantStock = activeVariants.reduce((sum, variant) => sum + Number(variant.stockQty || 0), 0);
    const variantPrices = activeVariants
      .map(variant => Number(variant.price ?? product.price))
      .filter(Number.isFinite);

    return {
      ...product,
      stockQty: allVariants.length ? totalVariantStock : Number(product.stockQty),
      // Keep the base price: null-priced variants inherit it. displayPrice selects the minimum when appropriate.
      price: Number(product.price),
      hasVariants: allVariants.length > 0,
      variantCount: activeVariants.length,
      variants: activeVariants,
      images: imagesByProduct.get(Number(product.id)) || [],
    };
  });
}

export const catalogRoutes: FastifyPluginAsync = async app => {
  app.get('/api/brands', async (_request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const [rows] = await pool.query('SELECT id, name, slug, accent, whatsapp, instagram, email FROM brands ORDER BY id');
    return rows;
  });

  app.get('/api/store-settings', async (_request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const [rows] = await pool.query<any[]>(
      `SELECT setting_key AS settingKey, setting_value AS settingValue
       FROM site_settings
       WHERE setting_key IN ('hero_amargos','hero_enyerbados','shipping_note','pickup_note','store_status','announcement')`,
    );
    const settings = Object.fromEntries(rows.map(row => [row.settingKey, row.settingValue]));
    const [brands] = await pool.query<any[]>('SELECT id,name,whatsapp,instagram,email FROM brands ORDER BY id');
    return { settings, brands };
  });

  app.get('/api/categories', async (request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const { brand } = request.query as { brand?: string };
    const params:unknown[] = [];
    let where = 'WHERE active = 1';
    if (brand) {
      where += ' AND brand_id = ?';
      params.push(brand);
    }
    const [rows] = await pool.query(
      `SELECT id, brand_id AS brandId, name, slug, image_url AS imageUrl, icon_key AS iconKey, image_position_x AS imagePositionX, image_position_y AS imagePositionY, image_zoom AS imageZoom, image_fit AS imageFit, sort_order AS sortOrder
       FROM categories ${where}
       ORDER BY sort_order, name`,
      params,
    );
    return rows;
  });

  app.get('/api/banners', async (request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const { brand } = request.query as { brand?: string };
    return loadPublicBanners(brand);
  });

  app.post('/api/events', { config: { rateLimit: { max: 90, timeWindow: '1 minute' } } }, async (request, reply) => {
    const parsed = z.object({
      eventType: z.enum(['campaign_view', 'campaign_click', 'product_view', 'add_to_cart', 'checkout_start', 'whatsapp_click']),
      brandId: z.enum(['amargos', 'enyerbados']).optional(),
      campaignId: z.number().int().positive().optional(),
      productId: z.number().int().positive().optional(),
    }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Evento comercial inválido.' });
    const event = parsed.data;
    if (isV30CompatibilityFallbackActive()) return reply.code(202).send({ ok: true, skipped: true });
    try {
      let brandId = event.brandId || null;
      // The browser may suggest IDs, but the stored aggregation always derives
      // its commercial scope from existing records when it can.
      if (event.campaignId) {
        const [campaigns] = await pool.query<any[]>('SELECT brand_id AS brandId FROM marketing_campaigns WHERE id=? LIMIT 1', [event.campaignId]);
        if (!campaigns.length) return reply.code(202).send({ ok: true });
        const campaignBrandId = (campaigns[0].brandId || null) as 'amargos' | 'enyerbados' | null;
        if (campaignBrandId && brandId && campaignBrandId !== brandId) return reply.code(202).send({ ok: true });
        brandId = campaignBrandId || brandId;
      }
      if (event.productId) {
        const [products] = await pool.query<any[]>('SELECT brand_id AS brandId FROM products WHERE id=? LIMIT 1', [event.productId]);
        if (!products.length) return reply.code(202).send({ ok: true });
        const productBrandId = (products[0].brandId || null) as 'amargos' | 'enyerbados' | null;
        if (!productBrandId) return reply.code(202).send({ ok: true });
        if (brandId && brandId !== productBrandId) return reply.code(202).send({ ok: true });
        brandId = productBrandId;
      }
      // No IP, customer, cookie, session or browser fingerprint is persisted.
      await pool.query('INSERT INTO commerce_events (event_type,brand_id,campaign_id,product_id) VALUES (?,?,?,?)', [event.eventType, brandId, event.campaignId || null, event.productId || null]);
      return reply.code(202).send({ ok: true });
    } catch (error) {
      if (activateV30CompatibilityFallback(error)) return reply.code(202).send({ ok: true, skipped: true });
      throw error;
    }
  });

  app.get('/api/faqs', async (_request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const [rows] = await pool.query<any[]>(
      `SELECT id,question,answer,keywords,category,sort_order AS sortOrder,active
       FROM faq_items
       WHERE active=1
       ORDER BY sort_order,id
       LIMIT 100`,
    );
    return rows.map(row => ({ ...row, active: Boolean(row.active) }));
  });

  app.get('/api/products', async (request, reply) => {
    reply.header('Cache-Control', PUBLIC_CACHE);
    const query = request.query as {
      brand?: string;
      category?: string;
      featured?: string;
      collection?: string;
      q?: string;
      limit?: string;
    };

    const params:unknown[] = [];
    const conditions = ['p.active = 1'];

    if (query.brand) {
      conditions.push('p.brand_id = ?');
      params.push(query.brand);
    }
    if (query.category) {
      conditions.push('c.slug = ?');
      params.push(query.category);
    }
    if (query.featured === '1') conditions.push('p.featured = 1');
    if (query.collection === '1') conditions.push('p.collection_featured = 1');

    if (query.q?.trim()) {
      const term = `%${query.q.trim()}%`;
      conditions.push('(p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term);
    }

    const limit = Math.min(Math.max(Number(query.limit || 48), 1), 120);

    const [rows] = await pool.query<any[]>(
      `SELECT p.id, p.brand_id AS brandId, p.category_id AS categoryId, p.name, p.slug,
              p.sku, p.price, p.compare_at_price AS compareAtPrice,
              p.stock_qty AS stockQty, p.track_stock AS trackStock,
              p.sort_order AS sortOrder,
              p.image_url AS imageUrl, p.image_zoom AS imageZoom,
              p.image_position_x AS imagePositionX, p.image_position_y AS imagePositionY,
              p.image_blend_mode AS imageBlendMode, p.image_fit AS imageFit, p.image_contexts AS imageContexts, p.default_variant_sku AS defaultVariantSku,
              c.name AS categoryName, c.slug AS categorySlug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.sort_order ASC, p.featured DESC, p.id DESC
       LIMIT ${limit}`,
      params,
    );

    return attachPromotionPresentation(await enrichProductList(rows));
  });

  app.get('/api/products/:slug', async (request, reply) => {
    reply.header('Cache-Control', DETAIL_CACHE);
    const { slug } = request.params as { slug: string };
    const product = await loadPublicProductBySlug(slug);
    if (!product) return reply.code(404).send({ error: 'Producto no encontrado.' });
    return product;
  });
};

/** Both JSON API and SEO HTML use the *same* product query and promotion rules. */
export async function loadPublicProductBySlug(slug: string): Promise<any | null> {
    const [rows] = await pool.query<any[]>(
      `SELECT p.id, p.brand_id AS brandId, p.category_id AS categoryId, p.name, p.slug,
              p.short_description AS shortDescription, p.description,
              p.seo_title AS seoTitle, p.seo_description AS seoDescription,
              p.sku, p.price, p.compare_at_price AS compareAtPrice,
              p.wholesale_enabled AS wholesaleEnabled, p.wholesale_price AS wholesalePrice,
              p.wholesale_min_qty AS wholesaleMinQty,
              p.stock_qty AS stockQty, p.low_stock_threshold AS lowStockThreshold,
              p.track_stock AS trackStock, p.featured,
              p.collection_featured AS collectionFeatured, p.sort_order AS sortOrder,
              p.active, p.image_url AS imageUrl, p.image_zoom AS imageZoom,
              p.image_position_x AS imagePositionX, p.image_position_y AS imagePositionY,
              p.image_blend_mode AS imageBlendMode, p.image_fit AS imageFit, p.image_contexts AS imageContexts, p.default_variant_sku AS defaultVariantSku,
              c.name AS categoryName, c.slug AS categorySlug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.active = 1
       LIMIT 1`,
      [slug],
    );

    if (!rows.length) return null;
    const [product] = await attachPromotionPresentation(await enrichProductDetail(rows));
    return product || null;
}

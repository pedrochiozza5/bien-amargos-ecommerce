import mysql from 'mysql2/promise';
import 'dotenv/config';

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 12,
  maxIdle: 8,
  idleTimeout: 60_000,
  queueLimit: 0,
  decimalNumbers: true,
  charset: 'utf8mb4',
});

export async function dbHealth() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return rows;
}

export async function ensureV9Schema() {
  // Runtime migration is idempotent and additive only.
  const hasColumn = async (table:'products'|'product_variants'|'categories'|'product_images'|'product_variant_images', column:string) => {
    const [rows] = await pool.query<any[]>(
      `SELECT 1 ok
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?
       LIMIT 1`,
      [table,column],
    );
    return rows.length > 0;
  };

  const hasIndex = async (table:string, indexName:string) => {
    const [rows] = await pool.query<any[]>(
      `SELECT 1 ok
       FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME=?
       LIMIT 1`,
      [table,indexName],
    );
    return rows.length > 0;
  };

  if (!(await hasColumn('products','wholesale_enabled'))) {
    await pool.query('ALTER TABLE products ADD COLUMN wholesale_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER compare_at_price');
  }
  if (!(await hasColumn('products','wholesale_price'))) {
    await pool.query('ALTER TABLE products ADD COLUMN wholesale_price DECIMAL(12,2) NULL AFTER wholesale_enabled');
  }
  if (!(await hasColumn('products','wholesale_min_qty'))) {
    await pool.query('ALTER TABLE products ADD COLUMN wholesale_min_qty INT NOT NULL DEFAULT 6 AFTER wholesale_price');
  }
  if (!(await hasColumn('product_variants','wholesale_price'))) {
    await pool.query('ALTER TABLE product_variants ADD COLUMN wholesale_price DECIMAL(12,2) NULL AFTER compare_at_price');
  }

  // V11.2: non-destructive category crop controls; existing categories retain
  // their previous auto-fit framing and 50/50 positioning until explicitly edited.
  const categoryColumns: Array<[string,string]> = [
    ['image_position_x','TINYINT UNSIGNED NOT NULL DEFAULT 50'],
    ['image_position_y','TINYINT UNSIGNED NOT NULL DEFAULT 50'],
    ['image_zoom','DECIMAL(3,2) NOT NULL DEFAULT 1.00'],
    ['image_fit',"ENUM('auto','cover','contain') NOT NULL DEFAULT 'auto'"],
  ];
  for (const [column,definition] of categoryColumns) {
    if (!(await hasColumn('categories',column))) {
      await pool.query(`ALTER TABLE categories ADD COLUMN \`${column}\` ${definition}`);
    }
  }

  // V2.1 Product Studio: non-destructive placement metadata for every photo.
  const studioColumns: Array<[string,string,string]> = [
    ['products','image_fit',"VARCHAR(12) NOT NULL DEFAULT 'auto'"],
    ['products','default_variant_sku','VARCHAR(120) NULL'],
    ['product_variants','image_fit',"VARCHAR(12) NOT NULL DEFAULT 'auto'"],
    // V2.2: non-destructive, per-destination adjustments on a media association.
    ...(['products','product_variants','product_images','product_variant_images'] as const).map(table => [table,'image_contexts','TEXT NULL'] as [string,string,string]),
    ...(['product_images','product_variant_images'] as const).flatMap(table => ([
      [table,'image_zoom','DECIMAL(4,2) NOT NULL DEFAULT 1.00'],
      [table,'image_position_x','TINYINT UNSIGNED NOT NULL DEFAULT 50'],
      [table,'image_position_y','TINYINT UNSIGNED NOT NULL DEFAULT 50'],
      [table,'image_fit',"VARCHAR(12) NOT NULL DEFAULT 'auto'"],
    ] as Array<[string,string,string]>)),
  ];
  for (const [table,column,definition] of studioColumns) {
    if (!(await hasColumn(table as 'products'|'product_variants'|'categories'|'product_images'|'product_variant_images',column))) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  }

  const indexes:Array<[string,string,string]> = [
    ['products','idx_products_storefront','active, brand_id, sort_order, id'],
    ['products','idx_products_featured','active, featured, sort_order, id'],
    ['product_images','idx_product_images_product_sort','product_id, sort_order, id'],
    ['product_variants','idx_product_variants_storefront','product_id, archived, active, sort_order, id'],
    ['product_variant_images','idx_variant_images_variant_sort','variant_id, sort_order, id'],
    ['categories','idx_categories_storefront','active, brand_id, sort_order, id'],
  ];

  for (const [table,indexName,columns] of indexes) {
    if (!(await hasIndex(table,indexName))) {
      await pool.query(`ALTER TABLE \`${table}\` ADD INDEX \`${indexName}\` (${columns})`);
    }
  }
}

async function v30HasColumn(table: string, column: string) {
  const [rows] = await pool.query<any[]>(
    `SELECT 1 ok FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=? LIMIT 1`,
    [table, column],
  );
  return rows.length > 0;
}

async function v30HasIndex(table: string, indexName: string) {
  const [rows] = await pool.query<any[]>(
    `SELECT 1 ok FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME=? LIMIT 1`,
    [table, indexName],
  );
  return rows.length > 0;
}

async function v30AddColumn(table: string, column: string, definition: string) {
  if (!(await v30HasColumn(table, column))) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function v30AddIndex(table: string, indexName: string, columns: string) {
  if (!(await v30HasIndex(table, indexName))) {
    await pool.query(`ALTER TABLE \`${table}\` ADD INDEX \`${indexName}\` (${columns})`);
  }
}

async function v30AddUniqueIndex(table: string, indexName: string, columns: string) {
  if (!(await v30HasIndex(table, indexName))) {
    await pool.query(`ALTER TABLE \`${table}\` ADD UNIQUE INDEX \`${indexName}\` (${columns})`);
  }
}

/**
 * V3.0 Marketing Studio is a strictly additive migration.  It intentionally
 * does not seed, backfill, remove, or rewrite any business records, and can be
 * safely retried when a Hostinger deploy restarts halfway through schema setup.
 */
export async function ensureV30MarketingSchema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS marketing_campaigns (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    brand_id VARCHAR(32) NULL,
    description TEXT NULL,
    campaign_type VARCHAR(80) NOT NULL DEFAULT 'campaign',
    lifecycle VARCHAR(20) NOT NULL DEFAULT 'draft',
    starts_at DATETIME NULL,
    ends_at DATETIME NULL,
    priority INT NOT NULL DEFAULT 0,
    cta_href VARCHAR(500) NULL,
    created_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS campaign_products (
    campaign_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (campaign_id, product_id),
    KEY idx_campaign_products_product (product_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS campaign_categories (
    campaign_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (campaign_id, category_id),
    KEY idx_campaign_categories_category (category_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS promotions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    brand_id VARCHAR(32) NULL,
    campaign_id BIGINT UNSIGNED NULL,
    description TEXT NULL,
    promotion_type VARCHAR(20) NOT NULL,
    value DECIMAL(12,2) NOT NULL DEFAULT 0,
    minimum_price DECIMAL(12,2) NULL,
    priority INT NOT NULL DEFAULT 0,
    stackable TINYINT(1) NOT NULL DEFAULT 0,
    lifecycle VARCHAR(20) NOT NULL DEFAULT 'draft',
    starts_at DATETIME NULL,
    ends_at DATETIME NULL,
    created_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS promotion_products (
    promotion_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (promotion_id, product_id),
    KEY idx_promotion_products_product (product_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS promotion_variants (
    promotion_id BIGINT UNSIGNED NOT NULL,
    variant_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (promotion_id, variant_id),
    KEY idx_promotion_variants_variant (variant_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS promotion_categories (
    promotion_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (promotion_id, category_id),
    KEY idx_promotion_categories_category (category_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await pool.query(`CREATE TABLE IF NOT EXISTS commerce_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    event_type VARCHAR(40) NOT NULL,
    brand_id VARCHAR(32) NULL,
    campaign_id BIGINT UNSIGNED NULL,
    product_id BIGINT UNSIGNED NULL,
    occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_commerce_events_type_time (event_type, occurred_at),
    KEY idx_commerce_events_campaign_time (campaign_id, occurred_at),
    KEY idx_commerce_events_product_time (product_id, occurred_at),
    KEY idx_commerce_events_brand_time (brand_id, occurred_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await v30AddColumn('home_banners', 'campaign_id', 'BIGINT UNSIGNED NULL');
  await v30AddColumn('home_banners', 'starts_at', 'DATETIME NULL');
  await v30AddColumn('home_banners', 'ends_at', 'DATETIME NULL');
  await v30AddColumn('home_banners', 'publication_state', "VARCHAR(20) NOT NULL DEFAULT 'published'");
  await v30AddColumn('orders', 'discount_total', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await v30AddColumn('order_items', 'base_unit_price', 'DECIMAL(12,2) NULL');
  await v30AddColumn('order_items', 'promotion_id', 'BIGINT UNSIGNED NULL');
  await v30AddColumn('order_items', 'promotion_name', 'VARCHAR(190) NULL');
  await v30AddColumn('order_items', 'discount_amount', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await v30AddColumn('order_items', 'promotion_snapshot', 'JSON NULL');
  // Enables Media Studio to reject an exact duplicate without altering any
  // existing library item. The upload route can fill it opportunistically.
  await v30AddColumn('media_assets', 'sha256', 'CHAR(64) NULL');

  await v30AddIndex('marketing_campaigns', 'idx_campaigns_live', 'lifecycle, starts_at, ends_at, priority');
  await v30AddIndex('marketing_campaigns', 'idx_campaigns_brand', 'brand_id, lifecycle');
  await v30AddIndex('promotions', 'idx_promotions_live', 'lifecycle, starts_at, ends_at, priority');
  await v30AddIndex('promotions', 'idx_promotions_brand', 'brand_id, lifecycle');
  await v30AddIndex('promotions', 'idx_promotions_campaign', 'campaign_id');
  await v30AddIndex('home_banners', 'idx_home_banners_publication', 'publication_state, starts_at, ends_at, campaign_id');
  await v30AddUniqueIndex('media_assets', 'uniq_media_sha256', 'sha256');

}

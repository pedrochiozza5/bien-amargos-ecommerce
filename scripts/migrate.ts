/**
 * Applies the additive V3.0 schema migration exactly once per database.
 *
 * Usage (from the project root):
 *   npx tsx scripts/migrate.ts
 *   npx tsx scripts/migrate.ts --dry-run
 *   npx tsx scripts/migrate.ts --verify
 *
 * It deliberately does not run seeds, create demo data, alter uploads or
 * execute historical content updates. MySQL DDL commits implicitly, so a
 * failed run can be safely repeated: V3_0_COMMERCE_EXPERIENCE.sql is
 * idempotent and the migration ledger is written only after it succeeds.
 */
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';

const migrationId = 'V3_0_COMMERCE_EXPERIENCE';
const migrationPath = path.resolve(process.cwd(), 'database', 'migrations', `${migrationId}.sql`);
const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const verifyOnly = args.has('--verify');

if ([...args].some(arg => !['--dry-run', '--verify'].includes(arg))) {
  throw new Error('Uso: npx tsx scripts/migrate.ts [--dry-run|--verify]');
}
if (dryRun && verifyOnly) throw new Error('Usá --dry-run o --verify, no ambos.');

const required = ['DB_HOST', 'DB_USER', 'DB_NAME'] as const;
const missing = required.filter(key => !process.env[key]?.trim());
if (missing.length) throw new Error(`Faltan variables de entorno: ${missing.join(', ')}.`);

const sql = await readFile(migrationPath, 'utf8');
const checksum = createHash('sha256').update(sql).digest('hex');

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
  multipleStatements: true,
});

async function tableExists(table: string) {
  const [rows] = await connection.query<any[]>(
    `SELECT 1 AS ok
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     LIMIT 1`,
    [table],
  );
  return rows.length > 0;
}

async function verify() {
  const requiredTables = [
    'marketing_campaigns', 'campaign_products', 'campaign_categories', 'promotions',
    'promotion_products', 'promotion_variants', 'promotion_categories', 'commerce_events',
  ];
  const missingTables = [] as string[];
  for (const table of requiredTables) if (!(await tableExists(table))) missingTables.push(table);

  const [columns] = await connection.query<any[]>(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND ((TABLE_NAME = 'home_banners' AND COLUMN_NAME IN ('campaign_id', 'starts_at', 'ends_at', 'publication_state'))
         OR (TABLE_NAME = 'order_items' AND COLUMN_NAME IN ('promotion_id', 'promotion_snapshot', 'base_unit_price', 'promotion_name', 'discount_amount'))
         OR (TABLE_NAME = 'orders' AND COLUMN_NAME = 'discount_total')
         OR (TABLE_NAME = 'media_assets' AND COLUMN_NAME = 'sha256'))`,
  );
  const found = new Set(columns.map(row => `${row.tableName}.${row.columnName}`));
  const requiredColumns = [
    'home_banners.campaign_id', 'home_banners.starts_at', 'home_banners.ends_at', 'home_banners.publication_state',
    'order_items.promotion_id', 'order_items.promotion_snapshot', 'order_items.base_unit_price', 'order_items.promotion_name', 'order_items.discount_amount',
    'orders.discount_total', 'media_assets.sha256',
  ];
  const missingColumns = requiredColumns.filter(column => !found.has(column));
  if (missingTables.length || missingColumns.length) {
    throw new Error(`Verificación V3 incompleta. Tablas: ${missingTables.join(', ') || 'ok'}. Columnas: ${missingColumns.join(', ') || 'ok'}.`);
  }
}

let lockHeld = false;
try {
  const ledgerExists = await tableExists('schema_migrations');

  // A dry run must be truly read-only: it does not create the ledger, obtain
  // a lock or execute a statement from the migration file.
  if (dryRun) {
    let previous: any[] = [];
    if (ledgerExists) {
      const [rows] = await connection.query<any[]>(
        'SELECT checksum, applied_at AS appliedAt FROM schema_migrations WHERE id = ? LIMIT 1', [migrationId],
      );
      previous = rows;
    }
    console.log(`DRY RUN: se aplicaría ${migrationId} en la base configurada (${process.env.DB_NAME}).`);
    console.log(`Checksum: ${checksum}`);
    console.log(previous.length ? `Estado: ya registrada (${previous[0].appliedAt}); se validará checksum al ejecutar.` : 'Estado: pendiente; se creará el ledger y se aplicará SQL aditiva.');
  } else {
    if (verifyOnly && !ledgerExists) throw new Error('No existe schema_migrations; V3 todavía no fue aplicada por este procedimiento.');
    if (!ledgerExists) {
      await connection.query(
        `CREATE TABLE schema_migrations (
          id VARCHAR(120) NOT NULL PRIMARY KEY,
          checksum CHAR(64) NOT NULL,
          applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          applied_by VARCHAR(120) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      );
    }

    if (verifyOnly) {
      const [applied] = await connection.query<any[]>(
        'SELECT checksum, applied_at AS appliedAt FROM schema_migrations WHERE id = ? LIMIT 1', [migrationId],
      );
      if (!applied.length) throw new Error(`La migración ${migrationId} todavía no figura como aplicada.`);
      if (String(applied[0].checksum) !== checksum) throw new Error(`El checksum registrado para ${migrationId} no coincide con el archivo fuente. No continúes sin revisar el release.`);
      await verify();
      console.log(`✓ ${migrationId} verificada (${applied[0].appliedAt}).`);
    } else {
      const [[lock]] = await connection.query<any[]>('SELECT GET_LOCK(?, 60) AS locked', ['bien_amargos_schema_migration']);
      if (Number(lock?.locked) !== 1) throw new Error('No se pudo obtener el bloqueo de migración. Hay otra actualización en curso.');
      lockHeld = true;
      const [applied] = await connection.query<any[]>(
        'SELECT checksum, applied_at AS appliedAt FROM schema_migrations WHERE id = ? LIMIT 1', [migrationId],
      );
      if (applied.length) {
        if (String(applied[0].checksum) !== checksum) throw new Error(`El checksum registrado para ${migrationId} no coincide con el archivo fuente. La migración no se reejecutó.`);
        await verify();
        console.log(`✓ ${migrationId} ya estaba aplicada; estructura verificada.`);
      } else {
        await connection.query(sql);
        await connection.query(
          'INSERT INTO schema_migrations (id, checksum, applied_by) VALUES (?, ?, ?)',
          [migrationId, checksum, process.env.DEPLOYMENT_ID?.slice(0, 120) || 'manual'],
        );
        await verify();
        console.log(`✓ ${migrationId} aplicada y verificada.`);
      }
    }
  }
} finally {
  if (lockHeld) {
    try { await connection.query('SELECT RELEASE_LOCK(?)', ['bien_amargos_schema_migration']); } catch { /* close also releases it */ }
  }
  await connection.end();
}

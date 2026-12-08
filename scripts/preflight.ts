/**
 * Read-only deployment preflight for Hostinger/Node 22.
 *
 * Usage:
 *   npx tsx scripts/preflight.ts
 *   npx tsx scripts/preflight.ts --db
 *
 * --db only reads metadata and SELECT 1. It never creates tables, writes
 * settings, touches uploads, starts the app or sends WhatsApp messages.
 */
import 'dotenv/config';
import { access, constants } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const checkDb = process.argv.slice(2).includes('--db');
const unknown = process.argv.slice(2).filter(arg => arg !== '--db');
if (unknown.length) throw new Error('Uso: npx tsx scripts/preflight.ts [--db]');

const errors: string[] = [];
const warnings: string[] = [];
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < 22) errors.push(`Node ${process.versions.node} detectado; se requiere Node.js 22 o posterior.`);

const required = ['DB_HOST', 'DB_USER', 'DB_NAME'] as const;
for (const key of required) if (!process.env[key]?.trim()) errors.push(`Falta ${key}.`);
if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET?.length || 0) < 32) errors.push('JWT_SECRET debe tener al menos 32 caracteres en producción.');
if (process.env.NODE_ENV === 'production' && !process.env.ORDER_WHATSAPP?.replace(/\D/g, '')) warnings.push('ORDER_WHATSAPP no está definido; se usará el valor configurado en la base o un fallback. Confirmalo antes de publicar.');
if (process.env.NODE_ENV === 'production' && (process.env.CRON_SECRET?.length || 0) < 24) warnings.push('CRON_SECRET no está definido o es corto. El cron autenticado quedará bloqueado hasta configurarlo.');

const uploadDir = process.env.UPLOAD_DIR?.trim();
if (uploadDir) {
  try { await access(uploadDir, constants.R_OK | constants.W_OK); }
  catch { errors.push(`UPLOAD_DIR no es legible/escribible: ${uploadDir}`); }
} else if (process.env.NODE_ENV === 'production') {
  warnings.push('UPLOAD_DIR no está definido. El runtime usará su directorio persistente por defecto; confirmá que Hostinger preserve ese directorio entre releases.');
}

if (checkDb && !errors.length) {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
  });
  try {
    const [[db]] = await connection.query<any[]>('SELECT DATABASE() AS name, VERSION() AS version, @@time_zone AS timeZone');
    const expected = ['brands', 'products', 'product_variants', 'orders', 'order_items', 'home_banners', 'media_assets', 'materos_locations'];
    const [rows] = await connection.query<any[]>(
      `SELECT TABLE_NAME AS tableName FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${expected.map(() => '?').join(',')})`, expected,
    );
    const available = new Set(rows.map(row => String(row.tableName)));
    const missingTables = expected.filter(table => !available.has(table));
    if (missingTables.length) errors.push(`Faltan tablas base: ${missingTables.join(', ')}.`);
    console.log(`Base conectada: ${db.name} · ${db.version} · zona MySQL: ${db.timeZone}`);
  } catch (error: any) {
    errors.push(`No se pudo verificar MySQL: ${error?.message || 'error desconocido'}`);
  } finally {
    await connection.end();
  }
}

if (warnings.length) for (const warning of warnings) console.warn(`ADVERTENCIA: ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`ERROR: ${error}`);
  process.exitCode = 1;
} else {
  console.log(`✓ Preflight correcto: Node ${process.versions.node}${checkDb ? ' y lectura de MySQL' : ''}.`);
}

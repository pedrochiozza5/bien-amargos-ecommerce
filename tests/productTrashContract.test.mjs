import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const text = (name) => readFileSync(new URL(name,root),'utf8');
const api=text('server/routes/admin.ts');
const ui=text('src/pages/admin/AdminProducts.tsx');
const sql=text('database/migrations/V3_0_14_1_PRODUCTS_TRASH.sql');
const publicCatalog=text('server/routes/catalog.ts');

test('La papelera distingue productos activos de eliminados y exige permiso',()=>{
  assert.match(api,/trash==='1'/);
  assert.match(api,/products\.archive/);
  assert.match(api,/WHERE p\.deleted_at IS (?:NOT )?NULL/);
  assert.match(api,/WHERE p\.deleted_at IS NULL/);
});

test('Eliminar no ejecuta DELETE SQL ni borra archivos',()=>{
  const block=api.slice(api.indexOf("app.delete('/api/admin/products/:id'"),api.indexOf("app.post('/api/admin/products/:id/restore'"));
  assert.match(block,/UPDATE products SET deleted_at=NOW\(\),deleted_was_active=active,active=0/);
  assert.doesNotMatch(block,/DELETE FROM products|unlink\(/i);
  assert.match(block,/requirePermission\('products.archive'\)/);
  assert.match(block,/canAccessBrand/);
  assert.match(block,/beginTransaction/);
});

test('Restaurar devuelve el estado de publicación anterior',()=>{
  assert.match(api,/UPDATE products SET active=COALESCE\(deleted_was_active,0\),deleted_at=NULL,deleted_was_active=NULL/);
  assert.match(api,/product\.restore/);
});

test('La interfaz solicita confirmación y ofrece recuperar',()=>{
  assert.match(ui,/confirmation\.trim\(\)!==pendingDelete\.name\.trim\(\)/);
  assert.match(ui,/Eliminando…/);
  assert.match(ui,/Papelera/);
  assert.match(ui,/Restaurar/);
  assert.match(ui,/apiSend\(`\/api\/admin\/products\/\$\{id\}`,'DELETE'\)/);
});

test('La migración es aditiva y el catálogo público oculta lo inactivo',()=>{
  assert.match(sql,/information_schema\.COLUMNS/);
  assert.match(sql,/ADD COLUMN `deleted_at`/);
  assert.match(sql,/ADD COLUMN `deleted_was_active`/);
  assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE TABLE|DELETE FROM products/i);
  assert.match(publicCatalog,/p\.active = 1/);
});

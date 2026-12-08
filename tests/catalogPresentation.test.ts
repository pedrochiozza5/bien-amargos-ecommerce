import test from 'node:test';
import assert from 'node:assert/strict';
import { activeProductVariants, displayPrice, productHasStock } from '../src/lib/catalogPresentation.ts';
import type { Product } from '../src/lib/types.ts';

const base: Product = {
  id: 31, brandId: 'amargos', name: 'Mate ejemplo', slug: 'mate-ejemplo',
  sku: 'BA-31', price: 50000, compareAtPrice: 80000, stockQty: 0,
  lowStockThreshold: 2, trackStock: true, featured: false, hasVariants: true,
  variants: [
    { id: 1, name: 'Color', value: 'Azul', sku: 'AZ', colorHex: '#0055ff', price: 10400, compareAtPrice: null, stockQty: 2, trackStock: true, lowStockThreshold: 1, active: true },
    { id: 2, name: 'Color', value: 'Beige', sku: 'BG', price: 1010, compareAtPrice: null, stockQty: 5, trackStock: true, lowStockThreshold: 1, active: true },
  ],
};

test('unselected multi-variant product shows a starting price, never a fabricated discount', () => {
  assert.deepEqual(displayPrice(base), { price: 1010, compare: 0, discount: 0, isStartingAt: true });
});

test('explicit variant price does not inherit an unrelated product compare-at price', () => {
  assert.deepEqual(displayPrice(base, base.variants![0]), { price: 10400, compare: 0, discount: 0, isStartingAt: false });
});

test('legitimate variant discount is calculated from that variant only', () => {
  const variant = { ...base.variants![0], price: 8000, compareAtPrice: 10000 };
  assert.deepEqual(displayPrice(base, variant), { price: 8000, compare: 10000, discount: 20, isStartingAt: false });
});

test('stock filter includes variants and products with stock tracking disabled', () => {
  assert.equal(productHasStock(base), true);
  assert.equal(productHasStock({ ...base, variants: [], hasVariants: true }), false);
  assert.equal(productHasStock({ ...base, variants: [], hasVariants: false, trackStock: false }), true);
  assert.equal(productHasStock({ ...base, variants: base.variants!.map(v => ({ ...v, stockQty: 0 })) }), false);
  assert.equal(productHasStock({ ...base, variants: base.variants!.map(v => ({ ...v, stockQty: 0, trackStock: false })) }), true);
});

test('active variants exclude discontinued choices', () => {
  assert.equal(activeProductVariants({ ...base, variants: [{ ...base.variants![0], active: false }, base.variants![1]] }).length, 1);
});

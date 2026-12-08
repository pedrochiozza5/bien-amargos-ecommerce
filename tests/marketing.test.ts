import test from 'node:test';
import assert from 'node:assert/strict';
import { loadActivePromotions, normalizeArgentinaDate, resolvePromotionFromRules, type PromotionRule } from '../server/lib/marketing.ts';

function rule(overrides: Partial<PromotionRule> = {}): PromotionRule {
  return {
    id: 1,
    name: 'Regla',
    brandId: 'amargos',
    type: 'percent',
    value: 10,
    minimumPrice: null,
    priority: 10,
    stackable: false,
    productIds: new Set(),
    variantIds: new Set(),
    categoryIds: new Set(),
    ...overrides,
  };
}

test('a non-stackable promotion uses the highest-priority eligible rule only', () => {
  const quote = resolvePromotionFromRules([
    rule({ id: 1, name: '20%', value: 20, priority: 20, stackable: false }),
    rule({ id: 2, name: 'extra', value: 15, priority: 10, stackable: false }),
  ], { productId: 1, brandId: 'amargos', basePrice: 10_000 });

  assert.equal(quote.finalPrice, 8000);
  assert.equal(quote.discount, 2000);
  assert.equal(quote.promotionId, 1);
  assert.equal(quote.applied.length, 1);
});

test('an explicitly stackable rule can compose with the next valid rule', () => {
  const quote = resolvePromotionFromRules([
    rule({ id: 1, name: '10%', value: 10, stackable: true }),
    rule({ id: 2, name: '$500', type: 'fixed', value: 500, stackable: false }),
  ], { productId: 1, brandId: 'amargos', basePrice: 10_000 });

  assert.equal(quote.finalPrice, 8500);
  assert.equal(quote.discount, 1500);
  assert.deepEqual(quote.applied.map(item => item.id), [1, 2]);
});

test('variant and minimum-price rules do not leak to unrelated items or below a floor', () => {
  const quote = resolvePromotionFromRules([
    rule({ id: 1, type: 'fixed', value: 900, minimumPrice: 300, variantIds: new Set([88]) }),
    rule({ id: 2, type: 'fixed', value: 900, minimumPrice: 300, variantIds: new Set([99]) }),
  ], { productId: 1, variantId: 88, brandId: 'amargos', basePrice: 1000 });

  assert.equal(quote.finalPrice, 300);
  assert.equal(quote.promotionId, 1);
  assert.equal(quote.applied.length, 1);
});

test('a promotion can never increase an item price or block a later valid discount', () => {
  const quote = resolvePromotionFromRules([
    rule({ id: 1, type: 'price', value: 2_000, minimumPrice: 1_500, stackable: false }),
    rule({ id: 2, type: 'fixed', value: 100, stackable: false }),
  ], { productId: 1, brandId: 'amargos', basePrice: 1_000 });

  assert.equal(quote.finalPrice, 900);
  assert.equal(quote.discount, 100);
  assert.equal(quote.promotionId, 2);
  assert.deepEqual(quote.applied.map(item => item.id), [2]);
});

test('a V2 schema skips V3 promotions without hiding a connection failure', async () => {
  const unavailableDb = {
    query: async () => {
      const error = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), { code: 'ECONNREFUSED' });
      throw error;
    },
  };
  await assert.rejects(() => loadActivePromotions(unavailableDb as any), { code: 'ECONNREFUSED' });

  const legacyDb = {
    query: async () => {
      const error = Object.assign(new Error("Table 'shop.promotions' doesn't exist"), { code: 'ER_NO_SUCH_TABLE', errno: 1146 });
      throw error;
    },
  };
  assert.deepEqual(await loadActivePromotions(legacyDb as any), []);
});

test('marketing datetimes remain Argentina wall-clock values', () => {
  assert.equal(normalizeArgentinaDate('2026-11-13T09:05'), '2026-11-13 09:05:00');
  assert.equal(normalizeArgentinaDate(null), null);
  assert.throws(() => normalizeArgentinaDate('2026/11/13'), /formato/i);
});

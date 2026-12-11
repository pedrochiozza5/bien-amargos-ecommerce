import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getMercadoPagoMerchant,
  mercadoPagoBrandAvailability,
  paymentBrandFromItems,
} from '../server/lib/mercadoPagoAccounts.js';

const twoMerchants = {
  MP_PAYMENTS_ENABLED: 'true',
  MP_ENVIRONMENT: 'test',
  MP_AMARGOS_ENABLED: 'true',
  MP_ENYERBADOS_ENABLED: 'true',
  MP_AMARGOS_ACCESS_TOKEN: 'TEST-access-token-amargos',
  MP_AMARGOS_WEBHOOK_SECRET: 'test-webhook-amargos',
  MP_AMARGOS_SELLER_USER_ID: '11111',
  MP_ENYERBADOS_ACCESS_TOKEN: 'TEST-access-token-enyerbados',
  MP_ENYERBADOS_WEBHOOK_SECRET: 'test-webhook-enyerbados',
  MP_ENYERBADOS_SELLER_USER_ID: '22222',
};

test('every brand routes to its own merchant', () => {
  const a = getMercadoPagoMerchant('amargos', twoMerchants);
  const b = getMercadoPagoMerchant('enyerbados', twoMerchants);
  assert.equal(a?.sellerUserId, '11111');
  assert.equal(b?.sellerUserId, '22222');
  assert.notEqual(a?.accessToken, b?.accessToken);
});

test('disabled by default, even with credentials', () => {
  assert.deepEqual(mercadoPagoBrandAvailability({ ...twoMerchants, MP_PAYMENTS_ENABLED: 'false' }), {
    amargos: false, enyerbados: false,
  });
});

test('a brand can remain disabled while the other is active', () => {
  const env = { ...twoMerchants, MP_ENYERBADOS_ENABLED: 'false' };
  assert.equal(getMercadoPagoMerchant('enyerbados', env), null);
  assert.equal(getMercadoPagoMerchant('amargos', env)?.sellerUserId, '11111');
});

test('missing credentials never fall back to the other merchant', () => {
  const env = { ...twoMerchants, MP_ENYERBADOS_ACCESS_TOKEN: '' };
  assert.equal(getMercadoPagoMerchant('enyerbados', env), null);
  assert.equal(getMercadoPagoMerchant('amargos', env)?.sellerUserId, '11111');
});

test('duplicate seller ID or access token is rejected', () => {
  assert.throws(
    () => getMercadoPagoMerchant('amargos', { ...twoMerchants, MP_ENYERBADOS_SELLER_USER_ID: '11111' }),
    /distintos titulares/,
  );
  assert.throws(
    () => getMercadoPagoMerchant('amargos', { ...twoMerchants, MP_ENYERBADOS_ACCESS_TOKEN: 'TEST-access-token-amargos' }),
    /mismo Access Token/,
  );
});

test('only single-brand paid orders are allowed', () => {
  assert.equal(paymentBrandFromItems(['amargos', 'amargos']), 'amargos');
  assert.equal(paymentBrandFromItems(['enyerbados']), 'enyerbados');
  assert.throws(() => paymentBrandFromItems(['amargos', 'enyerbados']), /por separado/);
  assert.throws(() => paymentBrandFromItems([]), /por marca/);
  assert.throws(() => paymentBrandFromItems(['desconocida']), /por marca/);
});

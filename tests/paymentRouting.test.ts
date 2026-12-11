import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePaymentSeller, amountInCents, matchesPayment } from '../server/lib/paymentRouting.js';

const a = { seller: 'seller_a', enabled: true } as const;
const b = { seller: 'seller_b', enabled: true } as const;

test('single seller checkout resolves server-side', () => {
  assert.deepEqual(resolvePaymentSeller([a,a]), { ok: true, seller: 'seller_a' });
  assert.deepEqual(resolvePaymentSeller([b]), { ok: true, seller: 'seller_b' });
});
test('empty, unknown, disabled and mixed sellers are blocked', () => {
  assert.deepEqual(resolvePaymentSeller([]), { ok: false, reason: 'empty' });
  assert.deepEqual(resolvePaymentSeller([{ seller:null, enabled:true }]), { ok:false, reason:'unassigned' });
  assert.deepEqual(resolvePaymentSeller([{ ...a, enabled:false }]), { ok:false, reason:'disabled' });
  assert.deepEqual(resolvePaymentSeller([a,b]), { ok:false, reason:'mixed_sellers' });
});
test('money uses integer cents and rejects invalid input', () => {
  assert.equal(amountInCents('1250.09'),125009);
  assert.equal(amountInCents(1250.1),125010);
  for (const invalid of ['-1','1.001','NaN','1e3','', '999999999999999999999']) assert.throws(() => amountInCents(invalid));
});
test('only a verified approved payment for the exact seller, amount and environment matches', () => {
  const expected = { reference:'attempt-1',collectorId:'1234',amount:'200.00',liveMode:false };
  const actual = { external_reference:'attempt-1',collector_id:1234,currency_id:'ARS',transaction_amount:200,status:'approved',live_mode:false };
  assert.equal(matchesPayment(expected, actual), true);
  for (const change of [{collector_id:5678},{external_reference:'other'},{transaction_amount:199.99},{currency_id:'USD'},{status:'pending'},{live_mode:true},{transaction_amount:null},{transaction_amount:'200.001'}]) {
    assert.equal(matchesPayment(expected,{...actual,...change}),false);
  }
});

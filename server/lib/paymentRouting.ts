/** V4.2 foundation. No payment routes or live charges are enabled by this module. */
export type SellerKey = 'seller_a' | 'seller_b';
export type SellerAssignment = { seller: SellerKey | null; enabled: boolean };
export type RoutingResult =
  | { ok: true; seller: SellerKey }
  | { ok: false; reason: 'empty' | 'unassigned' | 'disabled' | 'mixed_sellers' };

export function resolvePaymentSeller(items: readonly SellerAssignment[]): RoutingResult {
  if (!items.length) return { ok: false, reason: 'empty' };
  if (items.some(item => !item.seller)) return { ok: false, reason: 'unassigned' };
  if (items.some(item => !item.enabled)) return { ok: false, reason: 'disabled' };
  const seller = items[0].seller!;
  if (items.some(item => item.seller !== seller)) return { ok: false, reason: 'mixed_sellers' };
  return { ok: true, seller };
}

/** Convert database DECIMAL strings or API numbers to exact minor units. */
export function amountInCents(value: string | number): number {
  const raw = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error('Invalid monetary amount');
  const [whole, fraction = ''] = raw.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Invalid monetary amount');
  return cents;
}

export type ExpectedPayment = {
  reference: string;
  collectorId: string;
  amount: string | number;
  liveMode: boolean;
};
export type ProviderPayment = {
  external_reference?: unknown;
  collector_id?: unknown;
  currency_id?: unknown;
  transaction_amount?: unknown;
  status?: unknown;
  live_mode?: unknown;
};

/** Use only on provider-fetched data, never on browser redirects or webhook body. */
export function matchesPayment(expected: ExpectedPayment, actual: ProviderPayment): boolean {
  try {
    if (!expected.reference || !/^\d+$/.test(expected.collectorId)) return false;
    if (typeof actual.transaction_amount !== 'string' && typeof actual.transaction_amount !== 'number') return false;
    if (typeof actual.collector_id !== 'string' && typeof actual.collector_id !== 'number') return false;
    const cents = amountInCents(expected.amount);
    return cents > 0 && actual.external_reference === expected.reference
      && String(actual.collector_id) === expected.collectorId
      && actual.currency_id === 'ARS' && actual.live_mode === expected.liveMode
      && actual.status === 'approved' && amountInCents(actual.transaction_amount) === cents;
  } catch { return false; }
}

/**
 * Bien Amargos V4.2: merchant routing for Mercado Pago.
 *
 * SERVER ONLY: Never import this module into Vite/browser code or return
 * access tokens / webhook secrets in an API response.
 *
 * No payments are activated by adding this file. The checkout and webhook
 * integration must be completed and tested before enabling the feature flag.
 */
export const PAYMENT_BRANDS = ['amargos', 'enyerbados'] as const;
export type PaymentBrand = (typeof PAYMENT_BRANDS)[number];

type PaymentEnvironment = 'test' | 'production';

export interface MercadoPagoMerchant {
  brand: PaymentBrand;
  environment: PaymentEnvironment;
  accessToken: string;
  webhookSecret: string;
  sellerUserId: string;
}

export function paymentBrandFromItems(brandIds: readonly string[]): PaymentBrand {
  const unique = [...new Set(brandIds)];
  if (unique.length !== 1 || !PAYMENT_BRANDS.includes(unique[0] as PaymentBrand)) {
    throw new Error('Para pagar online, armá un pedido por marca. Los productos de Bien Amargos y Bien Yerbados se cobran por separado.');
  }
  return unique[0] as PaymentBrand;
}

/**
 * Fail closed: every brand requires its own credentials and its own seller ID.
 * A missing or invalid merchant never falls back to the other brand's account.
 */
export function getMercadoPagoMerchant(
  brand: PaymentBrand,
  env: NodeJS.ProcessEnv = process.env,
): MercadoPagoMerchant | null {
  if (env.MP_PAYMENTS_ENABLED !== 'true') return null;
  if (!PAYMENT_BRANDS.includes(brand)) throw new Error('Marca de pago no válida');

  const environment: PaymentEnvironment = env.MP_ENVIRONMENT === 'production' ? 'production' : 'test';
  const prefix = brand === 'amargos' ? 'MP_AMARGOS' : 'MP_ENYERBADOS';
  if (env[`${prefix}_ENABLED`] !== 'true') return null;
  const otherPrefix = brand === 'amargos' ? 'MP_ENYERBADOS' : 'MP_AMARGOS';
  const accessToken = env[`${prefix}_ACCESS_TOKEN`]?.trim() || '';
  const webhookSecret = env[`${prefix}_WEBHOOK_SECRET`]?.trim() || '';
  const sellerUserId = env[`${prefix}_SELLER_USER_ID`]?.trim() || '';
  if (!accessToken || !webhookSecret || !/^[0-9]+$/.test(sellerUserId)) return null;

  // This installation intentionally handles two independent sellers.
  // Fail closed on accidental cross-brand credential reuse.
  if (accessToken === env[`${otherPrefix}_ACCESS_TOKEN`]?.trim()) {
    throw new Error('Las dos marcas no pueden usar el mismo Access Token en el modo de cobros separados.');
  }
  if (sellerUserId === env[`${otherPrefix}_SELLER_USER_ID`]?.trim()) {
    throw new Error('Las dos marcas deben tener distintos titulares de Mercado Pago.');
  }

  return { brand, environment, accessToken, webhookSecret, sellerUserId };
}

/** Public-safe status: secrets must never be exposed via this projection. */
export function mercadoPagoBrandAvailability(
  env: NodeJS.ProcessEnv = process.env,
): Record<PaymentBrand, boolean> {
  const enabled = env.MP_PAYMENTS_ENABLED === 'true';
  if (!enabled) return { amargos: false, enyerbados: false };
  return {
    amargos: getMercadoPagoMerchant('amargos', env) !== null,
    enyerbados: getMercadoPagoMerchant('enyerbados', env) !== null,
  };
}

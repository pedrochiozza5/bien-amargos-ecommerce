import type { BrandId } from './types';

export type CommerceEventType =
  | 'campaign_view'
  | 'campaign_click'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'whatsapp_click';

type CommerceEvent = {
  eventType: CommerceEventType;
  brandId: BrandId;
  campaignId?: number | null;
  productId?: number | null;
};

/**
 * Records only aggregate commercial behavior. It deliberately omits visitor
 * identifiers, URLs, cart contents, IP addresses, and any checkout fields.
 * Failure is invisible to the shopper: analytics must never interrupt buying.
 */
export function trackCommerceEvent(event: CommerceEvent, onceKey?: string) {
  if (typeof window === 'undefined') return;
  if (onceKey) {
    const storageKey = `ba-commerce-event:${onceKey}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, '1');
    } catch {
      // Private/restricted browser storage is optional for analytics only.
    }
  }

  const body = JSON.stringify({
    eventType: event.eventType,
    brandId: event.brandId,
    ...(event.campaignId ? { campaignId: event.campaignId } : {}),
    ...(event.productId ? { productId: event.productId } : {}),
  });

  void fetch('/api/events', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

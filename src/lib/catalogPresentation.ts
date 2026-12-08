import type { Product, ProductVariant } from './types';

/** One consistent pricing policy for cards and details; the API is still authoritative at checkout. */
export function activeProductVariants(product: Product): ProductVariant[] {
  return (product.variants || []).filter(variant => Boolean(variant.active));
}

export function productHasStock(product: Product): boolean {
  const variants = activeProductVariants(product);
  if (product.hasVariants && variants.length === 0) return false;
  if (variants.length) return variants.some(variant => !variant.trackStock || Number(variant.stockQty) > 0);
  return !product.trackStock || Number(product.stockQty) > 0;
}

export function displayPrice(product: Product, variant?: ProductVariant | null) {
  const variants = activeProductVariants(product);
  const hasOptions = Boolean(product.hasVariants || variants.length);
  const available = variants.filter(v => !v.trackStock || Number(v.stockQty) > 0);
  const eligible = available.length ? available : variants;
  const effectiveFor = (candidate?: ProductVariant | null) => {
    const regular = Number(candidate?.price ?? product.price);
    const supplied = Number(candidate?.effectivePrice ?? (candidate ? undefined : product.effectivePrice));
    // The API owns promotions. Ignore malformed or higher "effective" values
    // rather than manufacturing a price/discount in the browser.
    return Number.isFinite(supplied) && supplied >= 0 && supplied <= regular ? supplied : regular;
  };
  // Before selecting a variant, tell the truth: the minimum is a starting price,
  // not the price of the photograph or a particular option.
  const startingPrice = eligible.length
    ? Math.min(...eligible.map(effectiveFor).filter(Number.isFinite))
    : effectiveFor(null);
  const price = variant ? effectiveFor(variant) : hasOptions ? startingPrice : effectiveFor(null);
  // Never inherit the product-level compare-at price when an individual variant
  // has its own price. It causes fake discount badges (e.g. -98%) in the UI.
  const regular = variant ? Number(variant.price ?? product.price) : Number(product.price);
  const compared = variant
    ? (price < regular ? regular : variant.compareAtPrice)
    : hasOptions ? null : (price < regular ? regular : product.compareAtPrice);
  const compareAt = compared == null ? 0 : Number(compared);
  const validDiscount = Number.isFinite(price) && price >= 0 && Number.isFinite(compareAt) && compareAt > price;
  return {
    price: Number.isFinite(price) ? price : 0,
    compare: validDiscount ? compareAt : 0,
    discount: validDiscount ? Math.round((1 - price / compareAt) * 100) : 0,
    isStartingAt: hasOptions && !variant,
  };
}

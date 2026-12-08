import type { Product, ProductVariant } from './types';
import { activeProductVariants, displayPrice, productHasStock } from './catalogPresentation';
export const variantAvailable = (v: ProductVariant) => !v.trackStock || Number(v.stockQty) > 0;
export function cardVariants(product: Product) {
  return activeProductVariants(product).sort((a,b)=>Number(a.sortOrder||0)-Number(b.sortOrder||0));
}
export function cardInitialVariant(product: Product, variants = cardVariants(product)) {
  return variants.find(v=>v.sku===product.defaultVariantSku && variantAvailable(v)) ?? (variants.length===1?variants[0]:null);
}
export function cardPurchase(product: Product, selected: ProductVariant | null) {
  const variants=cardVariants(product);
  if (!productHasStock(product)) return 'sold' as const;
  if (selected && variants.some(v=>v.id===selected.id && variantAvailable(v))) return 'add' as const;
  if (variants.length===1 && variantAvailable(variants[0])) return 'add' as const;
  return product.hasVariants || variants.length ? 'choose' as const : 'add' as const;
}
export function cardPricing(product: Product, selected: ProductVariant | null) {
  const base=displayPrice(product,selected);
  const options=cardVariants(product);
  const available=options.filter(variantAvailable);
  const eligible=available.length?available:options;
  const distinct=new Set(eligible.map(v=>displayPrice(product,v).price));
  return {...base,isStartingAt:!selected && distinct.size>1};
}

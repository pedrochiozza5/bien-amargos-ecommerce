import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type FavoritesState = {
  productIds: number[];
  toggle: (productId: number) => void;
};

/** Anonymous, local-only favorites. No customer account or API changes required. */
export const useFavorites = create<FavoritesState>()(persist(
  set => ({
    productIds: [],
    toggle: productId => set(state => ({
      productIds: state.productIds.includes(productId)
        ? state.productIds.filter(id => id !== productId)
        : [...state.productIds, productId],
    })),
  }),
  { name: 'bien-ronda-favorites-v1', partialize: state => ({ productIds: state.productIds }) },
));

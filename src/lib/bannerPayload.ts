/** Convierte los valores vacíos del formulario a los tipos permitidos por la API.
 * La opción «Ambas marcas» usa null en la base, nunca una cadena vacía.
 */
export type BannerDraftForPayload = {
  brandId: '' | 'amargos' | 'enyerbados';
  campaignId: '' | number;
  startsAt: string;
  endsAt: string;
  title: string;
  imageUrl: string;
};

export function normalizeBannerPayload<T extends BannerDraftForPayload>(draft: T) {
  return {
    ...draft,
    brandId: draft.brandId === '' ? null : draft.brandId,
    campaignId: draft.campaignId === '' ? null : draft.campaignId,
    startsAt: draft.startsAt.trim() || null,
    endsAt: draft.endsAt.trim() || null,
    title: draft.title.trim(),
    imageUrl: draft.imageUrl.trim(),
  };
}

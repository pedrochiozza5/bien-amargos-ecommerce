import { useEffect } from 'react';
import type { Product } from '@/lib/types';
import { writeSeoHead } from './seoHead';
import { productStructuredData, seoProductMeta, brandLabel } from '../../server/lib/seoPresentation';

/** Product SEO uses the same pure price/offer serializer as Fastify.
 * No client-side second price calculation: products already contain the
 * server-authoritative effectivePrice for each promotional variant.
 */
export function useProductSeo(product: Product | undefined, notFound=false) {
  useEffect(()=>{
    if(!product){
      if(notFound) writeSeoHead({title:'Producto no disponible | Bien Amargos',description:'El producto que buscás no está disponible. Explorá el catálogo.',canonical:'https://bienamargos.com.ar/catalogo',robots:'noindex,follow'});
      return;
    }
    const meta=seoProductMeta(product);
    writeSeoHead({ ...meta, type:'product', siteName:brandLabel(product.brandId), jsonLd:productStructuredData(product) });
  },[product,notFound]);
}

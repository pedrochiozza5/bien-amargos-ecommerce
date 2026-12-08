import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { apiGet } from '@/lib/api';
import { writeSeoHead } from '@/lib/seoHead';
import { brandLabel, catalogPageSeo, staticPageSeo } from '../../../server/lib/seoPresentation';

const BASE='https://bienamargos.com.ar';
type SeoCategory={id:number;brandId:string;slug:string;name:string};
/** Route metadata for the SPA. Server/seo.ts remains authoritative for HTTP SEO. */
export function RouteTitle(){
  const {pathname,search}=useLocation();
  const params=new URLSearchParams(search);
  const brand=params.get('brand')==='enyerbados'?'enyerbados':'amargos';
  const categorySlug=pathname==='/catalogo'?(params.get('category')||''):'';
  const categories=useQuery({
    queryKey:['categories',brand],
    queryFn:({signal})=>apiGet<SeoCategory[]>(`/api/categories?brand=${brand}`,signal),
    enabled:Boolean(categorySlug), staleTime:5*60_000,
  });
  useEffect(()=>{
    if(pathname.startsWith('/producto/'))return; // owned by useProductSeo
    if(pathname.startsWith('/admin') || ['/resenas','/checkout','/materos-por-el-mundo','/yerbados'].includes(pathname))return writeSeoHead(staticPageSeo(pathname));
    if(pathname==='/catalogo'){
      const name=brandLabel(brand);
      // Preserve correct initial server metadata while the category is loading.
      if(categorySlug && (categories.isPending || categories.isError))return;
      const cat=categorySlug?categories.data?.find(c=>c.slug===categorySlug):undefined;
      const invalid=Boolean(categorySlug&&!cat);
      const isFiltered=[...params.keys()].some(key=>!['brand','category'].includes(key));
      if(invalid)return writeSeoHead({title:`Categoría no encontrada | ${name}`,description:'Esta categoría no está disponible.',canonical:catalogPageSeo(brand,null).canonical,robots:'noindex,follow'});
      return writeSeoHead(catalogPageSeo(brand,cat||null,BASE,isFiltered));
    }
    return writeSeoHead(staticPageSeo(pathname));
  },[pathname,search,brand,categorySlug,categories.data,categories.isPending]);
  return null;
}

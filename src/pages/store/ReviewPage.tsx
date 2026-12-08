import { useLocation,Link } from 'react-router-dom';
import { Header } from '@/components/storefront/Header';
import { StoreBackdrop } from '@/components/storefront/StoreBackdrop';
import { ReviewsShowcase } from '@/components/storefront/ReviewsShowcase';
export function ReviewPage(){const {hash}=useLocation();const token=hash.slice(1)||undefined;return <main className="storefront-page storefront-page--green min-h-screen pt-[110px] pb-28"><StoreBackdrop brand="amargos"/><div className="storefront-content"><Header brand="amargos" solid hideMobileDock/><div className="mx-auto max-w-5xl"><Link to="/" className="mx-5 inline-flex min-h-11 items-center text-sm font-bold text-[#164b36]">← Volver a la tienda</Link><ReviewsShowcase key={token||'general'} token={token} standalone/></div></div></main>;}

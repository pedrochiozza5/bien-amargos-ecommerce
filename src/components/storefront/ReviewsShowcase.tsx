import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Star, MessageSquarePlus, CheckCircle2 } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { apiGet, apiSend } from '@/lib/api';

export type Review = {id:number; author:string; location:string; quote:string; rating:number; productName?:string|null; variantName?:string|null; productSlug?:string|null; createdAt?:string; publishedAt?:string|null};
type ReviewPage={reviews:Review[];total:number;average:number};
type Invite={author:string;orderDate?:string;canReviewGeneral:boolean;canReviewProducts:boolean;items:{id:number;productName:string;variantName?:string;available:boolean}[]};
export function reviewDate(value?:string|null){if(!value)return '';const date=new Date(value);return Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('es-AR',{dateStyle:'medium',timeZone:'America/Argentina/Buenos_Aires'}).format(date);}
export function ReviewCard({review}:{review:Review}) {
  const [expanded,setExpanded]=useState(false);
  const long=review.quote.length>220;
  return <article className="review-card flex h-full min-w-0 flex-col rounded-[18px] border border-[#164b36]/12 bg-[#fbf8f1] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 font-black text-[#18241c] [overflow-wrap:anywhere]">{review.author}</div>
      <div className="flex shrink-0 gap-0.5 text-[#a47725]" aria-label={`${review.rating} de 5 estrellas`}>{Array.from({length:5},(_,i)=><Star key={i} size={15} aria-hidden="true" className={i<review.rating?'fill-current':'opacity-30'}/>)}</div></div>
    {review.productName&&<div className="mt-2 min-w-0 text-xs font-semibold text-[#526158] [overflow-wrap:anywhere]">{review.productSlug?<Link className="underline-offset-2 hover:underline" to={`/producto/${encodeURIComponent(review.productSlug)}`}>{review.productName}</Link>:review.productName}{review.variantName&&` · ${review.variantName}`}</div>}
    <div className="mt-2 text-xs text-[#657165]">{reviewDate(review.createdAt)}</div>
    <blockquote className={`mt-4 flex-1 whitespace-pre-line text-sm leading-6 text-[#26392e] [overflow-wrap:anywhere] ${long&&!expanded?'line-clamp-5':''}`}>“{review.quote}”</blockquote>
    {long&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)} className="mt-2 self-start min-h-11 text-xs font-bold text-[#164b36] underline">{expanded?'Leer menos':'Leer más'}</button>}
    {review.location&&<div className="mt-4 border-t border-[#164b36]/10 pt-3 text-xs text-[#526158] [overflow-wrap:anywhere]">{review.location}</div>}
  </article>;
}
export function ReviewsShowcase({token,standalone=false}:{token?:string;standalone?:boolean}={}){
  const q=useInfiniteQuery({queryKey:['public-reviews'],initialPageParam:0,queryFn:({signal,pageParam})=>apiGet<ReviewPage>(`/api/reviews?offset=${pageParam}`,signal),getNextPageParam:(last,pages)=>{const loaded=pages.reduce((n,p)=>n+p.reviews.length,0);return last.reviews.length&&loaded<last.total?loaded:undefined;},staleTime:60_000});
  const reviews=q.data?.pages.flatMap(p=>p.reviews)||[];
  const summary=q.data?.pages[0];
  const invite=useQuery({queryKey:['review-invitation',token],queryFn:()=>apiSend<Invite>('/api/reviews/invitation','POST',{token}),enabled:!!token,retry:false,gcTime:0});
  const [productSearch,setProductSearch]=useState('');
  const [productId,setProductId]=useState('');
  const [itemId,setItemId]=useState('');
  const [variantId,setVariantId]=useState('');
  const [formOpen,setFormOpen]=useState(standalone);
  const products=useQuery({queryKey:['review-products',productSearch],queryFn:({signal})=>apiGet<{id:number;name:string;slug:string}[]>(`/api/reviews/products?q=${encodeURIComponent(productSearch)}`,signal),enabled:formOpen&&!token,staleTime:60000});
  const variants=useQuery({queryKey:['review-variants',productId],queryFn:({signal})=>apiGet<{id:number;name:string}[]>(`/api/reviews/products/${productId}/variants`,signal),enabled:formOpen&&!token&&!!productId});
  const reduced=useReducedMotion();
  const rail=useRef<HTMLDivElement>(null);
  const [position,setPosition]=useState({start:true,end:true,progress:0});
  function update(){const el=rail.current;if(!el)return;const max=Math.max(0,el.scrollWidth-el.clientWidth);setPosition({start:el.scrollLeft<=2,end:el.scrollLeft>=max-2,progress:max?Math.min(1,el.scrollLeft/max):0});}
  useEffect(()=>{const el=rail.current;if(!el)return;const observer=new ResizeObserver(update);observer.observe(el);Array.from(el.children).forEach(child=>observer.observe(child));update();return()=>observer.disconnect();},[reviews.length]);
  function move(dir:number){const el=rail.current;if(!el)return; const first=el.firstElementChild as HTMLElement|null; const gap=parseFloat(getComputedStyle(el).columnGap)||0; el.scrollBy({left:dir*((first?.offsetWidth||el.clientWidth)+gap),behavior:reduced?'auto':'smooth'});}
  const [sent,setSent]=useState(false);
  const [draft,setDraft]=useState({author:'',location:'',quote:'',rating:0,consent:false,website:''});
  useEffect(()=>{if(!invite.data)return;setDraft(d=>({...d,author:d.author||invite.data!.author}));const available=invite.data.items.filter(i=>i.available);setItemId(available.length===1||(!invite.data.canReviewGeneral&&available.length)?String(available[0].id):'');},[invite.data]);
  const blocked=!!token&&(!invite.data||(!invite.data.canReviewGeneral&&!invite.data.items.some(i=>i.available)));
  const submission=useMutation({mutationFn:()=>apiSend<{ok:boolean}>('/api/reviews','POST',{...draft,...(token?{token,itemId:itemId?Number(itemId):undefined}:{productId:productId?Number(productId):undefined,variantId:variantId?Number(variantId):undefined})}),onSuccess:()=>{setSent(true);if(token)void invite.refetch();setDraft({author:token?draft.author:'',location:token?draft.location:'',quote:'',rating:0,consent:false,website:''});}});
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!blocked && !submission.isPending && draft.rating>=1 && draft.consent && draft.author.trim() && draft.quote.trim())submission.mutate();}

  return <section aria-labelledby="home-reviews" className="reviews-section min-w-0 px-4 py-4 sm:px-6 lg:px-10 lg:py-6">
    <div className="reviews-shell mx-auto min-w-0 max-w-[1580px] rounded-[28px] border border-[#164b36]/10 bg-[#f7f3ea] p-4 sm:rounded-[34px] sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl"><p className="font-mono-ui text-[10px] font-bold uppercase tracking-[.18em] text-[#496150]">Nuestra comunidad</p><h2 id="home-reviews" className="mt-3 text-[clamp(2rem,3.8vw,3.8rem)] font-black leading-[1.03] tracking-[-.055em] text-[#16261b]">Historias de nuestra ronda.</h2><p className="mt-3 text-sm leading-6 text-[#526158]">Las experiencias de quienes nos eligieron.</p>{summary&&summary.total>0&&<div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-[#164b36]"><span className="flex gap-0.5 text-[#a47725]" aria-hidden="true">{Array.from({length:5},(_,i)=><Star key={i} size={16} className={i<Math.round(summary.average)?'fill-current':'opacity-30'}/>)}</span>{summary.average.toLocaleString('es-AR',{minimumFractionDigits:1,maximumFractionDigits:1})}/5 · {summary.total} {summary.total===1?'opinión':'opiniones'}</div>}</div>
        <div className="flex flex-wrap items-center gap-3"><button type="button" aria-expanded={formOpen} aria-controls="review-form-panel" onClick={()=>setFormOpen(v=>!v)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#164b36] px-5 py-3 text-sm font-bold text-white hover:bg-[#113a2a]"><MessageSquarePlus size={17}/>{formOpen?'Cerrar formulario':'Dejar una reseña'}</button>
        {reviews.length>0&&!(position.start&&position.end)&&<div className="flex gap-2"><button type="button" aria-label="Reseña anterior" aria-controls="reviews-rail" disabled={position.start} onClick={()=>move(-1)} className="grid size-11 place-items-center rounded-full border border-[#164b36]/25 text-[#164b36] hover:bg-white disabled:opacity-35"><ChevronLeft size={20}/></button><button type="button" aria-label="Siguiente reseña" aria-controls="reviews-rail" disabled={position.end} onClick={()=>move(1)} className="grid size-11 place-items-center rounded-full bg-[#164b36] text-white hover:bg-[#113a2a] disabled:opacity-35"><ChevronRight size={20}/></button></div>}</div>
      </div>
      {formOpen&&<div id="review-form-panel" className="mt-6 rounded-[22px] border border-[#164b36]/15 bg-[#fbf8f1] p-4 sm:p-6">
        {token&&invite.isPending?<p role="status">Cargando tu invitación…</p>:token&&invite.isError?<p role="alert">{invite.error.message}</p>:sent?<div role="status" className="flex items-start gap-3 text-[#164b36]"><CheckCircle2 className="shrink-0" size={24}/><div><h3 className="font-black">¡Gracias por compartir tu experiencia!</h3><p className="mt-2 text-sm leading-6">Recibimos tu reseña. Aparecerá en la tienda cuando haya sido revisada.</p><button type="button" onClick={()=>{setSent(false);setFormOpen(false);submission.reset();}} className="mt-3 min-h-11 text-sm font-bold underline">Cerrar</button>{token&&!blocked&&<button type="button" onClick={()=>{setSent(false);submission.reset();}} className="ml-4 min-h-11 text-sm font-bold underline">Dejar otra opinión</button>}</div></div>:<form onSubmit={submit} className="grid min-w-0 gap-4">
          <h3 className="text-xl font-black text-[#16261b]">Contanos cómo fue tu experiencia</h3>
          <fieldset disabled={submission.isPending||blocked} className="grid min-w-0 gap-4">
            <fieldset className="min-w-0"><legend className="mb-2 text-sm font-bold">Tu calificación</legend><div className="flex flex-wrap gap-1">{[1,2,3,4,5].map(n=><label key={n} className="review-rating-option relative flex size-11 cursor-pointer items-center justify-center rounded-xl text-[#946516]"><input type="radio" name="review-rating" value={n} checked={draft.rating===n} required onChange={()=>setDraft(d=>({...d,rating:n}))} className="sr-only peer"/><Star aria-hidden="true" size={27} className={n<=draft.rating?'fill-current':'opacity-40'}/><span className="sr-only">{n} de 5 estrellas</span></label>)}</div><p className="mt-1 text-xs">{draft.rating?`${draft.rating} de 5 estrellas`:'Seleccioná entre 1 y 5 estrellas'}</p></fieldset>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2"><label className="review-field">Nombre público<input required maxLength={120} className="review-input" autoComplete="nickname" placeholder="Tu nombre o iniciales" value={draft.author} onChange={e=>setDraft(d=>({...d,author:e.target.value}))}/></label><label className="review-field">Ciudad (opcional)<input maxLength={160} className="review-input" autoComplete="address-level2" value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))}/></label></div>
            {token&&invite.data?<div className="grid gap-2">{invite.data.orderDate&&<p className="text-xs text-[#526158]">Pedido del {reviewDate(invite.data.orderDate)} · fecha de reseña automática al enviar</p>}{!invite.data.canReviewProducts&&<p className="text-xs text-[#526158]">En tu pedido: {invite.data.items.map(i=>i.productName).join(' · ')}</p>}<label className="review-field">¿Qué querés reseñar?<select className="review-input" value={itemId} onChange={e=>setItemId(e.target.value)}>{invite.data.canReviewGeneral&&<option value="">Experiencia de compra y atención</option>}{invite.data.items.filter(i=>i.available).map(i=><option key={i.id} value={i.id}>{i.productName}{i.variantName?` · ${i.variantName}`:''}</option>)}</select></label>{!invite.data.canReviewProducts&&<p className="text-xs text-[#526158]">Por ahora podés opinar sobre la atención y el proceso de compra. Cuando recibas el pedido, vas a poder reseñar los productos.</p>}{blocked&&<p className="text-sm">Ya compartiste las opiniones disponibles para este pedido.</p>}</div>:!token&&<div className="grid gap-2"><label className="review-field">Buscar un producto (opcional)<input className="review-input" placeholder="Nombre del mate, termo o yerba" value={productSearch} onChange={e=>{setProductSearch(e.target.value);setProductId('');setVariantId('');}}/></label><label className="review-field">Producto<select className="review-input" value={productId} onChange={e=>{setProductId(e.target.value);setVariantId('');}}><option value="">Experiencia general</option>{(products.data||[]).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{products.isError&&<p role="alert" className="text-xs">No pudimos cargar el catálogo. Podés dejar una opinión general.</p>}{!!variants.data?.length&&<label className="review-field">Variante (opcional)<select className="review-input" value={variantId} onChange={e=>setVariantId(e.target.value)}><option value="">Sin especificar</option>{variants.data.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}</div>}
            <label className="review-field">Tu comentario<textarea required rows={4} maxLength={1200} className="review-input resize-y" placeholder="¿Qué te pareció tu compra y la atención?" value={draft.quote} onChange={e=>setDraft(d=>({...d,quote:e.target.value}))}/><span className="text-right text-xs font-normal">{draft.quote.length}/1200</span></label>
            <div hidden aria-hidden="true"><label>Sitio web<input tabIndex={-1} autoComplete="off" value={draft.website} onChange={e=>setDraft(d=>({...d,website:e.target.value}))}/></label></div>
            <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" required checked={draft.consent} onChange={e=>setDraft(d=>({...d,consent:e.target.checked}))} className="mt-1 size-5 shrink-0 accent-[#164b36]"/> Autorizo publicar mi nombre o iniciales, ciudad (si la indiqué), producto elegido, calificación y comentario. No incluyas datos privados.</label>
            {submission.isError&&<p role="alert" className="text-sm font-bold text-red-700">{submission.error.message}</p>}
            <button type="submit" disabled={blocked||submission.isPending||!draft.rating||!draft.consent||!draft.author.trim()||!draft.quote.trim()} className="min-h-11 w-full rounded-xl bg-[#164b36] px-5 py-3 text-sm font-black text-white disabled:opacity-50 sm:w-fit">{submission.isPending?'Enviando…':'Enviar reseña'}</button>
          </fieldset><p className="text-xs leading-5 text-[#526158]">Tu opinión, positiva o negativa, pasará por una revisión antes de publicarse.</p>
        </form>}
      </div>}
      {q.isError&&<p className="mt-5 text-sm" role="status">No pudimos cargar las reseñas. <button type="button" onClick={()=>q.refetch()} className="underline">Reintentar</button></p>}
      {!q.isError&&!q.isLoading&&!reviews.length&&<p className="mt-5 text-sm text-[#526158]">Sé la primera persona en compartir su experiencia.</p>}
      {reviews.length>0&&<div id="reviews-rail" ref={rail} onScroll={update} tabIndex={0} aria-label="Carrusel de reseñas; desplazá para ver más" className="mt-7 reviews-rail items-stretch overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#164b36] [scrollbar-width:thin]">
        {reviews.map(review=><div key={review.id} className="review-slide snap-start"><ReviewCard review={review}/></div>)}
      </div>}
      {q.hasNextPage&&<button type="button" disabled={q.isFetchingNextPage} onClick={()=>q.fetchNextPage()} className="mt-3 min-h-11 text-sm font-bold underline">{q.isFetchingNextPage?'Cargando…':'Ver más reseñas'}</button>}
      {reviews.length>0&&!(position.start&&position.end)&&<div aria-hidden="true" className="mx-auto mt-3 h-1 w-28 overflow-hidden rounded-full bg-[#164b36]/15"><div className="h-full w-1/3 rounded-full bg-[#164b36] transition-transform motion-reduce:transition-none" style={{transform:`translateX(${position.progress*200}%)`}}/></div>}
    </div>
  </section>;
}

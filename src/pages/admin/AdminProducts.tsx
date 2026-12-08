import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, ChevronUp, GripVertical, ImagePlus, Layers3, PackagePlus, Pencil, RotateCcw, Save, Search, Sparkles, Trash2, X } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiSend } from '@/lib/api';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';
import { AdminCard, AdminEmpty, AdminPage, AdminPageHeader } from '@/components/admin/AdminUI';
import { useAdmin } from '@/components/admin/AdminContext';

type View = 'todos' | 'publicados' | 'borradores' | 'sin-stock' | 'variantes' | 'destacados' | 'papelera';

export function AdminProducts(){
  const qc = useQueryClient();
  const [params,setParams] = useSearchParams();
  const {brand,can} = useAdmin();
  const [search,setSearch] = useState('');
  const [view,setView] = useState<View>('todos');
  const [orderRows,setOrderRows] = useState<Product[]>([]);
  const [pendingDelete,setPendingDelete] = useState<Product|null>(null);
  const [confirmation,setConfirmation] = useState('');
  const trashView = view === 'papelera';
  const orderMode = params.get('order') === '1';
  const missingImage = params.get('missingImage') === '1';
  const query = new URLSearchParams();
  if (brand !== 'all') query.set('brand',brand);
  if (trashView) query.set('trash','1');
  const suffix = query.toString() ? `?${query}` : '';
  const products = useQuery({
    queryKey:['admin-products',brand,trashView],
    queryFn:()=>apiGet<Product[]>(`/api/admin/products${suffix}`),
  });

  useEffect(()=>{
    if (orderMode && !trashView && products.data) {
      setOrderRows([...products.data].sort((a,b)=>Number(a.sortOrder??9999)-Number(b.sortOrder??9999)||a.id-b.id));
    }
  },[orderMode,trashView,products.data]);

  const filtered = useMemo(()=>{
    const q=search.trim().toLowerCase();
    return (products.data||[]).filter(p=>
      (trashView || !missingImage || !p.imageUrl) &&
      (trashView || view==='todos' ||
        (view==='publicados'&&Boolean(p.active)) ||
        (view==='borradores'&&!Boolean(p.active)) ||
        (view==='sin-stock'&&Boolean(p.trackStock)&&Number(p.stockQty)===0) ||
        (view==='variantes'&&Boolean(p.variantCount)) ||
        (view==='destacados'&&Boolean(p.featured))) &&
      (!q||`${p.name} ${p.sku} ${p.categoryName||''}`.toLowerCase().includes(q))
    );
  },[products.data,search,missingImage,view,trashView]);

  const refreshCatalog=()=>{
    for(const key of ['admin-products','admin-products-stock','admin-dashboard','admin-analytics','catalog','featured-products','home-products','stock-movements','admin-notifications']){
      qc.invalidateQueries({queryKey:[key]});
    }
  };
  const reorder=useMutation({
    mutationFn:(items:{id:number;sortOrder:number}[])=>apiSend('/api/admin/products/reorder','PUT',{items}),
    onSuccess:()=>{toast.success('Orden guardado.');refreshCatalog();setParams({});},
    onError:(e:any)=>toast.error(e.message),
  });
  const remove=useMutation({
    mutationFn:(id:number)=>apiSend(`/api/admin/products/${id}`,'DELETE'),
    onSuccess:()=>{
      toast.success('Producto eliminado del catálogo. Podés recuperarlo desde Papelera.');
      if(pendingDelete)qc.removeQueries({queryKey:['admin-product',pendingDelete.id]});
      setPendingDelete(null);setConfirmation('');refreshCatalog();
    },
    onError:(e:any)=>toast.error(e.message),
  });
  const restore=useMutation({
    mutationFn:(id:number)=>apiSend(`/api/admin/products/${id}/restore`,'POST'),
    onSuccess:()=>{toast.success('Producto restaurado con su visibilidad anterior.');refreshCatalog();},
    onError:(e:any)=>toast.error(e.message),
  });
  const move=(i:number,dir:-1|1)=>{
    const j=i+dir;if(j<0||j>=orderRows.length)return;
    const list=[...orderRows];[list[i],list[j]]=[list[j],list[i]];setOrderRows(list);
  };
  const selectView=(next:View)=>{setView(next);if(orderMode)setParams({});};
  const askDelete=(p:Product)=>{setPendingDelete(p);setConfirmation('');};
  const productActions=(p:Product)=><div className="flex items-center gap-2">
    {trashView ? (
      can('products.archive')&&<button type="button" disabled={restore.isPending} onClick={()=>restore.mutate(p.id)} className="admin-secondary-button !min-h-10 !px-3" aria-label={`Restaurar ${p.name}`}><RotateCcw size={14}/> Restaurar</button>
    ) : <>
      <Link to={`/admin/productos/${p.id}`} className="admin-icon-button"><Pencil size={13}/>{can('products.edit')?'Editar':'Ver'}</Link>
      {can('products.archive')&&<button type="button" onClick={()=>askDelete(p)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-[11px] font-bold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600" aria-label={`Eliminar ${p.name}`}><Trash2 size={14}/> Eliminar</button>}
    </>}
  </div>;

  return <AdminPage>
    <AdminPageHeader eyebrow="Catálogo maestro" title="Productos" description="Gestioná catálogo, variantes, imágenes, visibilidad y orden de tienda. La papelera permite recuperar productos eliminados." action={<div className="flex flex-wrap gap-2">{!trashView&&can('products.edit')&&<button onClick={()=>setParams({order:'1'})} className="admin-secondary-button"><GripVertical size={15}/> Ordenar tienda</button>}{can('products.create')&&<Link to="/admin/productos/nuevo" className="admin-primary-button"><PackagePlus size={16}/> Nuevo producto</Link>}</div>}/>

    {orderMode&&!trashView&&<AdminCard className="mb-5"><div className="flex items-center justify-between"><div><div className="text-sm font-black">Orden de tienda</div><div className="mt-1 text-[10px] text-black/38">Usá las flechas en desktop o touch. Se guarda todo en una sola operación.</div></div><button onClick={()=>setParams({})} aria-label="Cerrar orden" className="grid h-9 w-9 place-items-center rounded-xl bg-black/5"><X size={15}/></button></div><div className="mt-4 grid gap-2">{orderRows.map((p,i)=><div key={p.id} className="flex items-center gap-3 rounded-[16px] border border-black/7 bg-[#faf8f2] px-3 py-2.5"><GripVertical size={15} className="text-black/20"/><span className="grid h-7 w-7 place-items-center rounded-lg bg-black/5 text-[9px] font-black">{i+1}</span><span className="min-w-0 flex-1 truncate text-xs font-black">{p.name}</span><span className="hidden text-[8px] font-bold text-black/30 sm:inline">{p.brandId==='amargos'?'Amargos':'Yerbados'}</span><div className="flex gap-1"><button disabled={i===0} aria-label={`Subir ${p.name}`} onClick={()=>move(i,-1)} className="admin-mini-icon"><ChevronUp size={13}/></button><button disabled={i===orderRows.length-1} aria-label={`Bajar ${p.name}`} onClick={()=>move(i,1)} className="admin-mini-icon"><ChevronDown size={13}/></button></div></div>)}</div><button onClick={()=>reorder.mutate(orderRows.map((p,i)=>({id:p.id,sortOrder:i+1})))} disabled={reorder.isPending} className="admin-primary-button mt-4"><Save size={15}/>{reorder.isPending?'Guardando…':'Guardar orden'}</button></AdminCard>}

    <AdminCard className="p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="text-[10px] font-black text-black/38">{brand==='all'?'Todo el negocio':brand==='amargos'?'Bien Amargos':'Bien Yerbados'}{trashView?' · Papelera':missingImage?' · sin imagen':''}</div><label className="admin-search-field sm:min-w-[320px]"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar producto, SKU o categoría"/></label></div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Filtrar productos">{([
        ['todos','Todos'],['publicados','Publicados'],['borradores','No publicados'],['sin-stock','Sin stock'],['variantes','Con variantes'],['destacados','Destacados'],
        ...(can('products.archive')?[['papelera','Papelera'] as const]:[]),
      ] as [View,string][]).map(([key,label])=><button type="button" key={key} onClick={()=>selectView(key)} aria-pressed={view===key} className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-bold ${view===key?'bg-[#174b34] text-white':'border border-black/10 bg-[#f6f4ec] text-[#3e5748]'}`}>{key==='papelera'&&<Trash2 size={13} className="mr-1 inline"/>}{label}</button>)}</div>
      {trashView&&<p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">Los productos de esta papelera no aparecen en la tienda. Sus fotos, variantes y pedidos históricos se conservan hasta que los restaures.</p>}
      {products.isError&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{(products.error as Error).message||'No pudimos cargar los productos.'}</p>}
      <div className="mt-4 hidden overflow-x-auto md:block"><table className="admin-table min-w-[1080px]"><thead><tr><th>Orden</th><th>Producto</th><th>Marca</th><th>Precio</th><th>Stock</th><th>Variantes</th><th>Home</th><th>Acciones</th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td><span className="font-mono-ui text-[9px] font-black">{p.sortOrder??9999}</span></td><td><div className="flex items-center gap-3"><div className="h-14 w-14 overflow-hidden rounded-[15px] bg-[#fffdf8] p-1.5">{p.imageUrl?<img src={p.imageUrl} alt="" className="h-full w-full object-contain"/>:<div className="grid h-full place-items-center"><ImagePlus size={16} className="text-black/20"/></div>}</div><div><div className="max-w-[330px] truncate text-[13px] font-black">{p.name}</div><div className="mt-1 font-mono-ui text-[8px] text-black/32">{p.sku} · {p.categoryName||'Sin categoría'}</div></div></div></td><td><span className={`admin-brand-chip ${p.brandId==='amargos'?'admin-brand-chip--green':'admin-brand-chip--yellow'}`}>{p.brandId==='amargos'?'Amargos':'Yerbados'}</span></td><td className="font-black">{money(p.price)}</td><td className="font-black">{p.stockQty}</td><td><span className="inline-flex items-center gap-1.5 font-black"><Layers3 size={13}/>{p.variantCount||0}</span></td><td><div className="flex gap-1">{Boolean(p.featured)&&<Sparkles size={14} className="text-amber-500"/>}{Boolean(p.collectionFeatured)&&<span className="text-[9px] font-black text-[#164b36]">COL</span>}</div></td><td>{productActions(p)}</td></tr>)}</tbody></table></div>
      <div className="mt-4 grid gap-2 md:hidden">{filtered.map(p=><div key={p.id} className="rounded-[17px] border border-black/7 bg-[#faf8f2] p-3"><div className="flex items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-white">{p.imageUrl?<img src={p.imageUrl} alt="" className="h-full w-full object-contain p-1"/>:<div className="grid h-full place-items-center"><ImagePlus size={15} className="text-black/20"/></div>}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-black">{p.name}</div><div className="mt-1 text-[9px] text-black/35">{money(p.price)} · {p.variantCount||0} variantes</div><div className="mt-1 font-mono-ui text-[8px] text-black/30">Stock {p.stockQty} · {p.sku}</div></div></div><div className="mt-3 flex justify-end border-t border-black/5 pt-3">{productActions(p)}</div></div>)}</div>
      {!filtered.length&&!products.isLoading&&!products.isError&&<AdminEmpty title={trashView?'La papelera está vacía':'No hay productos'} description={trashView?'No hay productos eliminados en esta marca.':'No encontramos productos con estos filtros.'}/>}
    </AdminCard>

    <Dialog.Root open={Boolean(pendingDelete)} onOpenChange={open=>{if(!open&&!remove.isPending){setPendingDelete(null);setConfirmation('');}}}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[400] bg-[#0a1a12]/70"/>
        <Dialog.Content aria-describedby="delete-product-explanation" className="fixed left-1/2 top-1/2 z-[401] w-[min(94vw,475px)] -translate-x-1/2 -translate-y-1/2 rounded-[22px] border border-red-100 bg-[#fffdf8] p-5 shadow-2xl outline-none sm:p-6">
          <div className="flex items-start gap-3"><div className="rounded-xl bg-red-100 p-2.5"><AlertTriangle size={23} className="text-red-700"/></div><div className="min-w-0 flex-1"><Dialog.Title className="text-xl font-black tracking-tight text-[#2a302b]">¿Eliminar este producto?</Dialog.Title><Dialog.Description id="delete-product-explanation" className="mt-1 text-xs leading-relaxed text-[#657067]">El producto dejará de aparecer en la tienda y pasará a la papelera. Podés restaurarlo después; no se borrarán sus fotos, variantes ni los pedidos anteriores.</Dialog.Description></div></div>
          <div className="mt-5 rounded-xl bg-[#f4f0e8] p-3"><div className="text-sm font-black text-[#243d2d]">{pendingDelete?.name}</div><div className="mt-1 text-[11px] text-[#596b5e]">{pendingDelete?.sku} · {pendingDelete?.brandId==='amargos'?'Bien Amargos':'Bien Yerbados'}</div></div>
          <label className="mt-4 block text-xs font-bold text-[#33483a]">Para confirmar, escribí el nombre del producto exactamente:
            <input autoFocus value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder={pendingDelete?.name||''} className="admin-input mt-2 w-full" autoComplete="off"/>
          </label>
          <div className="mt-5 flex flex-wrap justify-end gap-2"><Dialog.Close asChild><button type="button" disabled={remove.isPending} className="admin-secondary-button">Cancelar</button></Dialog.Close><button type="button" disabled={!pendingDelete||confirmation.trim()!==pendingDelete.name.trim()||remove.isPending} onClick={()=>pendingDelete&&remove.mutate(pendingDelete.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-700 px-4 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={15}/>{remove.isPending?'Eliminando…':'Eliminar producto'}</button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </AdminPage>;
}

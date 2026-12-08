import { type FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BarChart3, CalendarDays, Check, Copy, Eye, Megaphone, Pencil, Plus, Save, Tag, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/api';
import { AdminCard, AdminEmpty, AdminPage, AdminPageHeader, MetricCard } from '@/components/admin/AdminUI';
import { useAdmin } from '@/components/admin/AdminContext';
import type { BrandId, Product } from '@/lib/types';
import { money } from '@/lib/format';

type CampaignStatus = 'draft' | 'published' | 'paused' | 'archived';
type DiscountType = 'percent' | 'fixed' | 'price';

type Campaign = {
  id: number;
  name: string;
  brandId?: BrandId | null;
  description?: string | null;
  type?: string | null;
  status?: CampaignStatus | string;
  lifecycle?: CampaignStatus | string;
  effectiveStatus?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  priority?: number;
  ctaHref?: string | null;
  productIds?: number[];
  categoryIds?: number[];
  bannerCount?: number;
  promotionCount?: number;
  impressions?: number;
  clicks?: number;
  addToCart?: number;
  checkoutStarts?: number;
  whatsappClicks?: number;
};

type Promotion = {
  id: number;
  name: string;
  brandId?: BrandId | null;
  campaignId?: number | null;
  discountType: DiscountType;
  discountValue: number;
  promotionType?: DiscountType;
  value?: number;
  minPrice?: number | null;
  minimumPrice?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  priority?: number;
  stackable?: boolean | number;
  active?: boolean | number;
  lifecycle?: string;
  effectiveStatus?: string;
  productIds?: number[];
  variantIds?: number[];
  categoryIds?: number[];
};

type Category = { id: number; name: string; brandId?: BrandId; active?: boolean | number };
type CalendarItem = { id?: number; kind?: 'campaign' | 'promotion' | 'banner'; name?: string; title?: string; startsAt?: string | null; endsAt?: string | null; status?: string; brandId?: BrandId | null; color?: string };
type MarketingAnalytics = { impressions?: number; clicks?: number; productViews?: number; addToCart?: number; checkoutStarts?: number; whatsappClicks?: number; campaigns?: Campaign[] };

type CampaignDraft = {
  brandId: '' | BrandId;
  name: string;
  description: string;
  type: string;
  status: CampaignStatus;
  startsAt: string;
  endsAt: string;
  priority: number;
  ctaHref: string;
  productIds: number[];
  categoryIds: number[];
};

type PromotionDraft = {
  brandId: '' | BrandId;
  campaignId: number | '';
  name: string;
  discountType: DiscountType;
  discountValue: string;
  minPrice: string;
  startsAt: string;
  endsAt: string;
  priority: number;
  stackable: boolean;
  active: boolean;
  productIds: number[];
  variantIds: number[];
  categoryIds: number[];
};

const campaignEmpty: CampaignDraft = {
  brandId: '', name: '', description: '', type: 'seasonal', status: 'draft', startsAt: '', endsAt: '', priority: 10, ctaHref: '', productIds: [], categoryIds: [],
};
const promotionEmpty: PromotionDraft = {
  brandId: '', campaignId: '', name: '', discountType: 'percent', discountValue: '', minPrice: '', startsAt: '', endsAt: '', priority: 10, stackable: false, active: false, productIds: [], variantIds: [], categoryIds: [],
};

function listValue<T>(value: unknown, key: string): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    const nested = (value as Record<string, unknown>)[key] || (value as Record<string, unknown>).items || (value as Record<string, unknown>).events;
    return Array.isArray(nested) ? nested as T[] : [];
  }
  return [];
}

function dateInput(value?: string | null) {
  if (!value) return '';
  const raw = String(value).replace(' ', 'T');
  return raw.slice(0, 16);
}

function dateLabel(value?: string | null) {
  if (!value) return 'Sin fecha';
  const safe = value.includes('T') ? value : value.replace(' ', 'T');
  const date = new Date(/(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(safe) ? safe : `${safe}-03:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' }).format(date);
}

function brandLabel(brand?: BrandId | null) {
  return brand === 'amargos' ? 'Bien Amargos' : brand === 'enyerbados' ? 'Bien Yerbados' : 'Ambas marcas';
}

function selectedIds(event: React.ChangeEvent<HTMLSelectElement>) {
  return Array.from(event.currentTarget.selectedOptions).map(option => Number(option.value)).filter(Number.isFinite);
}

function scheduleIsInvalid(startsAt: string, endsAt: string) {
  return Boolean(startsAt && endsAt && startsAt >= endsAt);
}

function campaignStatus(campaign: Campaign) {
  return campaign.effectiveStatus || campaign.status || campaign.lifecycle || 'draft';
}

function promotionType(promotion: Promotion): DiscountType {
  return promotion.discountType || promotion.promotionType || 'percent';
}

function promotionValue(promotion: Promotion) {
  return Number(promotion.discountValue ?? promotion.value ?? 0);
}

function promotionMinimum(promotion: Promotion) {
  return promotion.minPrice ?? promotion.minimumPrice ?? null;
}

function statusClass(status: string) {
  if (status === 'active' || status === 'published') return 'bg-emerald-100 text-emerald-800';
  if (status === 'scheduled') return 'bg-sky-100 text-sky-800';
  if (status === 'paused') return 'bg-amber-100 text-amber-800';
  if (status === 'archived') return 'bg-stone-200 text-stone-600';
  return 'bg-black/5 text-black/55';
}

function statusLabel(status: string) {
  return ({ active: 'Activa', published: 'Publicada', scheduled: 'Programada', draft: 'Borrador', paused: 'Pausada', archived: 'Archivada', expired: 'Finalizada' } as Record<string, string>)[status] || status;
}

function SelectableProducts({ value, onChange, products, label = 'Productos incluidos' }: { value: number[]; onChange: (values: number[]) => void; products: Product[]; label?: string }) {
  return <label className="admin-field-label">{label}
    <select multiple className="admin-input mt-1 min-h-28" value={value.map(String)} onChange={event => onChange(selectedIds(event))} aria-describedby="marketing-product-help">
      {products.map(product => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}
    </select>
    <span id="marketing-product-help" className="mt-1 block text-[9px] font-semibold normal-case tracking-normal text-black/40">Opcional. Mantené Ctrl/Cmd para elegir más de uno.</span>
  </label>;
}

function SelectableCategories({ value, onChange, categories }: { value: number[]; onChange: (values: number[]) => void; categories: Category[] }) {
  return <label className="admin-field-label">Categorías incluidas
    <select multiple className="admin-input mt-1 min-h-24" value={value.map(String)} onChange={event => onChange(selectedIds(event))}>
      {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
    </select>
    <span className="mt-1 block text-[9px] font-semibold normal-case tracking-normal text-black/40">Opcional. Sin productos ni categorías, la regla se aplica al alcance de marca.</span>
  </label>;
}

function SelectableVariants({ value, onChange, products, productIds }: { value: number[]; onChange: (values: number[]) => void; products: Product[]; productIds: number[] }) {
  const scope = productIds.length ? products.filter(product => productIds.includes(product.id)) : products;
  const variants = scope.flatMap(product => (product.variants || []).map(variant => ({ ...variant, productName: product.name })));
  return <label className="admin-field-label">Variantes elegibles
    <select multiple disabled={!variants.length} className="admin-input mt-1 min-h-24 disabled:opacity-50" value={value.map(String)} onChange={event => onChange(selectedIds(event))}>
      {variants.map(variant => <option key={variant.id} value={variant.id}>{variant.productName} · {variant.value} · {variant.sku}</option>)}
    </select>
    <span className="mt-1 block text-[9px] font-semibold normal-case tracking-normal text-black/40">Opcional. Elegí primero productos para acotar la lista.</span>
  </label>;
}

export function AdminMarketing() {
  const queryClient = useQueryClient();
  const { brand } = useAdmin();
  const [campaignEditing, setCampaignEditing] = useState<number | null>(null);
  const [campaignDraft, setCampaignDraft] = useState<CampaignDraft>(campaignEmpty);
  const [promotionEditing, setPromotionEditing] = useState<number | null>(null);
  const [promotionDraft, setPromotionDraft] = useState<PromotionDraft>(promotionEmpty);

  const brandSuffix = brand === 'all' ? '' : `?brand=${brand}`;
  const campaignsQuery = useQuery({ queryKey: ['marketing-campaigns', brand], queryFn: () => apiGet<Campaign[] | { campaigns: Campaign[] }>(`/api/admin/marketing/campaigns${brandSuffix}`) });
  const promotionsQuery = useQuery({ queryKey: ['marketing-promotions', brand], queryFn: () => apiGet<Promotion[] | { promotions: Promotion[] }>(`/api/admin/marketing/promotions${brandSuffix}`) });
  const calendarQuery = useQuery({ queryKey: ['marketing-calendar', brand], queryFn: () => apiGet<CalendarItem[] | { items: CalendarItem[] }>(`/api/admin/marketing/calendar${brandSuffix}`) });
  const analyticsQuery = useQuery({ queryKey: ['marketing-analytics', brand], queryFn: () => apiGet<MarketingAnalytics>(`/api/admin/marketing/analytics${brandSuffix}`) });
  const productsQuery = useQuery({ queryKey: ['admin-products', 'marketing', brand], queryFn: () => apiGet<Product[]>(`/api/admin/products${brandSuffix}`) });
  const categoriesQuery = useQuery({ queryKey: ['marketing-categories', brand], queryFn: () => apiGet<Category[]>(`/api/categories${brandSuffix}`) });

  const campaigns = useMemo(() => listValue<Campaign>(campaignsQuery.data, 'campaigns').sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0) || b.id - a.id), [campaignsQuery.data]);
  const promotions = useMemo(() => listValue<Promotion>(promotionsQuery.data, 'promotions').sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0) || b.id - a.id), [promotionsQuery.data]);
  const calendar = useMemo(() => listValue<CalendarItem>(calendarQuery.data, 'items').sort((a, b) => String(a.startsAt || '').localeCompare(String(b.startsAt || ''))), [calendarQuery.data]);
  const products = productsQuery.data || [];
  const categories = (categoriesQuery.data || []).filter(category => Boolean(category.active ?? true));

  const refresh = () => {
    ['marketing-campaigns', 'marketing-promotions', 'marketing-calendar', 'marketing-analytics', 'admin-banners', 'home-banners', 'catalog', 'featured-products'].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  const saveCampaign = useMutation({
    mutationFn: (draft: CampaignDraft) => {
      const payload = { ...draft, lifecycle: draft.status, brandId: draft.brandId || null, startsAt: draft.startsAt || null, endsAt: draft.endsAt || null, ctaHref: draft.ctaHref.trim() || null };
      return campaignEditing ? apiSend(`/api/admin/marketing/campaigns/${campaignEditing}`, 'PUT', payload) : apiSend('/api/admin/marketing/campaigns', 'POST', payload);
    },
    onSuccess: () => { toast.success('Campaña guardada.'); setCampaignEditing(null); setCampaignDraft(campaignEmpty); refresh(); },
    onError: (error: Error) => toast.error(error.message || 'No se pudo guardar la campaña.'),
  });
  const deleteCampaign = useMutation({
    mutationFn: (id: number) => apiSend(`/api/admin/marketing/campaigns/${id}`, 'DELETE'),
    onSuccess: () => { toast.success('Campaña archivada.'); refresh(); },
    onError: (error: Error) => toast.error(error.message || 'No se pudo archivar la campaña.'),
  });
  const savePromotion = useMutation({
    mutationFn: (draft: PromotionDraft) => {
      const payload = {
        ...draft,
        brandId: draft.brandId || null,
        campaignId: draft.campaignId || null,
        discountValue: Number(draft.discountValue),
        promotionType: draft.discountType,
        value: Number(draft.discountValue),
        minPrice: draft.minPrice === '' ? null : Number(draft.minPrice),
        minimumPrice: draft.minPrice === '' ? null : Number(draft.minPrice),
        lifecycle: draft.active ? 'published' : 'draft',
        startsAt: draft.startsAt || null,
        endsAt: draft.endsAt || null,
      };
      return promotionEditing ? apiSend(`/api/admin/marketing/promotions/${promotionEditing}`, 'PUT', payload) : apiSend('/api/admin/marketing/promotions', 'POST', payload);
    },
    onSuccess: () => { toast.success('Promoción guardada.'); setPromotionEditing(null); setPromotionDraft(promotionEmpty); refresh(); },
    onError: (error: Error) => toast.error(error.message || 'No se pudo guardar la promoción.'),
  });
  const deletePromotion = useMutation({
    mutationFn: (id: number) => apiSend(`/api/admin/marketing/promotions/${id}`, 'DELETE'),
    onSuccess: () => { toast.success('Promoción archivada.'); refresh(); },
    onError: (error: Error) => toast.error(error.message || 'No se pudo archivar la promoción.'),
  });

  function editCampaign(campaign: Campaign) {
    setCampaignEditing(campaign.id);
    setCampaignDraft({
      brandId: campaign.brandId || '', name: campaign.name, description: campaign.description || '', type: campaign.type || 'seasonal', status: ((campaign.status || campaign.lifecycle) as CampaignStatus) || 'draft', startsAt: dateInput(campaign.startsAt), endsAt: dateInput(campaign.endsAt), priority: Number(campaign.priority || 0), ctaHref: campaign.ctaHref || '', productIds: campaign.productIds || [], categoryIds: campaign.categoryIds || [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function duplicateCampaign(campaign: Campaign) {
    setCampaignEditing(null);
    setCampaignDraft({
      brandId: campaign.brandId || '', name: `${campaign.name} · copia`, description: campaign.description || '', type: campaign.type || 'seasonal', status: 'draft', startsAt: '', endsAt: '', priority: Number(campaign.priority || 10), ctaHref: campaign.ctaHref || '', productIds: campaign.productIds || [], categoryIds: campaign.categoryIds || [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editPromotion(promotion: Promotion) {
    setPromotionEditing(promotion.id);
    setPromotionDraft({
      brandId: promotion.brandId || '', campaignId: promotion.campaignId || '', name: promotion.name, discountType: promotionType(promotion), discountValue: String(promotionValue(promotion)), minPrice: promotionMinimum(promotion) == null ? '' : String(promotionMinimum(promotion)), startsAt: dateInput(promotion.startsAt), endsAt: dateInput(promotion.endsAt), priority: Number(promotion.priority || 0), stackable: Boolean(promotion.stackable), active: Boolean(promotion.active ?? promotion.lifecycle === 'published'), productIds: promotion.productIds || [], variantIds: promotion.variantIds || [], categoryIds: promotion.categoryIds || [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function submitCampaign(event: FormEvent) {
    event.preventDefault();
    if (!campaignDraft.name.trim()) return toast.error('Indicá un nombre interno para la campaña.');
    if (scheduleIsInvalid(campaignDraft.startsAt, campaignDraft.endsAt)) return toast.error('La finalización debe ser posterior al inicio.');
    saveCampaign.mutate(campaignDraft);
  }

  function submitPromotion(event: FormEvent) {
    event.preventDefault();
    const amount = Number(promotionDraft.discountValue);
    if (!promotionDraft.name.trim() || !Number.isFinite(amount) || amount < 0) return toast.error('Completá nombre y un descuento válido.');
    if (promotionDraft.discountType === 'percent' && amount > 100) return toast.error('El porcentaje no puede superar 100%.');
    if (scheduleIsInvalid(promotionDraft.startsAt, promotionDraft.endsAt)) return toast.error('La finalización debe ser posterior al inicio.');
    savePromotion.mutate(promotionDraft);
  }

  const summary = analyticsQuery.data || {};
  return <AdminPage>
    <AdminPageHeader eyebrow="Comercial" title="Marketing Studio" description="Campañas, descuentos y programación con horario de Argentina. La tienda evalúa los estados en el servidor, sin depender de una sesión abierta." action={<button onClick={() => { setCampaignEditing(null); setCampaignDraft({ ...campaignEmpty, brandId: brand === 'all' ? '' : brand }); }} className="admin-primary-button"><Plus size={15}/> Nueva campaña</button>}/>

    <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label="Impresiones" value={Number(summary.impressions || 0).toLocaleString('es-AR')} detail="Eventos sin datos personales" icon={<Eye size={16}/>} tone="neutral"/>
      <MetricCard label="Clics en campañas" value={Number(summary.clicks || 0).toLocaleString('es-AR')} detail="Banners y destinos" icon={<Megaphone size={16}/>} tone="green"/>
      <MetricCard label="Agregados al carrito" value={Number(summary.addToCart || 0).toLocaleString('es-AR')} detail="Acciones de compra" icon={<Tag size={16}/>} tone="yellow"/>
      <MetricCard label="WhatsApp" value={Number(summary.whatsappClicks || 0).toLocaleString('es-AR')} detail="Último paso confirmado" icon={<BarChart3 size={16}/>} tone="dark"/>
    </div>

    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.03fr)_minmax(380px,.97fr)]">
      <div className="grid gap-5">
        <AdminCard>
          <form onSubmit={submitCampaign} className="grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-sm font-black">{campaignEditing ? 'Editar campaña' : 'Preparar campaña'}</div><div className="mt-1 text-[10px] leading-relaxed text-black/42">Guardá como borrador, publicá ahora o programá. Todas las fechas se interpretan en America/Argentina/Buenos_Aires.</div></div>{campaignEditing && <button type="button" onClick={() => { setCampaignEditing(null); setCampaignDraft(campaignEmpty); }} className="admin-icon-button" aria-label="Cancelar edición"><X size={15}/></button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="admin-field-label">Nombre interno<input required className="admin-input" value={campaignDraft.name} onChange={event => setCampaignDraft(current => ({ ...current, name: event.target.value }))} placeholder="Semana Matera 2026"/></label>
              <label className="admin-field-label">Marca<select className="admin-input" value={campaignDraft.brandId} onChange={event => setCampaignDraft(current => ({ ...current, brandId: event.target.value as CampaignDraft['brandId'] }))}><option value="">Ambas marcas</option><option value="amargos">Bien Amargos</option><option value="enyerbados">Bien Yerbados</option></select></label>
              <label className="admin-field-label">Tipo<select className="admin-input" value={campaignDraft.type} onChange={event => setCampaignDraft(current => ({ ...current, type: event.target.value }))}><option value="seasonal">Temporada</option><option value="launch">Lanzamiento</option><option value="event">Evento</option><option value="promotion">Promoción</option><option value="editorial">Editorial</option></select></label>
              <label className="admin-field-label">Estado editorial<select className="admin-input" value={campaignDraft.status} onChange={event => setCampaignDraft(current => ({ ...current, status: event.target.value as CampaignStatus }))}><option value="draft">Borrador</option><option value="published">Publicada</option><option value="paused">Pausada</option><option value="archived">Archivada</option></select></label>
            </div>
            <label className="admin-field-label">Descripción interna<textarea className="admin-input min-h-20 resize-y" value={campaignDraft.description} onChange={event => setCampaignDraft(current => ({ ...current, description: event.target.value }))} placeholder="Objetivo, tono y pauta comercial…"/></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="admin-field-label">Inicio (Argentina)<input className="admin-input" type="datetime-local" value={campaignDraft.startsAt} onChange={event => setCampaignDraft(current => ({ ...current, startsAt: event.target.value }))}/></label>
              <label className="admin-field-label">Finalización (Argentina)<input className="admin-input" type="datetime-local" value={campaignDraft.endsAt} onChange={event => setCampaignDraft(current => ({ ...current, endsAt: event.target.value }))}/></label>
              <label className="admin-field-label">Prioridad<input className="admin-input" type="number" min="0" max="9999" value={campaignDraft.priority} onChange={event => setCampaignDraft(current => ({ ...current, priority: Number(event.target.value) }))}/></label>
              <label className="admin-field-label">CTA principal (opcional)<input className="admin-input" value={campaignDraft.ctaHref} onChange={event => setCampaignDraft(current => ({ ...current, ctaHref: event.target.value }))} placeholder="/catalogo?brand=amargos"/></label>
            </div>
            <div className="grid gap-3 md:grid-cols-2"><SelectableProducts products={products} value={campaignDraft.productIds} onChange={productIds => setCampaignDraft(current => ({ ...current, productIds }))}/><SelectableCategories categories={categories} value={campaignDraft.categoryIds} onChange={categoryIds => setCampaignDraft(current => ({ ...current, categoryIds }))}/></div>
            <button disabled={saveCampaign.isPending} className="admin-primary-button justify-center"><Save size={15}/>{saveCampaign.isPending ? 'Guardando…' : campaignEditing ? 'Guardar campaña' : 'Guardar campaña'}</button>
          </form>
        </AdminCard>

        <AdminCard>
          <div className="mb-4 flex items-start justify-between gap-3"><div><div className="admin-card-title">Campañas</div><div className="admin-card-description">El estado efectivo muestra lo que ve la tienda en este momento.</div></div><span className="rounded-full bg-black/5 px-2.5 py-1 text-[10px] font-black text-black/45">{campaigns.length}</span></div>
          {campaignsQuery.isError ? <AdminEmpty title="No se pudieron cargar las campañas" description="Revisá la conexión e intentá nuevamente."/> : campaigns.length ? <div className="grid gap-3">{campaigns.map(campaign => { const state = campaignStatus(campaign); return <article key={campaign.id} className="rounded-[20px] border border-black/7 bg-[#faf8f2] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-black">{campaign.name}</h2><span className={`rounded-full px-2 py-1 text-[9px] font-black ${statusClass(state)}`}>{statusLabel(state)}</span></div><div className="mt-1 text-[10px] font-semibold text-black/42">{brandLabel(campaign.brandId)} · prioridad {campaign.priority ?? 0}</div>{campaign.description && <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-black/52">{campaign.description}</p>}</div><div className="flex gap-2"><button type="button" onClick={() => editCampaign(campaign)} className="admin-icon-button" aria-label={`Editar ${campaign.name}`}><Pencil size={14}/></button><button type="button" onClick={() => duplicateCampaign(campaign)} className="admin-icon-button" aria-label={`Duplicar ${campaign.name}`}><Copy size={14}/></button><button type="button" onClick={() => { if (window.confirm(`¿Archivar “${campaign.name}”? Sus banners y promociones dejarán de publicarse.`)) deleteCampaign.mutate(campaign.id); }} className="admin-icon-button !text-red-600" aria-label={`Archivar ${campaign.name}`}><Archive size={14}/></button></div></div><div className="mt-3 grid gap-2 border-t border-black/6 pt-3 text-[10px] text-black/45 sm:grid-cols-2"><span><CalendarDays className="mr-1 inline" size={12}/> {campaign.startsAt ? dateLabel(campaign.startsAt) : 'Inicio manual'}{campaign.endsAt ? ` → ${dateLabel(campaign.endsAt)}` : ''}</span><span>{campaign.bannerCount ?? 0} banners · {campaign.promotionCount ?? 0} promociones</span></div></article>; })}</div> : <AdminEmpty title="Todavía no hay campañas" description="Creá un borrador y asociá banners o promociones cuando estén listos."/>}
        </AdminCard>
      </div>

      <div className="grid content-start gap-5">
        <AdminCard>
          <form onSubmit={submitPromotion} className="grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-sm font-black">{promotionEditing ? 'Editar promoción' : 'Nueva promoción'}</div><div className="mt-1 text-[10px] leading-relaxed text-black/42">El precio final se valida de nuevo en el backend al reservar stock.</div></div>{promotionEditing && <button type="button" onClick={() => { setPromotionEditing(null); setPromotionDraft(promotionEmpty); }} className="admin-icon-button" aria-label="Cancelar edición"><X size={15}/></button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="admin-field-label">Nombre<input required className="admin-input" value={promotionDraft.name} onChange={event => setPromotionDraft(current => ({ ...current, name: event.target.value }))} placeholder="20% mates seleccionados"/></label>
              <label className="admin-field-label">Campaña<select className="admin-input" value={promotionDraft.campaignId} onChange={event => setPromotionDraft(current => ({ ...current, campaignId: event.target.value ? Number(event.target.value) : '' }))}><option value="">Sin campaña</option>{campaigns.filter(campaign => campaignStatus(campaign) !== 'archived').map(campaign => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}</select></label>
              <label className="admin-field-label">Marca<select className="admin-input" value={promotionDraft.brandId} onChange={event => setPromotionDraft(current => ({ ...current, brandId: event.target.value as PromotionDraft['brandId'] }))}><option value="">Ambas marcas</option><option value="amargos">Bien Amargos</option><option value="enyerbados">Bien Yerbados</option></select></label>
              <label className="admin-field-label">Tipo de descuento<select className="admin-input" value={promotionDraft.discountType} onChange={event => setPromotionDraft(current => ({ ...current, discountType: event.target.value as DiscountType }))}><option value="percent">Porcentaje</option><option value="fixed">Monto fijo</option><option value="price">Precio promocional</option></select></label>
              <label className="admin-field-label">{promotionDraft.discountType === 'percent' ? 'Porcentaje' : promotionDraft.discountType === 'fixed' ? 'Monto a descontar' : 'Precio final'}<input required className="admin-input" type="number" min="0" step="0.01" value={promotionDraft.discountValue} onChange={event => setPromotionDraft(current => ({ ...current, discountValue: event.target.value }))}/></label>
              <label className="admin-field-label">Precio mínimo (opcional)<input className="admin-input" type="number" min="0" step="0.01" value={promotionDraft.minPrice} onChange={event => setPromotionDraft(current => ({ ...current, minPrice: event.target.value }))}/></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2"><label className="admin-field-label">Inicio (Argentina)<input className="admin-input" type="datetime-local" value={promotionDraft.startsAt} onChange={event => setPromotionDraft(current => ({ ...current, startsAt: event.target.value }))}/></label><label className="admin-field-label">Finalización (Argentina)<input className="admin-input" type="datetime-local" value={promotionDraft.endsAt} onChange={event => setPromotionDraft(current => ({ ...current, endsAt: event.target.value }))}/></label><label className="admin-field-label">Prioridad<input className="admin-input" type="number" min="0" max="9999" value={promotionDraft.priority} onChange={event => setPromotionDraft(current => ({ ...current, priority: Number(event.target.value) }))}/></label><div className="grid content-end gap-2 pb-1 text-[10px] font-black"><label className="flex items-center gap-2"><input type="checkbox" checked={promotionDraft.active} onChange={event => setPromotionDraft(current => ({ ...current, active: event.target.checked }))}/> Activa</label><label className="flex items-center gap-2"><input type="checkbox" checked={promotionDraft.stackable} onChange={event => setPromotionDraft(current => ({ ...current, stackable: event.target.checked }))}/> Permitir acumulación</label></div></div>
            <div className="grid gap-3 md:grid-cols-3"><SelectableProducts products={products} value={promotionDraft.productIds} onChange={productIds => setPromotionDraft(current => ({ ...current, productIds, variantIds: current.variantIds.filter(id => products.some(product => productIds.includes(product.id) && product.variants?.some(variant => variant.id === id))) }))} label="Productos elegibles"/><SelectableVariants products={products} productIds={promotionDraft.productIds} value={promotionDraft.variantIds} onChange={variantIds => setPromotionDraft(current => ({ ...current, variantIds }))}/><SelectableCategories categories={categories} value={promotionDraft.categoryIds} onChange={categoryIds => setPromotionDraft(current => ({ ...current, categoryIds }))}/></div>
            <button disabled={savePromotion.isPending} className="admin-primary-button justify-center"><Tag size={15}/>{savePromotion.isPending ? 'Guardando…' : promotionEditing ? 'Guardar promoción' : 'Crear promoción'}</button>
          </form>
        </AdminCard>

        <AdminCard>
          <div className="mb-4 flex items-start justify-between gap-3"><div><div className="admin-card-title">Promociones activables</div><div className="admin-card-description">Prioridad y acumulación se resuelven en la API, nunca desde el navegador.</div></div><span className="rounded-full bg-black/5 px-2.5 py-1 text-[10px] font-black text-black/45">{promotions.length}</span></div>
          {promotionsQuery.isError ? <AdminEmpty title="No se pudieron cargar las promociones"/> : promotions.length ? <div className="grid gap-3">{promotions.map(promotion => { const type = promotionType(promotion); const amount = promotionValue(promotion); const state = promotion.effectiveStatus || (promotion.active || promotion.lifecycle === 'published' ? 'active' : 'draft'); const value = type === 'percent' ? `${amount}%` : money(amount); return <article key={promotion.id} className="rounded-[18px] border border-black/7 bg-[#faf8f2] p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><div className="truncate text-sm font-black">{promotion.name}</div><span className={`rounded-full px-2 py-1 text-[9px] font-black ${statusClass(state)}`}>{statusLabel(state)}</span></div><div className="mt-1 text-[10px] font-semibold text-black/42">{brandLabel(promotion.brandId)} · prioridad {promotion.priority ?? 0}{promotion.stackable ? ' · acumulable' : ''}</div><div className="mt-2 text-[13px] font-black text-[#174d35]">{type === 'percent' ? `${value} OFF` : type === 'fixed' ? `${value} menos` : `queda en ${value}`}</div></div><div className="flex gap-2"><button type="button" onClick={() => editPromotion(promotion)} className="admin-icon-button" aria-label={`Editar ${promotion.name}`}><Pencil size={14}/></button><button type="button" onClick={() => { if (window.confirm(`¿Archivar “${promotion.name}”?`)) deletePromotion.mutate(promotion.id); }} className="admin-icon-button !text-red-600" aria-label={`Archivar ${promotion.name}`}><Trash2 size={14}/></button></div></div>{(promotion.startsAt || promotion.endsAt) && <div className="mt-3 border-t border-black/6 pt-2 text-[9px] font-semibold text-black/42"><CalendarDays className="mr-1 inline" size={11}/>{promotion.startsAt ? dateLabel(promotion.startsAt) : 'Inicio manual'}{promotion.endsAt ? ` → ${dateLabel(promotion.endsAt)}` : ''}</div>}</article>; })}</div> : <AdminEmpty title="Todavía no hay promociones" description="Las promociones se guardan inactivas por defecto para evitar descuentos accidentales."/>}
        </AdminCard>

        <AdminCard>
          <div className="mb-4 flex items-start justify-between gap-3"><div><div className="admin-card-title">Calendario comercial</div><div className="admin-card-description">Próximas publicaciones y vencimientos. Zona horaria: Argentina.</div></div><CalendarDays size={17} className="text-[#174d35]"/></div>
          {calendarQuery.isError ? <AdminEmpty title="No se pudo cargar el calendario"/> : calendar.length ? <div className="grid gap-2">{calendar.slice(0, 16).map((item, index) => <div key={`${item.kind || 'event'}-${item.id || index}`} className="flex gap-3 rounded-[15px] border border-black/6 bg-white/55 p-3"><div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${item.kind === 'promotion' ? 'bg-amber-100 text-amber-800' : item.kind === 'banner' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'}`}>{item.kind === 'promotion' ? <Tag size={14}/> : item.kind === 'banner' ? <Eye size={14}/> : <Megaphone size={14}/>}</div><div className="min-w-0"><div className="truncate text-[11px] font-black">{item.name || item.title || 'Actividad comercial'}</div><div className="mt-1 text-[9px] font-semibold text-black/43">{item.startsAt ? dateLabel(item.startsAt) : 'Sin inicio'}{item.endsAt ? ` → ${dateLabel(item.endsAt)}` : ''} · {brandLabel(item.brandId)}</div></div></div>)}</div> : <AdminEmpty title="No hay actividad programada" description="Las campañas, banners y promociones con fecha aparecerán acá."/>}
        </AdminCard>
      </div>
    </div>
  </AdminPage>;
}

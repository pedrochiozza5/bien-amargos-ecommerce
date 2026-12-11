import { ArrowLeftRight, CreditCard, MessageCircle, CheckCircle2, LockKeyhole } from 'lucide-react';

const methods = [
  { id: 'whatsapp', title: 'Coordinar por WhatsApp', description: 'Reservá tus productos y acordá el pago con nosotros.', icon: MessageCircle, available: true },
  { id: 'transfer', title: 'Transferencia bancaria', description: 'Desde tu banco o billetera. Acreditación a verificar.', icon: ArrowLeftRight, available: false },
  { id: 'mercadopago', title: 'Mercado Pago', description: 'Tarjetas y otros medios habilitados por Mercado Pago.', icon: CreditCard, available: false },
] as const;

/** V4.2 UX foundation. Online methods stay unavailable until server integration is ready. */
export function CheckoutPaymentMethods() {
  return (
    <fieldset className="mt-8 min-w-0 border-t border-black/10 pt-6">
      <legend className="sr-only">Medio de pago</legend>
      <h2 className="flex items-center gap-2 text-sm font-black text-[#174d35]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#174d35]/10 text-xs">03</span> Elegí cómo pagar</h2>
      <div className="mt-4 grid gap-2.5">
        {methods.map(({ id, title, description, icon: Icon, available }) => (
          <label key={id} className={`flex items-center gap-3 rounded-[20px] border p-3.5 sm:p-4 ${available ? 'border-[#174d35] bg-[#174d35]/5' : 'border-black/10 bg-white/45'}`}>
            <input className="sr-only" type="radio" name="paymentMethod" value={id} checked={available} disabled={!available} readOnly aria-describedby={`payment-${id}-description`} />
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${available ? 'bg-[#174d35] text-white' : 'bg-black/5 text-black/55'}`}><Icon size={21}/></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-black text-[#17311f]">{title}</span><span id={`payment-${id}-description`} className="mt-1 block text-xs leading-relaxed text-black/65">{description}</span>{!available && <span className="mt-1 block text-[11px] font-bold text-black/60">Próximamente · no disponible</span>}</span>
            {available ? <CheckCircle2 size={20} className="shrink-0 text-[#174d35]"/> : <LockKeyhole size={17} className="shrink-0 text-black/45"/>}
          </label>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-black/60">No se realizará ningún débito al reservar. Los nuevos medios se habilitarán una vez verificados.</p>
    </fieldset>
  );
}

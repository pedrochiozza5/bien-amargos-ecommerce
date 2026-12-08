import type { BrandId } from '@/lib/types';
import { AnimatedContent } from '@/components/motion/AnimatedContent';

/**
 * Historia de las dos marcas. La foto de Seba y Jere es un recurso compartido
 * y se publica en /public/brand/chicos.webp, sin depender de uploads privados.
 */
export function EditorialFeature({ brand }: { brand: BrandId }) {
  const isYerbados = brand === 'enyerbados';
  const headingId = isYerbados ? 'yerbados-quienes-somos' : 'amargos-quienes-somos';

  return (
    <section aria-labelledby={headingId} className="px-4 pb-16 pt-10 sm:px-6 lg:px-10 lg:pb-24 lg:pt-14">
      <AnimatedContent
        className={`mx-auto max-w-[1580px] overflow-hidden rounded-[28px] border sm:rounded-[34px] ${
          isYerbados
            ? 'border-[#634d30]/10 bg-[#f1e5d2]'
            : 'border-[#1a3829]/10 bg-[#f7f3ea]'
        }`}
      >
        <div className="grid items-stretch lg:grid-cols-[1fr_1fr] xl:grid-cols-[.94fr_1.06fr]">
          {/* La fotografía siempre queda a la izquierda en escritorio. */}
          <div className="relative min-h-[310px] overflow-hidden sm:min-h-[440px] lg:min-h-[610px]">
            <img
              src="/brand/chicos.webp"
              alt="Seba y Jere compartiendo su proyecto matero"
              loading="lazy"
              decoding="async"
              width={720}
              height={1600}
              className="absolute inset-0 h-full w-full object-cover object-[50%_55%]"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
            <span className="absolute bottom-5 left-5 rounded-full border border-white/25 bg-black/30 px-3.5 py-2 font-mono-ui text-[9px] font-bold uppercase tracking-[.14em] text-white backdrop-blur-sm sm:bottom-7 sm:left-7">
              Seba y Jere · Nuestra historia
            </span>
          </div>

          <div className="flex flex-col justify-center px-7 py-11 sm:px-12 sm:py-16 lg:px-12 lg:py-16 xl:px-16">
            <p className={`font-mono-ui text-[10px] font-bold uppercase tracking-[.2em] ${isYerbados ? 'text-[#7b5b28]' : 'text-[#496150]'}`}>
              Nuestra historia
            </p>
            <h2
              id={headingId}
              className="mt-4 text-[clamp(2.3rem,4.7vw,4.8rem)] font-black leading-[.99] tracking-[-.065em] text-[#192b20]"
            >
              ¿Quiénes somos?
            </h2>
            <span aria-hidden="true" className={`mt-6 h-1 w-20 rounded-full ${isYerbados ? 'bg-[#bd8c24]' : 'bg-[#164b36]'}`} />
            <div className="mt-7 max-w-[690px] space-y-5 text-[clamp(.98rem,1.2vw,1.12rem)] font-medium leading-[1.8] text-[#29362c] sm:space-y-6">
              <p>En Bien Amargos no solo vendemos productos, compartimos una pasión. Nacimos con la idea de acercar piezas con personalidad, buena terminación y ese detalle que hace especial cada mate.</p>
              <p>Cuidamos la selección, la presentación y la atención para que elegir tu compañero de todos los días sea una experiencia simple y acertada.</p>
              <p>Somos Seba y Jere, dos amigos y estudiantes universitarios que decidieron transformar esa pasión en un proyecto propio.</p>
            </div>
          </div>
        </div>
      </AnimatedContent>
    </section>
  );
}

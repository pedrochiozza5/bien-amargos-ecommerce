import { useCallback, useEffect, useRef, useState } from 'react';
import { BrandGlyph } from './BrandGlyph';
import { INTRO_SESSION_KEY, introVideoCandidates, shouldShowAmargosIntro } from '@/lib/brandIntro';
import { INTRO_MAX_VISIBLE_MS, remainingIntroMilliseconds } from '@/lib/introTiming';

/** La intro audiovisual es solo móvil. En PC se entra directamente a la tienda. */
const FADE_OUT_MS = 420;
const MOBILE_RETRY_MS = 4400;

function readIntroEligibility(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  let alreadySeen = false;
  try { alreadySeen = window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1'; } catch { /* Opcional */ }
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return shouldShowAmargosIntro({
    pathname: window.location.pathname,
    desktop: window.matchMedia('(min-width: 768px)').matches,
    alreadySeen,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: connection?.saveData === true,
    forcePreview: params.get('probar-intro') === '1',
    disabled: params.get('sin-intro') === '1',
  });
}

function initialMedia() {
  const desktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;
  return {
    desktop,
    candidates: introVideoCandidates(desktop),
    poster: '/intro/mate-cebandose-poster.webp',
  };
}

/** Sólo se monta en la portada de Bien Amargos. */
export function BrandIntro() {
  const [visible, setVisible] = useState(readIntroEligibility);
  // Si la pantalla pasa a modo escritorio mientras se ve la intro, ocultarla inmediatamente.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const handleDesktop = () => { if (query.matches) setVisible(false); };
    query.addEventListener('change', handleDesktop);
    return () => query.removeEventListener('change', handleDesktop);
  }, []);
  const [closing, setClosing] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [media] = useState(initialMedia);
  const [sourceIndex, setSourceIndex] = useState(0);
  const currentSource = media.candidates[sourceIndex];
  const closingRef = useRef(false);
  const skipRef = useRef<HTMLButtonElement>(null);
  const timersRef = useRef<number[]>([]);
  const startedAtRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playbackStartedRef = useRef(false);
  const sourceIndexRef = useRef(0);
  const failedRef = useRef(false);

  const schedule = useCallback((callback: () => void, ms: number) => {
    const id = window.setTimeout(callback, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const closeNow = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    try { window.sessionStorage.setItem(INTRO_SESSION_KEY, '1'); } catch { /* Opcional */ }
    schedule(() => setVisible(false), FADE_OUT_MS);
  }, [schedule]);

  const closeAfterMinimum = useCallback(() => {
    if (closingRef.current) return;
    const remaining = remainingIntroMilliseconds(performance.now() - startedAtRef.current);
    if (remaining === 0) closeNow();
    else schedule(closeNow, remaining);
  }, [closeNow, schedule]);

  const advanceMedia = useCallback(() => {
    if (failedRef.current || closingRef.current) return;
    const next = sourceIndexRef.current + 1;
    playbackStartedRef.current = false;
    setIsPlaying(false);
    if (next < media.candidates.length) {
      sourceIndexRef.current = next;
      setSourceIndex(next);
    } else {
      failedRef.current = true;
      setVideoFailed(true);
    }
  }, [media.candidates.length]);

  // La carga del vídeo puede quedar atascada sin disparar `error`, especialmente
  // tras una publicación parcial o con ciertas capas de caché de Hostinger.
  useEffect(() => {
    if (!visible || videoFailed || closing) return;
    const sourceAtStart = sourceIndex;
    const ms = MOBILE_RETRY_MS;
    const id = window.setTimeout(() => {
      if (!playbackStartedRef.current && sourceIndexRef.current === sourceAtStart) advanceMedia();
    }, ms);
    return () => window.clearTimeout(id);
  }, [visible, closing, videoFailed, sourceIndex, media.desktop, advanceMedia]);

  useEffect(() => {
    if (!visible) return;
    startedAtRef.current = performance.now();
    try { window.sessionStorage.setItem(INTRO_SESSION_KEY, '1'); } catch { /* Opcional */ }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    schedule(closeNow, INTRO_MAX_VISIBLE_MS);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeNow(); }
      if (event.key === 'Tab') { event.preventDefault(); skipRef.current?.focus(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    skipRef.current?.focus({ preventScroll: true });
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, closeNow, schedule]);

  useEffect(() => {
    if (!visible || !videoFailed) return;
    const remaining = remainingIntroMilliseconds(performance.now() - startedAtRef.current, true);
    const id = window.setTimeout(closeNow, remaining);
    return () => window.clearTimeout(id);
  }, [visible, videoFailed, closeNow]);

  if (!visible) return null;

  return (
    <section
      className={`brand-intro ${closing ? 'brand-intro--closing' : ''} ${isPlaying ? 'brand-intro--playing' : ''}`}
      role="dialog" aria-modal="true" aria-label="Bienvenida a Bien Amargos"
    >
      <div className="brand-intro__media" aria-hidden="true">
        {!videoFailed && (
          <video
            key={currentSource}
            ref={videoRef}
            className="brand-intro__video"
            src={currentSource}
            autoPlay muted playsInline preload="auto" disablePictureInPicture
            poster={media.poster}
            onCanPlay={() => {
              // `autoPlay` debería funcionar al estar muted; reintentar play() ayuda
              // con navegadores de escritorio que esperan `canplay`.
              if (playbackStartedRef.current || closingRef.current) return;
              const attempt = sourceIndex;
              const promise = videoRef.current?.play();
              promise?.catch((error: unknown) => {
                // AbortError es esperado si React ya cambió de fuente.
                if ((error as { name?: string })?.name === 'AbortError') return;
                if (sourceIndexRef.current === attempt) advanceMedia();
              });
            }}
            onPlaying={() => { playbackStartedRef.current = true; setIsPlaying(true); }}
            onEnded={closeAfterMinimum}
            onError={advanceMedia}
          />
        )}
        <div className="brand-intro__film-caption">
          <span>01 / EL RITUAL</span>
          <span>MAR DE AJÓ · ARGENTINA</span>
        </div>
      </div>
      <div className="brand-intro__shade" aria-hidden="true" />
      <div className="brand-intro__grain" aria-hidden="true" />
      <div className="brand-intro__wordmark">
        <span className="brand-intro__mark"><BrandGlyph kind="mate" className="h-7 w-7" /></span>
        <span className="brand-intro__eyebrow">MAR DE AJÓ · ARGENTINA</span>
        <h2><span>Bien</span> <span>Amargos</span></h2>
        <p>Rondas en todos lados.</p>
      </div>
      <button ref={skipRef} type="button" className="brand-intro__skip" onClick={closeNow}>
        Saltar intro <span aria-hidden="true">↗</span>
      </button>
      <div className="brand-intro__bottom" aria-hidden="true">
        <span>UNA RONDA EMPIEZA ACÁ</span>
        <div className="brand-intro__progress"><span /></div>
      </div>
    </section>
  );
}

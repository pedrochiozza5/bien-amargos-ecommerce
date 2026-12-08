/** Duraciones de la bienvenida: no dependen de eventos multimedia del navegador. */
export const INTRO_MIN_VISIBLE_MS = 3300;
export const INTRO_FALLBACK_VISIBLE_MS = 3900;
export const INTRO_MAX_VISIBLE_MS = 8500;

/** Cuánto falta para poder cerrar por fin de video o por falta de reproducción. */
export function remainingIntroMilliseconds(elapsedMs: number, fallback = false): number {
  const target = fallback ? INTRO_FALLBACK_VISIBLE_MS : INTRO_MIN_VISIBLE_MS;
  return Math.max(0, target - Math.max(0, elapsedMs));
}

/** Decide si se muestra la bienvenida cinematográfica en la sesión actual. */
export const INTRO_SESSION_KEY = 'bienamargos:intro:v2.3.3:seen';

export interface IntroEligibility {
  pathname: string;
  desktop?: boolean;
  alreadySeen: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  forcePreview?: boolean;
  disabled?: boolean;
}

export function shouldShowAmargosIntro(options: IntroEligibility): boolean {
  if (options.pathname !== '/' || options.disabled || options.desktop) return false;
  // La prueba explícita permite diagnosticar incluso equipos con animaciones reducidas.
  if (options.forcePreview) return true;
  if (options.reducedMotion || options.saveData) return false;
  return !options.alreadySeen;
}

/** La intro se utiliza exclusivamente en móviles; PC muestra la portada directamente. */
export function introVideoCandidates(desktop: boolean): string[] {
  return desktop ? [] : ['/intro/mate-cebandose-mobile.mp4'];
}

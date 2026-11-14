const SEEN_KEY = 'lia:brand-splash-seen';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let decision: boolean | null = null;

const markSeen = (): boolean => {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return true;
    sessionStorage.setItem(SEEN_KEY, '1');
    return false;
  } catch {
    // Storage bloqueado (modo privado estricto): se muestra igual, sin recordar.
    return false;
  }
};

/**
 * Una sola vez por sesión del navegador y nunca con "reducir movimiento".
 * Se memoriza por carga de página: StrictMode ejecuta dos veces los inicializadores
 * y la segunda lectura ya encontraría la marca recién escrita.
 */
export const shouldShowBrandSplash = (): boolean => {
  if (decision === null) {
    const reducedMotion = globalThis.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
    decision = !reducedMotion && !markSeen();
  }
  return decision;
};

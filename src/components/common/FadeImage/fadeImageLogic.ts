/** Reintentar `src` solo si es otra foto que la mostrada y no falló ya (evita el bucle con fallback). */
export const shouldProbeSrc = (src: string, shown: string, failedSrc: string): boolean =>
  src !== shown && src !== failedSrc;

export interface FailureResolution {
  /** Foto a mostrar; undefined = no hay otra opción, queda la actual. */
  nextShown: string | undefined;
  failedSrc: string;
}

/** Qué hacer cuando `failed` no carga: pasar al respaldo y recordar que `failed` ya falló. */
export const resolveFailure = (failed: string, fallbackSrc: string | undefined): FailureResolution =>
  fallbackSrc && failed !== fallbackSrc
    ? { nextShown: fallbackSrc, failedSrc: failed }
    : { nextShown: undefined, failedSrc: '' };

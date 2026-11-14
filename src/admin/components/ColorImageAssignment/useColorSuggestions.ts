import { useCallback, useEffect, useRef, useState } from 'react';
import { extractPalette, isAnalyzableUrl, type PaletteEntry } from '../../../utils/imageColors';

export type PhotoAnalysis =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'unanalyzable' }
  | { status: 'done'; palette: PaletteEntry[] };

export interface AnalysisProgress {
  done: number;
  total: number;
}

const CONCURRENCY = 2;

const isAbort = (error: unknown): boolean => error instanceof Error && error.name === 'AbortError';

/**
 * Análisis de colores de las fotos, solo bajo demanda (`analyze`). Cola de a 2; se cancela al
 * deshabilitarse (cerrar el modal o cambiar de pestaña), al desmontar o al volver a analizar.
 * Un fallo queda como estado de la foto: nunca lanza ni bloquea el guardado.
 */
export const useColorSuggestions = (enabled: boolean) => {
  const [results, setResults] = useState<Record<string, PhotoAnalysis>>({});
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  // Reintentos individuales: controller propio por foto, así no abortan el lote en curso.
  const retryControllersRef = useRef<Map<string, AbortController>>(new Map());

  const dropLoading = useCallback((keep: (url: string) => boolean = () => false) => {
    setResults((prev) => Object.fromEntries(
      Object.entries(prev).filter(([url, value]) => value.status !== 'loading' || keep(url)),
    ));
  }, []);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    retryControllersRef.current.forEach((controller) => controller.abort());
    retryControllersRef.current.clear();
    dropLoading();
    setProgress(null);
  }, [dropLoading]);

  useEffect(() => {
    if (!enabled) return undefined;
    return cancel;
  }, [enabled, cancel]);

  const analyze = useCallback((urls: string[]) => {
    controllerRef.current?.abort();
    // Las fotos que el lote abortado dejó en "Analizando…" vuelven a un estado terminal coherente.
    dropLoading((url) => retryControllersRef.current.has(url));
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;

    const analyzable = urls.filter(isAnalyzableUrl);
    const initial: Record<string, PhotoAnalysis> = {};
    urls.forEach((url) => {
      initial[url] = isAnalyzableUrl(url) ? { status: 'loading' } : { status: 'unanalyzable' };
    });
    setResults((prev) => ({ ...prev, ...initial }));
    setProgress(analyzable.length > 0 ? { done: 0, total: analyzable.length } : null);

    const queue = [...analyzable];
    const finish = (url: string, outcome: PhotoAnalysis) => {
      if (signal.aborted) return;
      setResults((prev) => ({ ...prev, [url]: outcome }));
      setProgress((prev) => (prev ? { ...prev, done: prev.done + 1 } : prev));
    };
    const worker = async () => {
      for (let url = queue.shift(); url !== undefined && !signal.aborted; url = queue.shift()) {
        try {
          finish(url, { status: 'done', palette: await extractPalette(url, signal) });
        } catch (error) {
          if (!isAbort(error)) finish(url, { status: 'error' });
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker)).then(() => {
      if (!signal.aborted) setProgress(null);
    });
  }, [dropLoading]);

  const retry = useCallback((url: string) => {
    if (retryControllersRef.current.has(url)) return;
    const controller = new AbortController();
    retryControllersRef.current.set(url, controller);
    setResults((prev) => ({ ...prev, [url]: { status: 'loading' } }));
    const settle = (outcome: PhotoAnalysis) => {
      if (retryControllersRef.current.get(url) !== controller) return;
      retryControllersRef.current.delete(url);
      if (!controller.signal.aborted) setResults((prev) => ({ ...prev, [url]: outcome }));
    };
    extractPalette(url, controller.signal).then(
      (palette) => settle({ status: 'done', palette }),
      (error: unknown) => (isAbort(error) ? undefined : settle({ status: 'error' })),
    );
  }, []);

  return { results, progress, analyze, retry, cancel };
};

import { useCallback, useRef } from 'react';

/**
 * Última URL no vacía de cada fila de foto. Si el admin vacía el campo y pega otra URL, sirve
 * para saber de qué foto venían las asignaciones por color. Es solo un valor de apoyo para
 * handlers (no se renderiza), por eso vive en un ref.
 */
export const useRememberedImageUrls = () => {
  const urlsRef = useRef<Record<number, string>>({});
  const remember = useCallback((index: number, url: string) => {
    if (url.trim()) urlsRef.current[index] = url;
  }, []);
  const recall = useCallback((index: number): string | undefined => urlsRef.current[index], []);
  const reset = useCallback(() => { urlsRef.current = {}; }, []);
  return { remember, recall, reset };
};

import { useEffect, useRef, type RefObject } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Cuando `changeKey` cambia, lleva el elemento al borde superior de la ventana, pero solo si
 * la persona ya lo dejó arriba (scrolleó hacia abajo). No actúa en el primer render.
 */
export const useScrollIntoViewOnChange = (ref: RefObject<HTMLElement | null>, changeKey: string) => {
  const previousKeyRef = useRef(changeKey);
  useEffect(() => {
    if (previousKeyRef.current === changeKey) return;
    previousKeyRef.current = changeKey;
    const element = ref.current;
    if (!element || element.getBoundingClientRect().top >= 0) return;
    const reduceMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [changeKey, ref]);
};

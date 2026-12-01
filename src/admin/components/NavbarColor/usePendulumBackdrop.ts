import { useMemo } from 'react';
import type { PendulumDesign } from '../../../utils/carouselPendulum';
import { averageRgb, hexToRgb, type Rgb } from '../../../utils/navbarColor';
import { useBackdropColor, type Backdrop } from './useBackdropColor';

// El menú cruza las dos mitades del péndulo (pregunta y respuesta): se mide
// contra el promedio de ambos fondos.
export function usePendulumBackdrop(design: PendulumDesign | null): Backdrop {
  const solid = useMemo((): Rgb | null => {
    if (!design) return null;
    const colors = [design.questionBackground, design.answerBackground].flatMap((hex) => hexToRgb(hex) ?? []);
    return colors.length > 0 ? averageRgb(colors) : null;
  }, [design]);
  return useBackdropColor(null, solid);
}

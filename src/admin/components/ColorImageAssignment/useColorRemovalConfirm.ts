import { useCallback, useState } from 'react';

interface ColorVariantDraft {
  name: string;
  optionsText: string;
  imagesByOption?: Record<string, string[]>;
}

type VariantField = 'name' | 'optionsText';

interface PendingChange {
  index: number;
  value: string;
  affectedColors: number;
}

const splitOptions = (optionsText: string): string[] =>
  optionsText.split(',').map((option) => option.trim()).filter(Boolean);

/** Cuántos de los colores que se van a quitar tienen fotos asignadas. */
export const countRemovedColorsWithPhotos = (variant: ColorVariantDraft | undefined, nextOptionsText: string): number => {
  if (!variant?.imagesByOption || variant.name.trim().toLowerCase() !== 'color') return 0;
  const kept = new Set(splitOptions(nextOptionsText));
  return splitOptions(variant.optionsText).filter(
    (option) => !kept.has(option) && (variant.imagesByOption?.[option]?.length ?? 0) > 0,
  ).length;
};

/**
 * Envuelve el cambio de variantes: si quitar un color descartaría fotos asignadas, espera la
 * confirmación del admin. `dialogProps` va directo a ConfirmationModal.
 */
export const useColorRemovalConfirm = (
  variants: ColorVariantDraft[],
  apply: (index: number, field: VariantField, value: string) => void,
) => {
  const [pending, setPending] = useState<PendingChange | null>(null);

  const guardedUpdate = useCallback((index: number, field: VariantField, value: string) => {
    const affectedColors = field === 'optionsText' ? countRemovedColorsWithPhotos(variants[index], value) : 0;
    if (affectedColors > 0) {
      setPending({ index, value, affectedColors });
      return;
    }
    apply(index, field, value);
  }, [variants, apply]);

  const dialogProps = {
    isOpen: pending !== null,
    onClose: () => setPending(null),
    title: 'Quitar color',
    message: pending && pending.affectedColors > 1
      ? 'Los colores que vas a quitar tienen fotos asignadas. Las fotos se mantienen, pero dejan de estar asociadas a esos colores.'
      : 'El color que vas a quitar tiene fotos asignadas. Las fotos se mantienen, pero dejan de estar asociadas a ese color.',
    status: 'info' as const,
    actionButtonText: 'Quitar color',
    cancelButtonText: 'Cancelar',
    onActionClick: () => {
      if (pending) apply(pending.index, 'optionsText', pending.value);
    },
  };

  return { guardedUpdate, dialogProps };
};

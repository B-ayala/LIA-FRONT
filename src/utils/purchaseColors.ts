import type { Product } from '../types/product';
import { hasPhotosForColor } from './colorSelection';
import { getImageForSelection } from './imagesByColor';
import { isSizeVariant } from './productVariants';

type UnitsConfig = ReadonlyArray<Record<string, string> | null | undefined> | null | undefined;

export interface PurchaseColorGroup {
  /** Valor tal cual se guardó ("Rojo" o "Nombre|#hex"). */
  color: string;
  quantity: number;
  sizes: string[];
}

const readKey = (unit: Record<string, string>, matches: (name: string) => boolean): string | undefined => {
  const key = Object.keys(unit).find(matches);
  const value = key ? unit[key] : undefined;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};

/** Agrupa las unidades de una compra por color (orden de aparición), con cantidad y talles. Tolera null/formas viejas. */
export const groupPurchaseColors = (unitsConfig: UnitsConfig): PurchaseColorGroup[] => {
  const groups = new Map<string, PurchaseColorGroup>();
  for (const unit of unitsConfig ?? []) {
    if (!unit || typeof unit !== 'object') continue;
    const color = readKey(unit, (name) => name.trim().toLowerCase() === 'color');
    if (!color) continue;
    const group = groups.get(color) ?? { color, quantity: 0, sizes: [] };
    group.quantity += 1;
    const size = readKey(unit, isSizeVariant);
    if (size && !group.sizes.includes(size)) group.sizes.push(size);
    groups.set(color, group);
  }
  return [...groups.values()];
};

/** Talles de las unidades sin color (productos que solo tienen talle). */
export const getPurchaseSizesWithoutColor = (unitsConfig: UnitsConfig): string[] => {
  const sizes: string[] = [];
  for (const unit of unitsConfig ?? []) {
    if (!unit || typeof unit !== 'object') continue;
    if (readKey(unit, (name) => name.trim().toLowerCase() === 'color')) continue;
    const size = readKey(unit, isSizeVariant);
    if (size && !sizes.includes(size)) sizes.push(size);
  }
  return sizes;
};

/**
 * Foto a mostrar: la del primer color comprado según el producto ACTUAL, solo si ese color tiene
 * fotos asignadas; si no (producto borrado, color sin fotos o cambiado) se usa la foto guardada en la compra.
 */
export const resolvePurchaseImage = (
  groups: readonly PurchaseColorGroup[],
  product: Product | null | undefined,
  snapshot: string | null | undefined,
): string => {
  const firstColor = groups[0]?.color;
  if (product && firstColor && hasPhotosForColor(product, firstColor)) {
    const image = getImageForSelection(product, firstColor);
    if (image) return image;
  }
  return snapshot ?? '';
};

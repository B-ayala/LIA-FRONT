import type { Variant } from '../../../types/product';
import { isSizeVariant } from '../../../utils/productVariants';

/**
 * Un producto "Activo" lo ve el cliente: tiene que estar completo. "Inactivo" funciona como
 * borrador y solo exige nombre y precio. Misma regla en el backend (utils/productPublishing.js).
 */
export type ActiveRequirement = 'category' | 'images' | 'color' | 'sizes' | 'stock';

interface PublishableProduct {
  category: string;
  images: string[];
  variants: Variant[];
}

export const ACTIVE_REQUIREMENT_MESSAGES: Record<ActiveRequirement, string> = {
  category: 'Elegí una categoría: es obligatoria para un producto Activo.',
  images: 'Agregá al menos una foto: es obligatoria para un producto Activo.',
  color: 'Elegí al menos un color: es obligatorio para un producto Activo.',
  sizes: 'Agregá al menos un talle: es obligatorio para un producto Activo.',
  stock: 'Cargá el stock de al menos un talle: es obligatorio para un producto Activo.',
};

const COLOR_VARIANT_NAME = 'color';

const hasColor = (variants: Variant[]): boolean =>
  variants.some((variant) => variant.name.trim().toLowerCase() === COLOR_VARIANT_NAME && variant.options.length > 0)
  || variants.some((variant) => Object.values(variant.colorsByOption ?? {}).some((colors) => colors.length > 0));

const findSizeVariant = (variants: Variant[]): Variant | undefined =>
  variants.find((variant) => isSizeVariant(variant.name) && variant.options.length > 0);

const totalSizeStock = (variant: Variant): number =>
  Object.values(variant.stockByOption ?? {}).reduce((sum, units) => sum + Math.max(0, Number(units) || 0), 0);

/** Primer dato que le falta a un producto Activo, en el orden en que aparecen en el formulario; null si está completo. */
export const findMissingForActive = ({ category, images, variants }: PublishableProduct): ActiveRequirement | null => {
  if (!category.trim()) return 'category';
  if (images.length === 0) return 'images';
  if (!hasColor(variants)) return 'color';
  const sizeVariant = findSizeVariant(variants);
  if (!sizeVariant) return 'sizes';
  if (totalSizeStock(sizeVariant) <= 0) return 'stock';
  return null;
};

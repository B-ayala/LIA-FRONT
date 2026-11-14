import type { Product, Variant } from '../types/product';
import { getColorOptions, getImageForSelection } from './imagesByColor';
import { isSizeVariant } from './productVariants';

type ColorProduct = Pick<Product, 'image' | 'images'> & { variants?: Variant[] | null };

/** Nombre del query param con el que el catálogo le pasa el color filtrado al detalle. */
export const DETAIL_COLOR_PARAM = 'color';

/** Nombre real de la variante Color del producto (case-insensitive). */
export const getColorVariantName = (variants: Variant[] | null | undefined): string | undefined =>
  Array.isArray(variants)
    ? variants.find((variant) => typeof variant?.name === 'string' && variant.name.trim().toLowerCase() === 'color')?.name
    : undefined;

/** Opción de Color del producto que coincide (recortada) con el valor dado. */
export const findColorOption = (variants: Variant[] | null | undefined, value: string | null | undefined): string | undefined => {
  const wanted = value?.trim();
  if (!wanted) return undefined;
  return getColorOptions(variants).find((option) => option.trim() === wanted);
};

/** Color inicial desde ?color=: solo si hay un único valor y existe en las opciones del producto. */
export const resolveInitialColor = (variants: Variant[] | null | undefined, params: URLSearchParams): string | undefined => {
  const values = params.getAll(DETAIL_COLOR_PARAM);
  return values.length === 1 ? findColorOption(variants, values[0]) : undefined;
};

/**
 * Si el talle elegido habilita colores concretos (colorsByOption no vacío) y el color seleccionado
 * no está entre ellos, lo quita de la selección. Sin restricción para ese talle no toca nada.
 */
export const dropColorUnavailableForSize = <T extends Record<string, string>>(
  variants: Variant[] | null | undefined,
  selection: T,
): T => {
  const colorName = getColorVariantName(variants);
  const sizeVariant = Array.isArray(variants) ? variants.find((variant) => isSizeVariant(variant?.name ?? '')) : undefined;
  const color = colorName ? selection[colorName] : undefined;
  const size = sizeVariant ? selection[sizeVariant.name] : undefined;
  if (!colorName || !color || !size) return selection;
  const allowed = sizeVariant?.colorsByOption?.[size];
  if (!allowed || allowed.length === 0 || allowed.includes(color)) return selection;
  const withoutColor: Record<string, string> = { ...selection };
  delete withoutColor[colorName];
  return withoutColor as T;
};

/** Primer color del filtro activo (semántica OR) que el producto realmente tiene. */
export const pickFilteredColor = (variants: Variant[] | null | undefined, activeColors: readonly string[] | undefined): string | undefined => {
  for (const color of activeColors ?? []) {
    const match = findColorOption(variants, color);
    if (match) return match;
  }
  return undefined;
};

/** Ruta al detalle; agrega ?color= solo si el producto tiene un color del filtro. */
export const buildProductDetailPath = (product: { id: string | number } & { variants?: Variant[] | null }, activeColors?: readonly string[]): string => {
  const base = `/product/${product.id}`;
  const color = pickFilteredColor(product.variants, activeColors);
  return color ? `${base}?${DETAIL_COLOR_PARAM}=${encodeURIComponent(color)}` : base;
};

type UnitVariantsLike = ReadonlyArray<Record<string, string> | null | undefined> | null | undefined;

/** Valor del color de la primera unidad que lo tenga (clave 'Color', sin distinguir mayúsculas). */
export const getFirstUnitColor = (unitVariants: UnitVariantsLike): string | undefined => {
  for (const unit of unitVariants ?? []) {
    if (!unit || typeof unit !== 'object') continue;
    const key = Object.keys(unit).find((name) => name.trim().toLowerCase() === 'color');
    const value = key ? unit[key] : undefined;
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
};

/** Foto del producto para el color elegido en la primera unidad; tolera carritos viejos sin mapa. */
export const getImageForUnits = (product: ColorProduct, unitVariants: UnitVariantsLike): string =>
  getImageForSelection(product, getFirstUnitColor(unitVariants));

/** ¿El color tiene fotos propias asignadas (vigentes en `images`) en el producto actual? */
export const hasPhotosForColor = (product: ColorProduct, color: string | null | undefined): boolean => {
  const raw = color ?? '';
  const key = raw.trim();
  if (!key) return false;
  const colorVariant = Array.isArray(product.variants)
    ? product.variants.find((variant) => typeof variant?.name === 'string' && variant.name.trim().toLowerCase() === 'color')
    : undefined;
  const map = colorVariant?.imagesByOption;
  if (!map || typeof map !== 'object') return false;
  // Misma búsqueda que getGalleryImages: clave exacta o recortada.
  const has = (name: string) => Object.prototype.hasOwnProperty.call(map, name);
  const urls = has(raw) ? map[raw] : has(key) ? map[key] : undefined;
  if (!Array.isArray(urls)) return false;
  const gallery = new Set(product.images ?? []);
  return urls.some((url) => typeof url === 'string' && gallery.has(url.trim()));
};

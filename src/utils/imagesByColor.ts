import type { Product, Variant } from '../types/product';

export type ImagesByOption = Record<string, string[]>;

type GalleryProduct = Pick<Product, 'image' | 'images'> & { variants?: Variant[] | null };

const COLOR_VARIANT_NAME = 'color';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Tolerante a datos viejos o mal formados: solo strings no vacíos, sin espacios sobrantes ni repetidos.
const cleanStrings = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const urls = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(urls)];
};

const ownEntry = (record: Record<string, unknown>, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;

const toMapOrUndefined = (entries: [string, string[]][]): ImagesByOption | undefined =>
  entries.length > 0 ? Object.fromEntries(entries) : undefined;

const normalizeMap = (map: unknown): [string, string[]][] => {
  if (!isRecord(map)) return [];
  return Object.entries(map)
    .map(([color, urls]): [string, string[]] => [color, cleanStrings(urls)])
    .filter(([, urls]) => urls.length > 0);
};

/** Opciones de la variante Color (nombre case-insensitive). */
export const getColorOptions = (variants: Variant[] | null | undefined): string[] => {
  if (!Array.isArray(variants)) return [];
  const colorVariant = variants.find(
    (variant) => typeof variant?.name === 'string' && variant.name.trim().toLowerCase() === COLOR_VARIANT_NAME,
  );
  if (!colorVariant || !Array.isArray(colorVariant.options)) return [];
  return colorVariant.options.filter((option): option is string => typeof option === 'string' && option.trim() !== '');
};

/**
 * Deja solo colores vigentes y fotos vigentes (y, si se pasa `isAssignable`, solo las que pueden
 * asociarse a un color). Devuelve undefined si no queda nada.
 */
export const pruneImagesByOption = (
  map: unknown,
  colorOptions: string[],
  images: string[],
  isAssignable: (url: string) => boolean = () => true,
): ImagesByOption | undefined => {
  if (!isRecord(map)) return undefined;
  const validUrls = new Set(cleanStrings(images).filter(isAssignable));
  const entries = [...new Set(colorOptions)]
    .map((color): [string, string[]] => [
      color,
      cleanStrings(ownEntry(map, color)).filter((url) => validUrls.has(url)),
    ])
    .filter(([, urls]) => urls.length > 0);
  return toMapOrUndefined(entries);
};

/**
 * Quita de cada talle los colores que ya no existen. Una entrada que queda vacía se descarta:
 * "sin entrada" significa "sin restricción" (ver ProductDetailView), igual que un array vacío.
 */
export const pruneColorsByOption = (
  colorsByOption: unknown,
  colorOptions: string[],
): Record<string, string[]> | undefined => {
  if (!isRecord(colorsByOption)) return undefined;
  const validColors = new Set(colorOptions);
  const entries = Object.entries(colorsByOption)
    .map(([size, colors]): [string, string[]] => [size, cleanStrings(colors).filter((color) => validColors.has(color))])
    .filter(([, colors]) => colors.length > 0);
  return toMapOrUndefined(entries);
};

/** Asigna la foto al color, o se la quita si ya la tenía. */
export const toggleAssign = (map: unknown, color: string, url: string): ImagesByOption | undefined => {
  const entries = normalizeMap(map);
  const current = entries.find(([key]) => key === color)?.[1] ?? [];
  const nextUrls = current.includes(url) ? current.filter((item) => item !== url) : [...current, url];
  const others = entries.filter(([key]) => key !== color);
  return toMapOrUndefined(nextUrls.length > 0 ? [...others, [color, nextUrls]] : others);
};

/** Foto común: se saca de todos los colores. */
export const markCommon = (map: unknown, url: string): ImagesByOption | undefined =>
  toMapOrUndefined(
    normalizeMap(map)
      .map(([color, urls]): [string, string[]] => [color, urls.filter((item) => item !== url)])
      .filter(([, urls]) => urls.length > 0),
  );

/**
 * La foto cambió de URL: conserva sus asignaciones. Si la nueva está vacía (o la anterior lo
 * estaba) no toca nada: el campo vacío es transitorio mientras el admin pega otra URL, y lo que
 * quede colgado se poda al guardar.
 */
export const remapUrl = (map: unknown, oldUrl: string, newUrl: string): ImagesByOption | undefined => {
  const entries = normalizeMap(map);
  const from = oldUrl.trim();
  const to = newUrl.trim();
  if (from === to || !from || !to) return toMapOrUndefined(entries);
  return toMapOrUndefined(
    entries
      .map(([color, urls]): [string, string[]] => {
        return [color, [...new Set(urls.map((url) => (url === from ? to : url)))]];
      })
      .filter(([, urls]) => urls.length > 0),
  );
};

const findColorMap = (variants: Variant[] | null | undefined): Record<string, unknown> | null => {
  if (!Array.isArray(variants)) return null;
  const colorVariant = variants.find(
    (variant) => typeof variant?.name === 'string' && variant.name.trim().toLowerCase() === COLOR_VARIANT_NAME,
  );
  return isRecord(colorVariant?.imagesByOption) ? colorVariant.imagesByOption : null;
};

const baseImages = (product: GalleryProduct): string[] => {
  const images = cleanStrings(product.images);
  if (images.length > 0) return images;
  return typeof product.image === 'string' && product.image.trim() ? [product.image.trim()] : [];
};

/**
 * Galería para un color. Sin color, sin fotos asignadas a él o sin mapa → todas las `images`.
 * Con fotos asignadas → primero las de ese color y después las comunes, cada grupo en el orden
 * de `images`: así la foto principal (y la del carrito) siempre muestra el color elegido.
 */
export const getGalleryImages = (product: GalleryProduct, selectedColor?: string | null): string[] => {
  const all = baseImages(product);
  const map = findColorMap(product.variants);
  if (!map || !selectedColor) return all;

  const inGallery = new Set(all);
  const own = new Set(
    cleanStrings(ownEntry(map, selectedColor) ?? ownEntry(map, selectedColor.trim())).filter((url) => inGallery.has(url)),
  );
  if (own.size === 0) return all;

  const assignedToAny = new Set(
    Object.values(map).flatMap((urls) => cleanStrings(urls)).filter((url) => inGallery.has(url)),
  );
  return [...all.filter((url) => own.has(url)), ...all.filter((url) => !assignedToAny.has(url))];
};

/** Foto principal para el color elegido; `product.image` como respaldo. */
export const getImageForSelection = (product: GalleryProduct, selectedColor?: string | null): string =>
  getGalleryImages(product, selectedColor)[0] ?? product.image;

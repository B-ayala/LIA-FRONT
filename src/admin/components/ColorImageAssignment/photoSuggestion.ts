import { suggestColorFromName } from '../../../utils/colorNameMatch';
import { parseColorOption } from '../../../utils/constants';
import { suggestForColors } from '../../../utils/imageColors';
import type { PhotoAnalysis } from './useColorSuggestions';

/** De dónde sale la sugerencia: nombre del archivo, colores de la foto, o ambos coinciden. */
export type SuggestionSource = 'name' | 'palette' | 'both';

export interface PhotoSuggestion {
  color: string;
  source: SuggestionSource;
}

export interface PhotoConflict {
  nameColor: string;
  paletteColor: string;
}

export interface PhotoHint {
  suggestion: PhotoSuggestion | null;
  conflict: PhotoConflict | null;
  /** Color de la paleta general que el producto todavía no tiene: se ofrece agregarlo. */
  newColor: PhotoSuggestion | null;
}

const NO_HINT: PhotoHint = { suggestion: null, conflict: null, newColor: null };

/**
 * Une las dos pistas. Si el nombre y los colores de la foto no coinciden no se sugiere nada:
 * ninguna de las dos alcanza sola para afirmar el color cuando la otra la contradice.
 */
export const getPhotoHint = (url: string, colorOptions: string[], analysis: PhotoAnalysis | undefined): PhotoHint => {
  const nameColor = suggestColorFromName(url, colorOptions);
  const paletteColor = analysis?.status === 'done' ? suggestForColors(analysis.palette, colorOptions)?.color : undefined;

  if (nameColor && paletteColor) {
    return nameColor === paletteColor
      ? { ...NO_HINT, suggestion: { color: nameColor, source: 'both' } }
      : { ...NO_HINT, conflict: { nameColor, paletteColor } };
  }
  if (nameColor) return { ...NO_HINT, suggestion: { color: nameColor, source: 'name' } };
  if (paletteColor) return { ...NO_HINT, suggestion: { color: paletteColor, source: 'palette' } };
  return NO_HINT;
};

const colorKey = (option: string): string => parseColorOption(option).name.trim().toLowerCase();

/**
 * Pista completa de la foto. Primero contra los colores del producto; si ahí no hay nada (ni
 * sugerencia ni conflicto), contra la paleta general, y solo cuenta si es un color que el producto
 * no tiene (comparado por nombre: "Rojo" y "Rojo|#f00" son el mismo color).
 */
export const getFullPhotoHint = (
  url: string,
  productColors: string[],
  paletteOptions: string[],
  analysis: PhotoAnalysis | undefined,
): PhotoHint => {
  const hint = getPhotoHint(url, productColors, analysis);
  if (hint.suggestion || hint.conflict) return hint;
  const { suggestion } = getPhotoHint(url, paletteOptions, analysis);
  if (!suggestion) return hint;
  const taken = new Set(productColors.map(colorKey));
  return taken.has(colorKey(suggestion.color)) ? hint : { ...hint, newColor: suggestion };
};

/** Igual que MAX_URLS_PER_COLOR del backend (utils/colorImages.js): más fotos en un color = 400 al guardar. */
export const MAX_PHOTOS_PER_COLOR = 10;

const ownUrls = (value: unknown, color: string): string[] => {
  if (typeof value !== 'object' || value === null || !Object.hasOwn(value, color)) return [];
  const urls: unknown = (value as Record<string, unknown>)[color];
  return Array.isArray(urls) ? urls.filter((url): url is string => typeof url === 'string').map((url) => url.trim()) : [];
};

/**
 * Colores vigentes de la foto. Tolerante a datos mal formados (claves heredadas, valores que no
 * son arrays, URLs con espacios), con la misma comparación recortada que `toggleAssign`.
 */
export const colorsOfPhoto = (value: unknown, url: string, colorOptions: readonly string[]): string[] =>
  colorOptions.filter((color) => ownUrls(value, color).includes(url.trim()));

export const countPhotosByColor = (value: unknown, photos: readonly string[], colorOptions: readonly string[]): Map<string, number> =>
  new Map(colorOptions.map((color) => {
    const urls = new Set(ownUrls(value, color));
    return [color, photos.filter((url) => urls.has(url.trim())).length];
  }));

/** Sugerencias que entran sin pasar el máximo por color, en orden; las demás quedan pendientes. */
export const planApplyAll = <T extends { color: string }>(
  suggestions: ReadonlyArray<readonly [string, T]>,
  counts: ReadonlyMap<string, number>,
): Array<readonly [string, T]> => {
  const running = new Map(counts);
  return suggestions.filter(([, suggestion]) => {
    const current = running.get(suggestion.color) ?? 0;
    if (current >= MAX_PHOTOS_PER_COLOR) return false;
    running.set(suggestion.color, current + 1);
    return true;
  });
};

export const SOURCE_LABEL: Record<SuggestionSource, string> = {
  name: 'por el nombre del archivo',
  palette: 'por los colores de la foto',
  both: 'nombre y colores de la foto coinciden',
};

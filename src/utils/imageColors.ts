import { buildCloudinaryUrl } from './cloudinary';
import { COLOR_FALLBACK, parseColorOption } from './constants';
import { deltaE, hexToOklab, type OkLab } from './oklab';

export interface PaletteEntry {
  hex: string;
  /** Parte de la imagen analizada que ocupa este color (0-1). */
  proportion: number;
}

export interface ColorSuggestion {
  /** String exacto de la opción de Color (clave de imagesByOption). */
  color: string;
  /** Fracción de la paleta que respalda la sugerencia (0-1). */
  share: number;
}

export class AnalysisAbortedError extends Error {
  constructor() {
    super('Análisis cancelado');
    this.name = 'AbortError';
  }
}

const ANALYSIS_HOST = 'res.cloudinary.com';
const ANALYSIS_WIDTH = 200;
const LOAD_TIMEOUT_MS = 10000;
const PALETTE_COLORS = 7;
// 1 = todos los píxeles; la imagen ya viene reducida a 200px, así que es barato.
const PALETTE_QUALITY = 2;
const CENTER_REGION = { x: 0.2, y: 0.2, width: 0.6, height: 0.6 };

// ΔE máximo (OKLab) para que un color de la paleta cuente como "este color declarado".
// Las fotos sombrean las prendas: el negro real de una remera ronda L=0.25, no 0.
export const MAX_DELTA_E = 0.27;
// Mínimo de la paleta que debe votar al ganador, y ventaja mínima sobre el segundo.
export const MIN_SHARE = 0.4;
export const MIN_LEAD_RATIO = 1.5;

/** Solo se analizan imágenes de Cloudinary: es el único origen que responde con CORS. */
export const isAnalyzableUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === ANALYSIS_HOST && !parsed.port;
  } catch {
    return false;
  }
};

/**
 * Carga la imagen reducida con CORS para poder leer sus píxeles. La URL transformada difiere de la
 * miniatura que muestra la UI, así que no reutiliza una copia en caché sin cabeceras CORS.
 */
export const loadImageForAnalysis = (url: string, signal: AbortSignal): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new AnalysisAbortedError());
      return;
    }
    const image = new Image();
    const release = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      image.onload = null;
      image.onerror = null;
    };
    const fail = (error: Error) => {
      release();
      image.removeAttribute('src');
      reject(error);
    };
    const onAbort = () => fail(new AnalysisAbortedError());
    const timer = setTimeout(() => fail(new Error('timeout')), LOAD_TIMEOUT_MS);

    signal.addEventListener('abort', onAbort, { once: true });
    image.onload = () => {
      release();
      resolve(image);
    };
    image.onerror = () => fail(new Error('load'));
    // `crossOrigin` antes de `src`; si no, el canvas queda contaminado.
    image.crossOrigin = 'anonymous';
    image.src = buildCloudinaryUrl(url, { width: ANALYSIS_WIDTH, crop: 'limit' });
  });

const paletteCache = new Map<string, PaletteEntry[]>();

/** Paleta dominante del centro de la foto (sin blancos de fondo). Cacheada por URL. */
export const extractPalette = async (url: string, signal: AbortSignal): Promise<PaletteEntry[]> => {
  const cached = paletteCache.get(url);
  if (cached) return cached;

  const image = await loadImageForAnalysis(url, signal);
  // Import dinámico: colorthief solo se descarga cuando alguien pide sugerencias.
  const { getPalette } = await import('colorthief');
  if (signal.aborted) throw new AnalysisAbortedError();
  const colors = await getPalette(image, {
    colorCount: PALETTE_COLORS,
    quality: PALETTE_QUALITY,
    ignoreWhite: true,
    region: CENTER_REGION,
    signal,
  });
  if (signal.aborted) throw new AnalysisAbortedError();

  const palette = (colors ?? []).map((color) => ({ hex: color.hex(), proportion: color.proportion }));
  paletteCache.set(url, palette);
  return palette;
};

interface DeclaredColor {
  option: string;
  lab: OkLab;
}

const declaredColors = (colorOptions: string[]): DeclaredColor[] =>
  colorOptions.flatMap((option) => {
    if (typeof option !== 'string') return [];
    const { hex } = parseColorOption(option);
    // Sin hex real (nombre fuera de la paleta) no hay contra qué comparar.
    if (hex === COLOR_FALLBACK && !option.includes('|#')) return [];
    const lab = hexToOklab(hex);
    return lab ? [{ option, lab }] : [];
  });

const nearestDeclared = (lab: OkLab, declared: DeclaredColor[]) =>
  declared
    .map((candidate) => ({ option: candidate.option, distance: deltaE(lab, candidate.lab) }))
    .reduce((best, candidate) => (candidate.distance < best.distance ? candidate : best));

const safeProportion = (entry: PaletteEntry): number =>
  Number.isFinite(entry?.proportion) ? Math.max(0, entry.proportion) : 0;

const votesByColor = (palette: PaletteEntry[], declared: DeclaredColor[]): Map<string, number> => {
  const votes = new Map<string, number>();
  for (const entry of palette) {
    const weight = safeProportion(entry);
    const lab = typeof entry?.hex === 'string' ? hexToOklab(entry.hex) : null;
    if (!lab || weight === 0) continue;
    const nearest = nearestDeclared(lab, declared);
    if (nearest.distance < MAX_DELTA_E) votes.set(nearest.option, (votes.get(nearest.option) ?? 0) + weight);
  }
  return votes;
};

/**
 * Cada color de la paleta vota (ponderado por proporción) al color declarado más cercano en OKLab,
 * si está a menos de MAX_DELTA_E. Gana el más votado si pesa lo suficiente y le saca ventaja al
 * segundo; si no, no hay sugerencia (ambiguo).
 */
export const suggestForColors = (palette: PaletteEntry[], colorOptions: string[]): ColorSuggestion | null => {
  if (!Array.isArray(palette) || palette.length === 0 || !Array.isArray(colorOptions)) return null;
  const declared = declaredColors(colorOptions);
  if (declared.length === 0) return null;

  const totalWeight = palette.reduce((sum, entry) => sum + safeProportion(entry), 0);
  if (totalWeight <= 0) return null;

  const ranking = [...votesByColor(palette, declared)].sort((first, second) => second[1] - first[1]);
  if (ranking.length === 0) return null;

  const [color, weight] = ranking[0];
  const runnerUp = ranking[1]?.[1] ?? 0;
  const share = weight / totalWeight;
  if (share < MIN_SHARE || weight < runnerUp * MIN_LEAD_RATIO) return null;
  return { color, share };
};

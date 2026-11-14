export interface OkLab {
  l: number;
  a: number;
  b: number;
}

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

const srgbToLinear = (channel: number): number => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** "#abc" o "#aabbcc" (con o sin #) → [r, g, b] 0-255. null si no es un hex válido. */
export const hexToRgb = (hex: string): [number, number, number] | null => {
  const match = HEX_PATTERN.exec(hex.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map((char) => char + char).join('') : match[1];
  const value = Number.parseInt(digits, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/** Conversión sRGB → OKLab (Ottosson). */
export const rgbToOklab = (r: number, g: number, b: number): OkLab => {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
};

export const hexToOklab = (hex: string): OkLab | null => {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToOklab(...rgb) : null;
};

/** Distancia euclídea en OKLab (ΔE): 0 = idéntico; negro vs blanco = 1. */
export const deltaE = (first: OkLab, second: OkLab): number =>
  Math.hypot(first.l - second.l, first.a - second.a, first.b - second.b);

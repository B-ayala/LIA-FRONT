import { buildCloudinaryUrl } from './cloudinary';
import { clampNumber, cleanColor, cleanImageUrl, cleanText, isRecord } from './carouselBanner';

// Slide "péndulo": una ficha 3D con el logo cuelga de un cordón y, al
// balancearse, hace de cortina entre una pregunta (izquierda) y su respuesta
// (derecha). Todo lo editable vive en este objeto, que se guarda en
// `carousel_images.design` igual que los banners.

export type PendulumFont = 'sans' | 'serif';

export interface PendulumPair {
  question: string;
  answer: string;
}

export interface PendulumDesign {
  pairs: PendulumPair[];
  // null = el logo de la tienda que viene con el sitio.
  logoUrl: string | null;
  font: PendulumFont;
  questionBackground: string;
  questionColor: string;
  answerBackground: string;
  answerColor: string;
  tileColor: string;
  cordColor: string;
  // Segundos que tarda un balanceo completo (ida y vuelta).
  periodSeconds: number;
  // Ángulo máximo del balanceo, en grados.
  maxAngle: number;
  // Cuánto frena el aire: 0 = no frena nunca, 1 = se apaga en pocas idas y vueltas.
  damping: number;
  // Segundos que el carrusel se queda en este slide antes de pasar al siguiente.
  // Es propio de cada péndulo: el resto de los slides sigue con el tiempo general.
  slideSeconds: number;
}

export const PENDULUM_LIMITS = {
  minPairs: 1,
  maxPairs: 8,
  maxTextLength: 120,
  minPeriod: 1.5,
  maxPeriod: 6,
  minAngle: 10,
  maxAngle: 45,
  minDamping: 0,
  maxDamping: 1,
  minSlideSeconds: 5,
  maxSlideSeconds: 120,
} as const;

export const PENDULUM_DEFAULTS: Omit<PendulumDesign, 'pairs'> = {
  logoUrl: null,
  font: 'sans',
  questionBackground: '#f2efec',
  questionColor: '#333333',
  answerBackground: '#b8a5c8',
  answerColor: '#ffffff',
  tileColor: '#ffffff',
  cordColor: '#333333',
  periodSeconds: 3,
  maxAngle: 35,
  damping: 0.2,
  slideSeconds: 20,
};

const STARTER_PAIRS: readonly PendulumPair[] = [
  { question: '¿Hacen envíos?', answer: 'A todo el país' },
  { question: '¿Puedo cambiar el talle?', answer: 'Sí, sin costo' },
  { question: '¿Cómo pago?', answer: '3 cuotas sin interés' },
];

export function createStarterPendulum(): PendulumDesign {
  return { ...PENDULUM_DEFAULTS, pairs: STARTER_PAIRS.map((pair) => ({ ...pair })) };
}

// ── Saneado (lo que viene de la base no se confía) ───────────────────────────

const parsePair = (raw: unknown): PendulumPair | null => {
  if (!isRecord(raw)) return null;
  const question = cleanText(raw.question, PENDULUM_LIMITS.maxTextLength).trim();
  const answer = cleanText(raw.answer, PENDULUM_LIMITS.maxTextLength).trim();
  return question || answer ? { question, answer } : null;
};

export function parsePendulumDesign(raw: unknown): PendulumDesign | null {
  if (!isRecord(raw)) return null;
  const rawPairs = Array.isArray(raw.pairs) ? raw.pairs.slice(0, PENDULUM_LIMITS.maxPairs) : [];
  const pairs = rawPairs.flatMap((pair) => parsePair(pair) ?? []);
  // Sin textos no hay cortina que mostrar: se descarta en vez de romper el carrusel.
  if (pairs.length < PENDULUM_LIMITS.minPairs) return null;

  const d = PENDULUM_DEFAULTS;
  const L = PENDULUM_LIMITS;
  const periodSeconds = clampNumber(raw.periodSeconds, L.minPeriod, L.maxPeriod, d.periodSeconds);
  return {
    pairs,
    logoUrl: cleanImageUrl(raw.logoUrl) || null,
    font: raw.font === 'serif' ? 'serif' : 'sans',
    questionBackground: cleanColor(raw.questionBackground, d.questionBackground),
    questionColor: cleanColor(raw.questionColor, d.questionColor),
    answerBackground: cleanColor(raw.answerBackground, d.answerBackground),
    answerColor: cleanColor(raw.answerColor, d.answerColor),
    tileColor: cleanColor(raw.tileColor, d.tileColor),
    cordColor: cleanColor(raw.cordColor, d.cordColor),
    periodSeconds,
    maxAngle: clampNumber(raw.maxAngle, PENDULUM_LIMITS.minAngle, PENDULUM_LIMITS.maxAngle, d.maxAngle),
    damping: clampNumber(raw.damping, PENDULUM_LIMITS.minDamping, PENDULUM_LIMITS.maxDamping, d.damping),
    // Los péndulos guardados antes de existir este campo conservan el tiempo
    // automático de entonces (lo justo para recorrer todos los pares).
    slideSeconds: clampNumber(raw.slideSeconds, L.minSlideSeconds, L.maxSlideSeconds, secondsToShowAllPairs(pairs.length, periodSeconds)),
  };
}

// Lo que bloquea el guardado en el editor: el saneado descartaría en silencio
// un par vacío, y el admin no entendería por qué desapareció.
export function findPendulumProblem(design: PendulumDesign): string | null {
  if (design.pairs.length < PENDULUM_LIMITS.minPairs) return 'Agregá al menos una pregunta con su respuesta.';
  const incomplete = design.pairs.findIndex((pair) => !pair.question.trim() || !pair.answer.trim());
  if (incomplete !== -1) return `Completá la pregunta y la respuesta del par ${incomplete + 1}.`;
  return null;
}

// ── Imágenes y tiempos ───────────────────────────────────────────────────────

const LOGO_TEXTURE_WIDTH = 512;

// Cuadrada y chica: es una textura de una ficha de ~200 px, no una foto.
export function buildPendulumLogoUrl(url: string): string {
  return buildCloudinaryUrl(url, { width: LOGO_TEXTURE_WIDTH, crop: 'limit', format: 'auto', quality: 'auto' });
}

export function pendulumImageUrls(design: PendulumDesign): string[] {
  return design.logoUrl ? [buildPendulumLogoUrl(design.logoUrl)] : [];
}

// Cada balanceo completo muestra un par: para verlos todos una vez hace falta
// un balanceo por par, más un margen para leer el último.
const LAST_PAIR_READING_SECONDS = 1.5;

export function secondsToShowAllPairs(pairCount: number, periodSeconds: number): number {
  const seconds = Math.ceil(pairCount * periodSeconds + LAST_PAIR_READING_SECONDS);
  return Math.min(PENDULUM_LIMITS.maxSlideSeconds, Math.max(PENDULUM_LIMITS.minSlideSeconds, seconds));
}

export function pendulumSlideDurationMs(design: PendulumDesign): number {
  return design.slideSeconds * 1000;
}

import { extractCloudinaryPublicId } from './cloudinary';
import { parseColorOption } from './constants';

/**
 * Detección de color por el nombre de la foto (archivo y carpeta del public_id de Cloudinary).
 * Es solo una pista para sugerir: el admin confirma, y lo guardado siempre manda.
 */

// Map y no objeto literal: un color llamado "constructor" o "__proto__" no debe leer el prototipo.
const ENGLISH_SYNONYMS = new Map<string, string[]>([
  ['negro', ['black']],
  ['blanco', ['white']],
  ['rojo', ['red']],
  ['azul', ['blue']],
  ['verde', ['green']],
  ['amarillo', ['yellow']],
  ['rosa', ['pink']],
  ['gris', ['gray', 'grey']],
  ['morado', ['purple']],
  ['marron', ['brown']],
  ['azul marino', ['navy']],
  ['vino', ['wine', 'burgundy']],
]);

const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const tokenize = (text: string): string[] => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

// Un public_id con espacios o tildes llega codificado ("remera%20roja", "marr%C3%B3n").
const safeDecode = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

// "negro" también matchea "negra", "negros", "negras"; "gris" matchea "grises".
const wordForms = (word: string): Set<string> => {
  const forms = new Set([word, `${word}s`, `${word}es`]);
  if (/[oa]$/.test(word)) {
    const stem = word.slice(0, -1);
    ['o', 'a', 'os', 'as'].forEach((ending) => forms.add(stem + ending));
  }
  return forms;
};

const containsPhrase = (tokens: string[], phrase: string[]): boolean => {
  const forms = phrase.map(wordForms);
  for (let start = 0; start + phrase.length <= tokens.length; start += 1) {
    if (forms.every((allowed, offset) => allowed.has(tokens[start + offset]))) return true;
  }
  return false;
};

interface ColorName {
  option: string;
  /** Nombre en castellano, tokenizado: decide qué color es más específico que otro. */
  nameTokens: string[];
  phrases: string[][];
}

const toColorName = (option: string): ColorName | null => {
  const name = normalize(parseColorOption(option).name).trim();
  const nameTokens = tokenize(name);
  if (nameTokens.length === 0) return null;
  const synonyms = (ENGLISH_SYNONYMS.get(nameTokens.join(' ')) ?? []).map(tokenize);
  return { option, nameTokens, phrases: [nameTokens, ...synonyms] };
};

// Estricto: dos opciones con el mismo nombre ("Negro" y "Negro|#111") son ambiguas, no se elige una.
const isContainedIn = (inner: string[], outer: string[]): boolean =>
  inner.length < outer.length && containsPhrase(outer, inner);

/**
 * Color nombrado en los tokens. Si aparecen varios, solo gana uno cuyo nombre contenga a todos
 * los demás ("gris-oscuro" → Gris Oscuro, no Gris; "navy-blue" → Azul Marino). Dos colores
 * distintos ("negro-con-azul-marino") son ambiguos → undefined.
 */
const pickUnique = (tokens: string[], colors: ColorName[]): string | undefined => {
  const matched = colors.filter((color) => color.phrases.some((phrase) => containsPhrase(tokens, phrase)));
  const winner = matched.find((candidate) =>
    matched.every((other) => other === candidate || isContainedIn(other.nameTokens, candidate.nameTokens)));
  return winner?.option;
};

/**
 * Color sugerido por el nombre de la foto. Primero el nombre del archivo; si no dice nada,
 * la carpeta (p. ej. `productos/remera/negro/foto1`). Sin coincidencia clara → undefined.
 */
export const suggestColorFromName = (url: string, colorOptions: readonly unknown[]): string | undefined => {
  if (typeof url !== 'string' || !Array.isArray(colorOptions)) return undefined;
  const uniqueOptions = [...new Set(colorOptions.filter((option): option is string => typeof option === 'string'))];
  const colors = uniqueOptions.map(toColorName).filter((color): color is ColorName => color !== null);
  if (colors.length === 0) return undefined;
  const segments = safeDecode(extractCloudinaryPublicId(url)).split('/');
  const fileName = segments.pop() ?? '';
  return pickUnique(tokenize(fileName), colors) ?? pickUnique(segments.flatMap(tokenize), colors);
};

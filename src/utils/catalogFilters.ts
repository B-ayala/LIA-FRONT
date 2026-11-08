/**
 * Filtros y orden del catálogo público (/products).
 * Lógica pura: lee/escribe la URL y arma el query string del endpoint
 * GET /products/catalog. Sin React ni red, para poder testearla sola.
 */

export const CATALOG_SORTS = ['newest', 'price_asc', 'price_desc', 'name_asc', 'name_desc'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export const DEFAULT_CATALOG_SORT: CatalogSort = 'newest';

export const CATALOG_SORT_LABELS: Record<CatalogSort, string> = {
  newest: 'Más nuevos',
  price_asc: 'Menor precio',
  price_desc: 'Mayor precio',
  name_asc: 'Nombre A-Z',
  name_desc: 'Nombre Z-A',
};

export const CATALOG_PAGE_SIZE = 24;
export const MAX_CATALOG_CATEGORIES = 40;
/** Una respuesta del catálogo se considera fresca (se sirve sin pedirla de nuevo) durante este tiempo. */
export const CATALOG_CACHE_TTL_MS = 60_000;
export const CATALOG_CACHE_MAX_ENTRIES = 50;
export const MAX_CATALOG_FACET_VALUES = 12;
const MAX_FILTER_VALUE_LENGTH = 60;

export const SORT_PARAM = 'sort';
export const SIZE_PARAM = 'size';
export const COLOR_PARAM = 'color';

export interface CatalogFilters {
  sort: CatalogSort;
  sizes: string[];
  colors: string[];
}

export interface CatalogFacets {
  sizes: string[];
  colors: string[];
}

/** Cambio de filtros: valor directo o función sobre los filtros más recientes (evita pisar toques rápidos). */
export type FiltersUpdate = CatalogFilters | ((current: CatalogFilters) => CatalogFilters);

export const EMPTY_FILTERS: CatalogFilters = { sort: DEFAULT_CATALOG_SORT, sizes: [], colors: [] };

const isCatalogSort = (value: string | null): value is CatalogSort =>
  value !== null && (CATALOG_SORTS as readonly string[]).includes(value);

/** Valores vacíos, repetidos, demasiado largos o por encima del tope del endpoint se descartan. */
const readValues = (params: URLSearchParams, key: string): string[] => {
  const unique = new Set<string>();
  for (const raw of params.getAll(key)) {
    const value = raw.trim();
    if (value && value.length <= MAX_FILTER_VALUE_LENGTH) unique.add(value);
  }
  return [...unique].slice(0, MAX_CATALOG_FACET_VALUES);
};

export const parseCatalogFilters = (params: URLSearchParams): CatalogFilters => {
  const rawSort = params.get(SORT_PARAM);
  return {
    sort: isCatalogSort(rawSort) ? rawSort : DEFAULT_CATALOG_SORT,
    sizes: readValues(params, SIZE_PARAM),
    colors: readValues(params, COLOR_PARAM),
  };
};

/** Devuelve una copia de `params` con los filtros escritos (el orden por defecto no se escribe). */
export const writeCatalogFilters = (params: URLSearchParams, filters: CatalogFilters): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.delete(SORT_PARAM);
  next.delete(SIZE_PARAM);
  next.delete(COLOR_PARAM);
  if (filters.sort !== DEFAULT_CATALOG_SORT) next.set(SORT_PARAM, filters.sort);
  filters.sizes.forEach((size) => next.append(SIZE_PARAM, size));
  filters.colors.forEach((color) => next.append(COLOR_PARAM, color));
  return next;
};

/** Clave estable de los filtros efectivos (ignora params ajenos o inválidos de la URL). */
export const filtersKey = (filters: CatalogFilters): string =>
  writeCatalogFilters(new URLSearchParams(), filters).toString();

export const countActiveFilters = (filters: CatalogFilters): number =>
  filters.sizes.length + filters.colors.length;

export const toggleValue = (values: string[], value: string): string[] =>
  values.includes(value) ? values.filter((current) => current !== value) : [...values, value];

/** Quita los talles/colores que la categoría actual no ofrece. */
export const pruneToFacets = (filters: CatalogFilters, facets: CatalogFacets): CatalogFilters => ({
  ...filters,
  sizes: filters.sizes.filter((size) => facets.sizes.includes(size)),
  colors: filters.colors.filter((color) => facets.colors.includes(color)),
});

export const sameFilters = (a: CatalogFilters, b: CatalogFilters): boolean =>
  filtersKey(a) === filtersKey(b);

export interface CatalogQueryInput {
  categoryNames?: string[];
  filters: CatalogFilters;
  offset: number;
  limit?: number;
}

/** `category`, `size` y `color` se repiten por valor (OR dentro de un param, AND entre params). */
export const buildCatalogSearchParams = ({
  categoryNames = [],
  filters,
  offset,
  limit = CATALOG_PAGE_SIZE,
}: CatalogQueryInput): URLSearchParams => {
  const params = new URLSearchParams();
  categoryNames
    .filter(Boolean)
    .slice(0, MAX_CATALOG_CATEGORIES)
    .forEach((name) => params.append('category', name));
  filters.sizes.forEach((size) => params.append(SIZE_PARAM, size));
  filters.colors.forEach((color) => params.append(COLOR_PARAM, color));
  params.set(SORT_PARAM, filters.sort);
  params.set('offset', String(Math.max(0, Math.floor(offset))));
  params.set('limit', String(limit));
  return params;
};

const CACHE_KEY_SEPARATOR = '\u001f';

const collapseSpaces = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** Igual que el backend: espacios colapsados, sin vacíos ni repetidos (sin distinguir mayúsculas), ordenado. */
const canonicalValues = (values: readonly string[]): string[] =>
  [...new Set(values.map((value) => collapseSpaces(value).toLowerCase()).filter(Boolean))].sort();

/** Clave de las opciones de talle/color: dependen solo de la(s) categoría(s). */
export const canonicalCategoriesKey = (categoryNames: readonly string[] = []): string =>
  canonicalValues(categoryNames.slice(0, MAX_CATALOG_CATEGORIES)).join(CACHE_KEY_SEPARATOR);

/** Clave canónica de una página del catálogo: dos consultas equivalentes para el backend comparten clave. */
export const canonicalCatalogKey = ({
  categoryNames = [],
  filters,
  offset,
  limit = CATALOG_PAGE_SIZE,
}: CatalogQueryInput): string =>
  JSON.stringify([
    canonicalCategoriesKey(categoryNames),
    filters.sort,
    canonicalValues(filters.sizes),
    canonicalValues(filters.colors),
    Math.max(0, Math.floor(offset)),
    limit,
  ]);

interface SignedProduct {
  id: string | number;
  name: string;
  price: number;
  stock?: number;
}

/** Comparación barata entre dos páginas: ids (en orden), nombre, precio, stock y si hay más. */
export const catalogPageSignature = (items: readonly SignedProduct[], hasMore: boolean): string =>
  JSON.stringify([hasMore, items.map((item) => [item.id, item.name, item.price, item.stock ?? null])]);

/** Texto para la región en vivo. Con más páginas por cargar, el número es un piso, no el total. */
export const describeResults = (count: number, hasMore: boolean): string => {
  if (count === 0) return 'No se encontraron productos.';
  if (hasMore) return `Mostrando ${count} productos. Hay más para ver.`;
  return count === 1 ? '1 producto encontrado.' : `${count} productos encontrados.`;
};

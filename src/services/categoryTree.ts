import { supabase } from '../config/supabaseClient';
import { CATALOG_CACHE_MAX_ENTRIES, CATALOG_CACHE_TTL_MS } from '../utils/catalogFilters';
import { normalizeCategory } from '../utils/formatters';
import { createSwrCache, type SwrLookup } from '../utils/swrCache';
import type { Category } from './productService';

// Una sola entrada: el árbol completo. Misma caché y mismo TTL que el catálogo (una sola fuente de
// verdad): el catálogo calcula la clave de sus páginas a partir de este árbol.
const TREE_KEY = 'tree';
const treeCache = createSwrCache<Category[]>({ ttlMs: CATALOG_CACHE_TTL_MS, maxEntries: CATALOG_CACHE_MAX_ENTRIES });

/** Lanza ante un error de Supabase: un árbol vacío por error no debe cachearse como si fuera el real. */
const fetchCategoriesTreeFromDb = async (): Promise<Category[]> => {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, parent_id, level')
    .order('level', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);

  // El nombre es la clave de match con productos.category (filtro de catálogo y
  // navbar): se normaliza en origen para que ambos lados comparen texto limpio.
  return ((data ?? []) as Category[]).map((c) => ({ ...c, name: normalizeCategory(c.name) }));
};

/** Copia en caché del árbol (fresca o vencida), o null si nunca se pidió. */
export const peekCategoriesTree = (): SwrLookup<Category[]> | null => treeCache.peek(TREE_KEY);

/** Árbol fresco desde la caché o, si venció, desde la base (con un solo pedido compartido). Rechaza si falla. */
export const loadCategoriesTree = (): Promise<Category[]> => {
  const hit = treeCache.peek(TREE_KEY);
  if (hit?.fresh) return Promise.resolve(hit.value);
  return treeCache.fetchShared(TREE_KEY, fetchCategoriesTreeFromDb);
};

/** Deja el árbol vencido (se sigue pudiendo leer) para que la próxima lectura lo pida de nuevo. */
export const invalidateCategoriesTree = (): void => treeCache.invalidate();

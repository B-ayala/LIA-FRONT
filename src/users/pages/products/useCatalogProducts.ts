import { useCallback, useEffect, useRef, useState } from 'react';
import type { SetURLSearchParams } from 'react-router-dom';
import { mapDbRowToProduct, type Category } from '../../../services/productService';
import { loadCategoriesTree, peekCategoriesTree } from '../../../services/categoryTree';
import {
  CatalogContractError,
  invalidateCatalogCache,
  loadCatalogPage,
  peekCatalogFacets,
  peekCatalogPage,
  subscribeRemoteCatalogChanges,
  type CatalogLoadMode,
  type CatalogPageResult,
} from '../../../services/catalogService';
import {
  MAX_CATALOG_CATEGORIES,
  catalogPageSignature,
  pruneToFacets,
  sameFilters,
  writeCatalogFilters,
  type CatalogFacets,
  type CatalogFilters,
} from '../../../utils/catalogFilters';
import type { Product } from '../../../types/product';
import { withTimeout } from '../../../utils/withTimeout';
import { useRefetchOnVisible } from '../../../hooks/useRefetchOnVisible';

export const ALL_CATEGORIES = 'Todos';
const NO_FACETS: CatalogFacets = { sizes: [], colors: [] };
// 3 intentos × ~8 s de timeout cubren el despertar del backend sin dejar el skeleton para siempre.
const MAX_INITIAL_ATTEMPTS = 3;

// Nombres con su casing original: el servidor decide cómo comparar.
function getAllDescendantNames(categories: Category[], rootName: string): string[] {
  const root = categories.find(c => c.name.toLowerCase() === rootName.toLowerCase());
  if (!root) return [rootName];

  const result = new Set<string>();
  const queue = [root.id];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const cat = categories.find(c => c.id === id);
    if (cat) result.add(cat.name);
    for (const child of categories) {
      if (child.parent_id === id) queue.push(child.id);
    }
  }
  return [...result].slice(0, MAX_CATALOG_CATEGORIES);
}

interface LoadedFacets extends CatalogFacets {
  /** Categoría para la que valen: al cambiarla se ocultan hasta que llegue la respuesta nueva. */
  category: string;
}

interface MappedPage {
  items: Product[];
  receivedCount: number;
  hasMore: boolean;
  facets: CatalogFacets;
}

/** 'cacheOk' sirve una copia fresca sin red; 'network' pide siempre (con dedup); 'force' ignora también lo que esté en vuelo. */
type FetchMode = CatalogLoadMode;

/** Rechaza si el árbol no se pudo leer: sin él no se sabe qué categorías pedir y una clave de una sola categoría estaría mal. */
const loadCategoryNames = async (filterBy: string): Promise<string[] | undefined> => {
  if (filterBy === ALL_CATEGORIES) return undefined;
  const tree = await withTimeout(loadCategoriesTree());
  if (!tree) throw new Error('timeout');
  return getAllDescendantNames(tree, filterBy);
};

const toMappedPage = (page: CatalogPageResult): MappedPage => ({
  items: page.rows.map(mapDbRowToProduct),
  receivedCount: page.rows.length,
  hasMore: page.hasMore,
  facets: page.facets,
});

const pageSignature = (page: CatalogPageResult): string =>
  catalogPageSignature(page.rows.map(mapDbRowToProduct), page.hasMore) + JSON.stringify(page.facets);

interface UseCatalogProductsParams {
  filterBy: string;
  filters: CatalogFilters;
  setSearchParams: SetURLSearchParams;
}

export function useCatalogProducts({ filterBy, filters, setSearchParams }: UseCatalogProductsParams) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<'initial' | 'more' | null>(null);
  const [loadedFacets, setLoadedFacets] = useState<LoadedFacets | null>(null);
  // Descarta respuestas de una consulta anterior si el usuario cambió de filtro en vuelo. Las
  // requests no se abortan: otra pantalla puede compartir la promesa y su resultado igual queda
  // guardado bajo SU clave, así que no contamina la UI actual.
  const requestIdRef = useRef(0);
  // Offset del servidor: filas recibidas, no las que quedan tras deduplicar.
  const nextOffsetRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const loadedMoreRef = useRef(false);

  // Con el árbol aún desconocido devuelve null (no se puede saber si hay copia en caché). Usa la copia
  // del árbol aunque esté vencida: alcanza para mostrar algo al instante y se revalida enseguida.
  const knownCategoryNames = useCallback((): { names: string[] | undefined } | null => {
    if (filterBy === ALL_CATEGORIES) return { names: undefined };
    const tree = peekCategoriesTree();
    return tree ? { names: getAllDescendantNames(tree.value, filterBy) } : null;
  }, [filterBy]);

  const peekFirstPage = useCallback(() => {
    const known = knownCategoryNames();
    return known ? peekCatalogPage({ offset: 0, categoryNames: known.names, filters }) : null;
  }, [filters, knownCategoryNames]);

  const requestPage = useCallback(async (offset: number, mode: FetchMode): Promise<CatalogPageResult> => {
    const query = { offset, categoryNames: await loadCategoryNames(filterBy), filters };
    const hit = mode === 'cacheOk' ? peekCatalogPage(query) : null;
    if (hit?.fresh) return hit.value;
    const page = await withTimeout(loadCatalogPage(query, mode));
    if (!page) throw new Error('timeout');
    return page;
  }, [filterBy, filters]);

  // Por qué: el backend en Render se duerme por inactividad y tarda hasta ~1 min en despertar; la primera
  // request vence por timeout. Reintentar solos (con el skeleton visible) evita mostrar un error que el
  // usuario resolvería tocando "Reintentar".
  const requestWithColdStartRetries = useCallback(async (
    mode: FetchMode,
    isStale: () => boolean,
  ): Promise<CatalogPageResult> => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await requestPage(0, attempt === 1 ? mode : 'force');
      } catch (err) {
        if (attempt >= MAX_INITIAL_ATTEMPTS || isStale() || err instanceof CatalogContractError) throw err;
      }
    }
  }, [requestPage]);

  // Devuelve false si los filtros de la URL no aplican a esta categoría (link viejo o compartido):
  // se quitan y la navegación dispara la consulta correcta.
  const showFirstPage = useCallback((raw: CatalogPageResult): boolean => {
    const page = toMappedPage(raw);
    setLoadedFacets({ ...page.facets, category: filterBy });
    const pruned = pruneToFacets(filters, page.facets);
    if (!sameFilters(pruned, filters)) {
      setSearchParams((prev) => writeCatalogFilters(prev, pruned), { replace: true });
      return false;
    }
    setProducts(page.items);
    nextOffsetRef.current = page.receivedCount;
    setHasMore(page.hasMore);
    return true;
  }, [filterBy, filters, setSearchParams]);

  // Un fallo acá es silencioso a propósito: lo mostrado sigue siendo válido y se conserva.
  const revalidate = useCallback(async (requestId: number, shown: CatalogPageResult | null) => {
    const page = await requestPage(0, 'network').catch(() => null);
    if (!page || requestId !== requestIdRef.current || loadedMoreRef.current) return;
    if (shown && pageSignature(shown) === pageSignature(page)) return;
    showFirstPage(page);
  }, [requestPage, showFirstPage]);

  const loadWithSkeleton = useCallback(async (requestId: number, mode: FetchMode) => {
    setLoading(true);
    setError(null);
    setProducts([]);
    const known = knownCategoryNames();
    const knownFacets = known && peekCatalogFacets(known.names);
    if (knownFacets) setLoadedFacets({ ...knownFacets.value, category: filterBy });
    let keepLoading = false;
    try {
      const page = await requestWithColdStartRetries(mode, () => requestId !== requestIdRef.current);
      if (requestId !== requestIdRef.current) return;
      keepLoading = !showFirstPage(page);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setHasMore(false);
      setError('initial');
    } finally {
      if (requestId === requestIdRef.current && !keepLoading) setLoading(false);
    }
  }, [filterBy, knownCategoryNames, requestWithColdStartRetries, showFirstPage]);

  const loadFirstPage = useCallback(async (force = false) => {
    const requestId = ++requestIdRef.current;
    setLoadingMore(false);
    loadingMoreRef.current = false;
    nextOffsetRef.current = 0;
    loadedMoreRef.current = false;
    const cached = force ? null : peekFirstPage();
    if (!cached) return loadWithSkeleton(requestId, force ? 'force' : 'cacheOk');

    setError(null);
    if (!showFirstPage(cached.value)) return setLoading(true);
    setLoading(false);
    if (!cached.fresh) await revalidate(requestId, cached.value);
  }, [loadWithSkeleton, peekFirstPage, revalidate, showFirstPage]);

  // "Reintentar" se salta la caché: tras un error no hay copia confiable de nada.
  const retry = useCallback(() => {
    invalidateCatalogCache();
    void loadFirstPage(true);
  }, [loadFirstPage]);

  const loadMore = async () => {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const page = toMappedPage(await requestPage(nextOffsetRef.current, 'cacheOk'));
      if (requestId !== requestIdRef.current) return;
      loadedMoreRef.current = true;
      nextOffsetRef.current += page.receivedCount;
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.items.filter((p) => !seen.has(p.id))];
      });
      setHasMore(page.hasMore);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError('more');
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    void loadFirstPage();
    return () => { requestIdRef.current += 1; };
  }, [loadFirstPage]);

  // Se revalida sin skeleton cuando la copia (página o árbol) venció o fue invalidada. Si la persona ya
  // fue cargando más, se deja la lista como está: reemplazarla le haría perder el lugar.
  const refreshFirstPage = useCallback(async () => {
    if (loadedMoreRef.current || loading || error) return;
    const cached = peekFirstPage();
    const treeFresh = filterBy === ALL_CATEGORIES || peekCategoriesTree()?.fresh === true;
    if (cached?.fresh && treeFresh) return;
    await revalidate(requestIdRef.current, cached ? cached.value : null);
  }, [error, filterBy, loading, peekFirstPage, revalidate]);

  // Al volver a la pestaña se revalida si ya pasó el TTL: la frescura de la caché es el único límite
  // (sin intervalo mínimo extra), así una invalidación recibida con la pestaña oculta se aplica al volver.
  useRefetchOnVisible(() => void refreshFirstPage(), 0);

  // Otra pestaña cambió productos o categorías: ya se invalidó la caché; si esta se ve, se actualiza ahora.
  const refreshRef = useRef(refreshFirstPage);
  useEffect(() => { refreshRef.current = refreshFirstPage; }, [refreshFirstPage]);
  useEffect(() => subscribeRemoteCatalogChanges(() => {
    if (document.visibilityState === 'visible') void refreshRef.current();
  }), []);

  const facets = loadedFacets?.category === filterBy ? loadedFacets : NO_FACETS;

  return { products, loading, loadingMore, hasMore, error, facets, retry, loadMore };
}

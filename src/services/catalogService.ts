import { apiFetch, API_BASE_URL } from '../utils/apiFetch';
import {
  CATALOG_CACHE_MAX_ENTRIES,
  CATALOG_CACHE_TTL_MS,
  buildCatalogSearchParams,
  canonicalCatalogKey,
  canonicalCategoriesKey,
  type CatalogFacets,
  type CatalogFilters,
  type CatalogQueryInput,
} from '../utils/catalogFilters';
import { createSwrCache, type SwrLookup } from '../utils/swrCache';
import { openTabChannel, type TabChannel } from '../utils/tabChannel';
import { invalidateCategoriesTree } from './categoryTree';
import { timeoutSignal } from '../utils/withTimeout';

/** Error de contrato (400 VALIDATION_ERROR o respuesta con forma inesperada): reintentar igual no lo arregla. */
export class CatalogContractError extends Error {}

export interface CatalogPageResult {
  rows: Record<string, unknown>[];
  hasMore: boolean;
  facets: CatalogFacets;
}

export interface FetchCatalogPageOptions {
  offset: number;
  filters: CatalogFilters;
  /** La categoría elegida + descendientes. Vacío/undefined = todo el catálogo. */
  categoryNames?: string[];
  limit?: number;
  signal?: AbortSignal;
  /** Modo de caché HTTP del navegador: 'no-cache' obliga a revalidar con el servidor (ETag). */
  cache?: RequestCache;
}

const HTTP_BAD_REQUEST = 400;
// La request compartida no depende del componente que la pidió (otro puede estar esperándola),
// así que lleva su propio tope: sin él, una request colgada bloquearía a las siguientes de esa clave.
const CATALOG_REQUEST_TIMEOUT_MS = 8000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const parseCatalogResponse = (body: unknown): CatalogPageResult => {
  if (!isRecord(body) || body.success !== true || !Array.isArray(body.items) || typeof body.hasMore !== 'boolean') {
    throw new CatalogContractError('Respuesta del catálogo inválida');
  }
  const facets = isRecord(body.facets) ? body.facets : {};
  return {
    rows: body.items.filter(isRecord),
    hasMore: body.hasMore,
    facets: { sizes: readStrings(facets.sizes), colors: readStrings(facets.colors) },
  };
};

/** Catálogo público paginado, ordenado y filtrado en el servidor (endpoint sin auth). */
export const fetchCatalogPage = async (options: FetchCatalogPageOptions): Promise<CatalogPageResult> => {
  const query = buildCatalogSearchParams(options);
  const response = await apiFetch(`${API_BASE_URL}/products/catalog?${query.toString()}`, {
    skipAuth: true,
    signal: options.signal,
    cache: options.cache,
  });
  const body: unknown = await response.json().catch(() => null);

  if (response.status === HTTP_BAD_REQUEST) throw new CatalogContractError('El catálogo rechazó la consulta');
  if (!response.ok) throw new Error(`Catálogo no disponible (${response.status})`);
  return parseCatalogResponse(body);
};

const pageCache = createSwrCache<CatalogPageResult>({ ttlMs: CATALOG_CACHE_TTL_MS, maxEntries: CATALOG_CACHE_MAX_ENTRIES });
// Las opciones de talle/color dependen solo de la categoría: se guardan aparte de las páginas.
const facetsCache = createSwrCache<CatalogFacets>({ ttlMs: CATALOG_CACHE_TTL_MS, maxEntries: CATALOG_CACHE_MAX_ENTRIES });

/** Copia en caché de una página (fresca o vencida), o null si nunca se pidió. */
export const peekCatalogPage = (query: CatalogQueryInput): SwrLookup<CatalogPageResult> | null =>
  pageCache.peek(canonicalCatalogKey(query));

export const peekCatalogFacets = (categoryNames?: string[]): SwrLookup<CatalogFacets> | null =>
  facetsCache.peek(canonicalCategoriesKey(categoryNames));

/** Marca todo lo cacheado (páginas, facets y árbol de categorías) como vencido: se sigue pudiendo mostrar, pero la próxima lectura revalida. */
export const invalidateCatalogCache = (): void => {
  pageCache.invalidate();
  facetsCache.invalidate();
  invalidateCategoriesTree();
};

// ── Sincronización entre pestañas ────────────────────────────────────────────

const CATALOG_SYNC_CHANNEL = 'catalog-sync';
const CATALOG_INVALIDATED = 'catalog-invalidated';
const MAX_ORIGIN_LENGTH = 64;
const ORIGIN_RADIX = 36;

interface CatalogSyncMessage {
  type: typeof CATALOG_INVALIDATED;
  origin: string;
}

// Identifica a esta pestaña para no reaccionar a su propio aviso.
const TAB_ORIGIN = `${Date.now().toString(ORIGIN_RADIX)}-${Math.random().toString(ORIGIN_RADIX).slice(2)}`;

const isSyncMessage = (data: unknown): data is CatalogSyncMessage =>
  isRecord(data)
  && data.type === CATALOG_INVALIDATED
  && typeof data.origin === 'string'
  && data.origin.length > 0
  && data.origin.length <= MAX_ORIGIN_LENGTH;

const remoteListeners = new Set<() => void>();
let syncChannel: TabChannel<CatalogSyncMessage> | null = null;

const handleRemoteMessage = (message: CatalogSyncMessage): void => {
  if (message.origin === TAB_ORIGIN) return;
  invalidateCatalogCache();
  remoteListeners.forEach((listener) => listener());
};

// Se abre al primer uso (no al importar el módulo) y queda uno solo por pestaña.
const ensureSyncChannel = (): TabChannel<CatalogSyncMessage> => {
  syncChannel ??= openTabChannel(CATALOG_SYNC_CHANNEL, isSyncMessage, handleRemoteMessage);
  return syncChannel;
};

/** Cierra el canal (tests y recarga en caliente); el próximo uso lo vuelve a abrir. */
export const closeCatalogSync = (): void => {
  syncChannel?.close();
  syncChannel = null;
};

if (import.meta.hot) import.meta.hot.dispose(closeCatalogSync);

/**
 * Para llamar DESPUÉS de que el backend confirmó una mutación de productos o categorías: invalida
 * esta pestaña y avisa a las demás. Este aviso no se reenvía, así que no hay eco.
 */
export const announceCatalogChanged = (): void => {
  invalidateCatalogCache();
  ensureSyncChannel().post({ type: CATALOG_INVALIDATED, origin: TAB_ORIGIN });
};

/** Avisa cuando OTRA pestaña cambió el catálogo (ya invalidado acá). Devuelve la baja. */
export const subscribeRemoteCatalogChanges = (listener: () => void): (() => void) => {
  ensureSyncChannel();
  remoteListeners.add(listener);
  return () => { remoteListeners.delete(listener); };
};

export type CatalogLoadMode = 'cacheOk' | 'network' | 'force';

/**
 * Pide una página con dedup por clave y la guarda si la respuesta es válida (fetchCatalogPage ya
 * rechaza 4xx/5xx/forma inesperada, y los rechazos no se cachean). 'network' (revalidación) y 'force'
 * (reintento o tras invalidar) piden `no-cache` para no recibir una copia HTTP vieja; 'force' además
 * se salta lo que haya en vuelo.
 */
export const loadCatalogPage = (query: CatalogQueryInput, mode: CatalogLoadMode = 'cacheOk'): Promise<CatalogPageResult> => {
  ensureSyncChannel();
  return pageCache.fetchShared(canonicalCatalogKey(query), async () => {
    const facetsGeneration = facetsCache.currentGeneration();
    const page = await fetchCatalogPage({
      ...query,
      signal: timeoutSignal(CATALOG_REQUEST_TIMEOUT_MS),
      cache: mode === 'cacheOk' ? undefined : 'no-cache',
    });
    if (query.offset === 0) facetsCache.set(canonicalCategoriesKey(query.categoryNames), page.facets, facetsGeneration);
    return page;
  }, mode === 'force');
};

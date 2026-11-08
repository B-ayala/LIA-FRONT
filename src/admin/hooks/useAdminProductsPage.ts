import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { extractErrorMessage } from '../../utils/errorMessage';
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  fetchAdminProductsPage,
  type AdminProductsPage,
  type AdminProductsSort,
  type AdminProductsSortDirection,
  type AdminProductsSortField,
  type AdminProductsStatusFilter,
  type AdminProductsStockFilter,
} from '../../services/adminProductsPageService';

const SEARCH_DEBOUNCE_MS = 300;
const LOAD_ERROR_FALLBACK = 'No pudimos cargar los productos. Reintentá en unos segundos.';

export interface AdminProductsFilters {
  q: string;
  category: string;
  status: AdminProductsStatusFilter | '';
  stock: AdminProductsStockFilter | '';
}

export interface AdminProductsSortState {
  field: AdminProductsSortField;
  direction: AdminProductsSortDirection;
}

const INITIAL_FILTERS: AdminProductsFilters = { q: '', category: '', status: '', stock: '' };

const isAbortError = (err: unknown): boolean => err instanceof DOMException && err.name === 'AbortError';

/**
 * Listado paginado del admin resuelto en el servidor.
 * - Debounce solo para `q`; el resto de los filtros consulta al instante.
 * - Cualquier cambio de filtro u orden vuelve a la página 1 (la página guarda la clave de
 *   filtros con la que se eligió; si no coincide, vale 1: así no hay un request intermedio).
 * - Cada request aborta al anterior y las respuestas viejas se ignoran.
 * - `data` se conserva mientras carga otra página: la tabla no vuelve al skeleton.
 */
export const useAdminProductsPage = () => {
  const [filters, setFilters] = useState<AdminProductsFilters>(INITIAL_FILTERS);
  const [sortState, setSortState] = useState<AdminProductsSortState | null>(null);
  const [pageChoice, setPageChoice] = useState({ page: 1, key: '' });
  const [data, setData] = useState<AdminProductsPage | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const debouncedQ = useDebouncedValue(filters.q, SEARCH_DEBOUNCE_MS);
  const sort: AdminProductsSort | '' = sortState ? `${sortState.field}_${sortState.direction}` : '';
  const { category, status, stock } = filters;

  const filterKey = useMemo(
    () => JSON.stringify([debouncedQ.trim(), category, status, stock, sort]),
    [debouncedQ, category, status, stock, sort],
  );
  const page = pageChoice.key === filterKey ? pageChoice.page : 1;

  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setFetching(true);
    setError('');

    fetchAdminProductsPage(
      { q: debouncedQ, category, status, stock, sort, page, limit: ADMIN_PRODUCTS_PAGE_SIZE },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setCategories(result.categories);
        // Página fuera de rango (ej. se borró el último ítem de la última página): retrocede.
        if (result.items.length === 0 && result.total > 0 && result.totalPages < page) {
          setPageChoice({ page: result.totalPages, key: filterKey });
          return;
        }
        setData(result);
        setFetching(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(extractErrorMessage(err, LOAD_ERROR_FALLBACK));
        setFetching(false);
      });

    return () => controller.abort();
  }, [debouncedQ, category, status, stock, sort, page, filterKey, reloadTick]);

  const updateFilter = useCallback(<K extends keyof AdminProductsFilters>(key: K, value: AdminProductsFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleSort = useCallback((field: AdminProductsSortField) => {
    setSortState((prev) => {
      if (prev?.field === field) return { field, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      return { field, direction: 'asc' };
    });
  }, []);

  const setPage = useCallback((next: number) => setPageChoice({ page: next, key: filterKey }), [filterKey]);
  const reload = useCallback(() => setReloadTick((tick) => tick + 1), []);

  // La categoría elegida puede no venir en facets (p. ej. si la última del filtro quedó sin productos).
  const categoryOptions = useMemo(
    () => (category && !categories.includes(category) ? [...categories, category] : categories),
    [categories, category],
  );

  return {
    filters,
    updateFilter,
    sortState,
    toggleSort,
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page,
    totalPages: data?.totalPages ?? 0,
    categories: categoryOptions,
    isInitialLoading: data === null && !error,
    isRefreshing: fetching && data !== null,
    error,
    setPage,
    reload,
  };
};

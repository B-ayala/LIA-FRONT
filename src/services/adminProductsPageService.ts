import { apiFetch, API_BASE_URL } from '../utils/apiFetch';
import { mapAdminProductRow } from '../admin/utils/adminProductRow';
import type { AdminProduct } from '../admin/store/adminStore';

/**
 * Cliente de `GET /products/admin/list`: filtros, orden y paginado se resuelven en el
 * servidor. El Bearer lo agrega apiFetch. Lanza Error con mensaje humano si falla.
 */
export const ADMIN_PRODUCTS_PAGE_SIZE = 5;
export const ADMIN_PRODUCTS_SEARCH_MAX_LENGTH = 100;

export type AdminProductsStatusFilter = 'active' | 'inactive';
export type AdminProductsStockFilter = 'in_stock' | 'low_stock' | 'out_of_stock';
export type AdminProductsSortField = 'name' | 'price' | 'stock' | 'category';
export type AdminProductsSortDirection = 'asc' | 'desc';
export type AdminProductsSort = `${AdminProductsSortField}_${AdminProductsSortDirection}`;

export interface AdminProductsPageParams {
  q?: string;
  category?: string;
  status?: AdminProductsStatusFilter | '';
  stock?: AdminProductsStockFilter | '';
  sort?: AdminProductsSort | '';
  page?: number;
  limit?: number;
}

export interface AdminProductsPage {
  items: AdminProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  categories: string[];
}

interface AdminProductsPageResponse {
  success?: boolean;
  items?: Record<string, unknown>[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  facets?: { categories?: string[] };
  message?: string;
}

const LIST_URL = `${API_BASE_URL}/products/admin/list`;
const GENERIC_ERROR = 'No pudimos cargar los productos. Reintentá en unos segundos.';
const NETWORK_ERROR = 'Sin conexión con el servidor. Revisá tu red e intentá de nuevo.';
const FORBIDDEN_ERROR = 'Tu sesión no tiene permisos de administrador para ver los productos.';
const HTTP_FORBIDDEN = 403;

// Los valores vacíos no se envían: el backend rechaza params vacíos/desconocidos con 400.
export const buildAdminProductsQuery = (params: AdminProductsPageParams): string => {
  const search = new URLSearchParams();
  const q = params.q?.trim().slice(0, ADMIN_PRODUCTS_SEARCH_MAX_LENGTH);
  if (q) search.set('q', q);
  if (params.category) search.set('category', params.category);
  if (params.status) search.set('status', params.status);
  if (params.stock) search.set('stock', params.stock);
  if (params.sort) search.set('sort', params.sort);
  search.set('page', String(params.page ?? 1));
  search.set('limit', String(params.limit ?? ADMIN_PRODUCTS_PAGE_SIZE));
  return search.toString();
};

const isAbort = (err: unknown): boolean => err instanceof DOMException && err.name === 'AbortError';

const requestPage = async (query: string, signal?: AbortSignal): Promise<Response> => {
  try {
    return await apiFetch(`${LIST_URL}?${query}`, { signal, cache: 'no-store' });
  } catch (err) {
    // El abort lo maneja el hook (respuesta vieja): no es un error de red.
    if (isAbort(err)) throw err;
    throw new Error(NETWORK_ERROR);
  }
};

export async function fetchAdminProductsPage(
  params: AdminProductsPageParams,
  { signal }: { signal?: AbortSignal } = {},
): Promise<AdminProductsPage> {
  const response = await requestPage(buildAdminProductsQuery(params), signal);
  const data = (await response.json().catch(() => null)) as AdminProductsPageResponse | null;

  if (response.status === HTTP_FORBIDDEN) throw new Error(FORBIDDEN_ERROR);
  if (!response.ok || !data?.success || !Array.isArray(data.items)) {
    throw new Error(response.ok ? GENERIC_ERROR : data?.message || GENERIC_ERROR);
  }

  return {
    items: data.items.map(mapAdminProductRow),
    total: data.total ?? 0,
    page: data.page ?? 1,
    limit: data.limit ?? ADMIN_PRODUCTS_PAGE_SIZE,
    totalPages: data.totalPages ?? 0,
    categories: data.facets?.categories ?? [],
  };
}

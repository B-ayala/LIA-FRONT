import type { Page, Route } from '@playwright/test';
import { skipBrandSplash } from './brandSplash';

/**
 * Backend + Supabase simulados para el catálogo público (el backend real no corre en local).
 * Reproduce el contrato de GET /api/products/catalog: category/size/color repetidos
 * (OR dentro de un param, AND entre params), sort, offset/limit y facets de la categoría.
 */

interface MockProduct {
  id: string;
  name: string;
  price: number;
  category: string;
  sizes: string[];
  colors: string[];
  createdAt: number;
}

interface MockCategory {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  level: number;
}

export const MOCK_CATEGORIES: MockCategory[] = [
  { id: 'c-ropa', name: 'Ropa', slug: 'ropa', parent_id: null, level: 1 },
  { id: 'c-rem', name: 'Remeras', slug: 'remeras', parent_id: 'c-ropa', level: 2 },
  { id: 'c-zap', name: 'Zapatos', slug: 'zapatos', parent_id: null, level: 1 },
  { id: 'c-acc', name: 'Accesorios', slug: 'accesorios', parent_id: null, level: 1 },
];

export const REMERA_COUNT = 45;
const REMERA_SIZES = ['S', 'M', 'L'];
const REMERA_COLORS = ['Negro', 'Blanco', 'Rojo'];
const ZAPATO_SIZES = ['38', '39', '40'];
const ZAPATO_COLORS = ['Negro', 'Azul|#1E90FF'];

// Orden natural de talles, como lo mostraría un backend que los ordena.
const SIZE_ORDER = [...REMERA_SIZES, ...ZAPATO_SIZES];

const buildProducts = (): MockProduct[] => {
  const items: MockProduct[] = [];
  for (let i = 1; i <= REMERA_COUNT; i += 1) {
    items.push({
      id: `rem-${i}`, name: `Remera ${String(i).padStart(2, '0')}`, price: 1000 + i * 10, category: 'Remeras',
      sizes: [REMERA_SIZES[i % 3], REMERA_SIZES[(i + 1) % 3]], colors: [REMERA_COLORS[i % 3]], createdAt: 1000 - i,
    });
  }
  for (let i = 1; i <= 6; i += 1) {
    items.push({
      id: `zap-${i}`, name: `Zapato ${String(i).padStart(2, '0')}`, price: 5000 + i * 100, category: 'Zapatos',
      sizes: [ZAPATO_SIZES[i % 3]], colors: [ZAPATO_COLORS[i % 2]], createdAt: 900 - i,
    });
  }
  for (let i = 1; i <= 3; i += 1) {
    items.push({ id: `acc-${i}`, name: `Accesorio ${i}`, price: 300 * i, category: 'Accesorios', sizes: [], colors: [], createdAt: 800 - i });
  }
  return items;
};

const toRow = (p: MockProduct, priceOffset = 0) => ({
  id: p.id, name: p.name, price: p.price + priceOffset, original_price: p.price + priceOffset, category: p.category, stock: 10,
  images: [], image_url: '', discount: 0, condition: 'nuevo', free_shipping: false,
  variants: [
    { name: 'Talle', options: p.sizes },
    { name: 'Color', options: p.colors },
  ],
});

const SORTERS: Record<string, (a: MockProduct, b: MockProduct) => number> = {
  newest: (a, b) => b.createdAt - a.createdAt,
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  name_asc: (a, b) => a.name.localeCompare(b.name),
  name_desc: (a, b) => b.name.localeCompare(a.name),
};

export type CatalogFailure = 'http500' | 'http400' | 'abort' | 'hang' | 'badShape';

export interface CatalogMock {
  /** Query strings recibidos, en orden. */
  requests: string[];
  /** Hace fallar las próximas `times` requests (por defecto todas hasta `clearFailure`). */
  failWith: (mode: CatalogFailure, options?: { times?: number; onlyOffset?: number }) => void;
  clearFailure: () => void;
  setDelay: (ms: number) => void;
  /** Suma `amount` al precio de todos los productos de las próximas respuestas (simula que el admin los cambió). */
  setPriceOffset: (amount: number) => void;
  /** Hace que el árbol de categorías (Supabase simulado) responda 500 hasta `false`. */
  failCategories: (failing: boolean) => void;
  /** Reemplaza el árbol de categorías de las próximas lecturas. */
  setCategories: (next: MockCategory[]) => void;
  /** Cantidad de lecturas del árbol de categorías. */
  categoryRequests: () => number;
}

export type { MockCategory };

export interface CatalogMockOptions {
  /** Árbol de categorías que devuelve Supabase simulado (por defecto MOCK_CATEGORIES). */
  categories?: MockCategory[];
}

export const installCatalogMock = async (page: Page, options: CatalogMockOptions = {}): Promise<CatalogMock> => {
  const all = buildProducts();
  const state = {
    failure: null as null | { mode: CatalogFailure; times: number; onlyOffset?: number },
    delay: 0,
    priceOffset: 0,
    categories: options.categories ?? MOCK_CATEGORIES,
    categoriesFailing: false,
    categoryReads: 0,
  };
  const requests: string[] = [];
  await skipBrandSplash(page);

  // Sin backend local, el refresh de sesión quedaría colgado y bloquearía cualquier apiFetch.
  await page.route('**/api/auth/refresh', (route: Route) => route.fulfill({
    status: 401, contentType: 'application/json', body: '{"success":false,"code":"NO_SESSION"}',
  }));

  await page.route('**/rest/v1/**', (route: Route) => {
    const url = route.request().url();
    // El modal de bienvenida tapa la página: se lo desactiva por contenido (el 401 de refresh
    // resetea el flag de sessionStorage, así que ese flag no alcanza).
    let body: unknown = [];
    if (url.includes('/categories')) {
      state.categoryReads += 1;
      if (state.categoriesFailing) {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom","code":"XX000"}' });
      }
      body = state.categories;
    }
    if (url.includes('key=eq.welcomeModal')) body = [{ value: { enabled: false, heading: 'x', lines: ['x'] }, updated_at: null }];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });

  await page.route('**/api/products/catalog**', async (route: Route) => {
    const url = new URL(route.request().url());
    requests.push(url.search.slice(1));
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const failure = state.failure;
    if (failure && (failure.onlyOffset === undefined || failure.onlyOffset === offset) && failure.times > 0) {
      failure.times -= 1;
      if (failure.mode === 'abort') return route.abort('failed');
      if (failure.mode === 'hang') return new Promise<void>(() => undefined);
      if (failure.mode === 'http500') {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false,"code":"INTERNAL"}' });
      }
      if (failure.mode === 'badShape') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":1}' });
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, code: 'VALIDATION_ERROR', message: 'Invalid query', details: [] }),
      });
    }
    if (state.delay) await new Promise((resolve) => setTimeout(resolve, state.delay));

    const requestedCategories = url.searchParams.getAll('category').map((c) => c.toLowerCase());
    const sizes = url.searchParams.getAll('size');
    const colors = url.searchParams.getAll('color');
    const limit = Number(url.searchParams.get('limit') ?? 24);
    const inCategory = all.filter((p) => requestedCategories.length === 0 || requestedCategories.includes(p.category.toLowerCase()));
    const facets = {
      sizes: SIZE_ORDER.filter((s) => inCategory.some((p) => p.sizes.includes(s))),
      colors: [...new Set(inCategory.flatMap((p) => p.colors))],
    };
    const matching = inCategory
      .filter((p) => sizes.length === 0 || p.sizes.some((s) => sizes.includes(s)))
      .filter((p) => colors.length === 0 || p.colors.some((c) => colors.includes(c)))
      .sort(SORTERS[url.searchParams.get('sort') ?? 'newest'] ?? SORTERS.newest);
    const pageItems = matching.slice(offset, offset + limit);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, items: pageItems.map((p) => toRow(p, state.priceOffset)), hasMore: offset + limit < matching.length, facets }),
    });
  });

  return {
    requests,
    failWith: (mode, options = {}) => {
      state.failure = { mode, times: options.times ?? Number.POSITIVE_INFINITY, onlyOffset: options.onlyOffset };
    },
    clearFailure: () => { state.failure = null; },
    setDelay: (ms) => { state.delay = ms; },
    setPriceOffset: (amount) => { state.priceOffset = amount; },
    failCategories: (failing) => { state.categoriesFailing = failing; },
    setCategories: (next) => { state.categories = next; },
    categoryRequests: () => state.categoryReads,
  };
};

import { test, expect } from '@playwright/test';
import {
  CATALOG_CACHE_MAX_ENTRIES,
  CATALOG_CACHE_TTL_MS,
  EMPTY_FILTERS,
  canonicalCatalogKey,
  canonicalCategoriesKey,
  catalogPageSignature,
} from '../src/utils/catalogFilters';
import { createSwrCache } from '../src/utils/swrCache';

// Lógica pura de la caché del catálogo (sin navegador ni backend): `npx playwright test e2e/catalog-filters-cache-logic.spec.ts --project=chromium`.

const filters = (sizes: string[] = [], colors: string[] = [], sort: 'newest' | 'price_asc' = 'newest') => ({ ...EMPTY_FILTERS, sort, sizes, colors });

const makeClock = () => {
  const clock = { time: 1_000_000, now: () => clock.time };
  return clock;
};

const makeCache = (maxEntries = 3) => {
  const clock = makeClock();
  const cache = createSwrCache<string>({ ttlMs: CATALOG_CACHE_TTL_MS, maxEntries, now: clock.now });
  return { clock, cache };
};

test.describe('clave canónica', () => {
  test('el orden de las listas y el casing/espacios no cambian la clave', () => {
    const a = canonicalCatalogKey({ categoryNames: ['Ropa', 'Remeras'], filters: filters(['M', 'L'], ['Negro']), offset: 0 });
    const b = canonicalCatalogKey({ categoryNames: ['remeras ', ' ROPA'], filters: filters(['l', 'm'], ['negro']), offset: 0 });
    expect(b).toBe(a);
  });

  test('espacios internos repetidos y valores repetidos se colapsan', () => {
    const a = canonicalCatalogKey({ categoryNames: ['Ropa  de   mujer'], filters: filters(['M']), offset: 0 });
    const b = canonicalCatalogKey({ categoryNames: ['ropa de mujer', 'Ropa de mujer'], filters: filters(['M', 'm']), offset: 0 });
    expect(b).toBe(a);
  });

  test('sort, filtros, offset, limit y categoría distinguen claves', () => {
    const base = { categoryNames: ['Ropa'], filters: filters(['M']), offset: 0 };
    const keys = new Set([
      canonicalCatalogKey(base),
      canonicalCatalogKey({ ...base, filters: filters(['M'], [], 'price_asc') }),
      canonicalCatalogKey({ ...base, filters: filters(['L']) }),
      canonicalCatalogKey({ ...base, filters: filters(['M'], ['Negro']) }),
      canonicalCatalogKey({ ...base, offset: 24 }),
      canonicalCatalogKey({ ...base, limit: 12 }),
      canonicalCatalogKey({ ...base, categoryNames: ['Zapatos'] }),
      canonicalCatalogKey({ ...base, categoryNames: undefined }),
    ]);
    expect(keys.size).toBe(8);
  });

  test('un offset inválido se normaliza igual que en la request (negativo = 0)', () => {
    const base = { filters: EMPTY_FILTERS };
    expect(canonicalCatalogKey({ ...base, offset: -5.7 })).toBe(canonicalCatalogKey({ ...base, offset: 0 }));
  });

  test('la clave de facets depende solo de las categorías', () => {
    expect(canonicalCategoriesKey(['Ropa', 'Remeras'])).toBe(canonicalCategoriesKey(['remeras', 'ropa']));
    expect(canonicalCategoriesKey(['Ropa'])).not.toBe(canonicalCategoriesKey(['Zapatos']));
    expect(canonicalCategoriesKey()).toBe(canonicalCategoriesKey([]));
  });

  test('valores con separadores no colisionan entre campos', () => {
    const a = canonicalCatalogKey({ categoryNames: ['a,b'], filters: EMPTY_FILTERS, offset: 0 });
    const b = canonicalCatalogKey({ categoryNames: ['a', 'b'], filters: EMPTY_FILTERS, offset: 0 });
    expect(a).not.toBe(b);
  });
});

test.describe('firma de página', () => {
  test('detecta cambios de id, precio, stock y hasMore; ignora lo demás', () => {
    const item = { id: 'p1', name: 'A', price: 100, stock: 3 };
    const base = catalogPageSignature([item], false);
    expect(catalogPageSignature([{ ...item }], false)).toBe(base);
    expect(catalogPageSignature([{ ...item, price: 101 }], false)).not.toBe(base);
    expect(catalogPageSignature([{ ...item, stock: 2 }], false)).not.toBe(base);
    expect(catalogPageSignature([{ ...item, id: 'p2' }], false)).not.toBe(base);
    expect(catalogPageSignature([item], true)).not.toBe(base);
  });
});

test.describe('swrCache: TTL', () => {
  test('el TTL fresco es de 60 s', () => {
    expect(CATALOG_CACHE_TTL_MS).toBe(60_000);
    expect(CATALOG_CACHE_MAX_ENTRIES).toBe(50);
  });

  test('fresca antes del TTL, vencida (pero legible) después', () => {
    const { clock, cache } = makeCache();
    expect(cache.peek('a')).toBeNull();
    cache.set('a', 'uno');
    clock.time += CATALOG_CACHE_TTL_MS - 1;
    expect(cache.peek('a')).toEqual({ value: 'uno', fresh: true });
    clock.time += 1;
    expect(cache.peek('a')).toEqual({ value: 'uno', fresh: false });
  });

  test('invalidate deja todo vencido pero legible, y lo nuevo vuelve a ser fresco', () => {
    const { cache } = makeCache();
    cache.set('a', 'uno');
    cache.invalidate();
    expect(cache.peek('a')).toEqual({ value: 'uno', fresh: false });
    cache.set('a', 'dos');
    expect(cache.peek('a')).toEqual({ value: 'dos', fresh: true });
  });
});

test.describe('swrCache: LRU', () => {
  test('descarta la más antigua al pasar el límite', () => {
    const { cache } = makeCache(3);
    ['a', 'b', 'c', 'd'].forEach((key) => cache.set(key, key));
    expect(cache.size()).toBe(3);
    expect(cache.peek('a')).toBeNull();
    expect(cache.peek('d')?.value).toBe('d');
  });

  test('leer una entrada la salva del descarte', () => {
    const { cache } = makeCache(3);
    ['a', 'b', 'c'].forEach((key) => cache.set(key, key));
    cache.peek('a');
    cache.set('d', 'd');
    expect(cache.peek('a')?.value).toBe('a');
    expect(cache.peek('b')).toBeNull();
  });

  test('con el límite real nunca supera 50 entradas', () => {
    const { cache } = makeCache(CATALOG_CACHE_MAX_ENTRIES);
    for (let i = 0; i < 80; i += 1) cache.set(`k${i}`, 'v');
    expect(cache.size()).toBe(CATALOG_CACHE_MAX_ENTRIES);
    expect(cache.peek('k0')).toBeNull();
    expect(cache.peek('k79')).not.toBeNull();
  });
});

test.describe('swrCache: dedup y errores', () => {
  test('dos pedidos con la misma clave comparten una sola promesa y un solo fetch', async () => {
    const { cache } = makeCache();
    let calls = 0;
    let release: (value: string) => void = () => undefined;
    const fetcher = () => { calls += 1; return new Promise<string>((resolve) => { release = resolve; }); };
    const first = cache.fetchShared('a', fetcher);
    const second = cache.fetchShared('a', fetcher);
    expect(second).toBe(first);
    release('ok');
    expect(await first).toBe('ok');
    expect(calls).toBe(1);
    expect(cache.peek('a')).toEqual({ value: 'ok', fresh: true });
  });

  test('claves distintas no se comparten ni se mezclan', async () => {
    const { cache } = makeCache();
    const [a, b] = await Promise.all([
      cache.fetchShared('a', () => Promise.resolve('A')),
      cache.fetchShared('b', () => Promise.resolve('B')),
    ]);
    expect([a, b]).toEqual(['A', 'B']);
    expect(cache.peek('a')?.value).toBe('A');
    expect(cache.peek('b')?.value).toBe('B');
  });

  test('un error no se cachea y la próxima llamada reintenta', async () => {
    const { cache } = makeCache();
    await expect(cache.fetchShared('a', () => Promise.reject(new Error('500')))).rejects.toThrow('500');
    expect(cache.peek('a')).toBeNull();
    expect(await cache.fetchShared('a', () => Promise.resolve('ok'))).toBe('ok');
  });

  test('un error no pisa ni borra la copia previa', async () => {
    const { clock, cache } = makeCache();
    cache.set('a', 'vieja');
    clock.time += CATALOG_CACHE_TTL_MS + 1;
    await expect(cache.fetchShared('a', () => Promise.reject(new Error('timeout')))).rejects.toThrow('timeout');
    expect(cache.peek('a')).toEqual({ value: 'vieja', fresh: false });
  });

  test('force ignora el pedido en vuelo', async () => {
    const { cache } = makeCache();
    let calls = 0;
    const fetcher = () => { calls += 1; return new Promise<string>(() => undefined); };
    void cache.fetchShared('a', fetcher);
    void cache.fetchShared('a', fetcher, true);
    expect(calls).toBe(2);
  });

  test('una respuesta que salió antes de invalidar no queda como fresca', async () => {
    const { cache } = makeCache();
    let release: (value: string) => void = () => undefined;
    const pending = cache.fetchShared('a', () => new Promise<string>((resolve) => { release = resolve; }));
    cache.invalidate();
    release('anterior');
    await pending;
    expect(cache.peek('a')).toBeNull();
  });
});

test.describe('swrCache: generación al escribir fuera de fetchShared (facets)', () => {
  test('TC-CATF-60: una escritura con la generación de antes de invalidar se ignora y la copia previa queda vencida', () => {
    const { cache } = makeCache();
    cache.set('cat', 'facets viejos');
    const startedAt = cache.currentGeneration();
    cache.invalidate();
    cache.set('cat', 'facets de la request en vuelo', startedAt);
    expect(cache.peek('cat')).toEqual({ value: 'facets viejos', fresh: false });
  });

  test('sin copia previa, la escritura anterior a invalidar no deja nada', () => {
    const { cache } = makeCache();
    const startedAt = cache.currentGeneration();
    cache.invalidate();
    cache.set('cat', 'tarde', startedAt);
    expect(cache.peek('cat')).toBeNull();
  });

  test('una escritura con la generación actual queda fresca', () => {
    const { cache } = makeCache();
    cache.invalidate();
    cache.set('cat', 'nuevo', cache.currentGeneration());
    expect(cache.peek('cat')).toEqual({ value: 'nuevo', fresh: true });
  });
});

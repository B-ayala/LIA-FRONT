import { test, expect } from '@playwright/test';
import {
  buildCatalogSearchParams,
  countActiveFilters,
  describeResults,
  filtersKey,
  parseCatalogFilters,
  pruneToFacets,
  toggleValue,
  writeCatalogFilters,
  EMPTY_FILTERS,
  MAX_CATALOG_CATEGORIES,
  MAX_CATALOG_FACET_VALUES,
} from '../src/utils/catalogFilters';

// Pruebas unitarias de helpers puros (sin navegador ni backend): `npx playwright test e2e/catalog-filters.spec.ts --project=chromium`.

const parse = (query: string) => parseCatalogFilters(new URLSearchParams(query));

test.describe('parseCatalogFilters', () => {
  test('URL vacía = orden por defecto y sin filtros', () => {
    expect(parse('')).toEqual(EMPTY_FILTERS);
  });

  test('lee sort, size y color repetidos', () => {
    expect(parse('sort=price_asc&size=M&size=L&color=Negro')).toEqual({
      sort: 'price_asc',
      sizes: ['M', 'L'],
      colors: ['Negro'],
    });
  });

  test('sort inválido cae al valor por defecto', () => {
    expect(parse('sort=hack').sort).toBe('newest');
    expect(parse('sort=').sort).toBe('newest');
  });

  test('descarta vacíos, repetidos y valores demasiado largos', () => {
    const tooLong = 'x'.repeat(61);
    expect(parse(`size=&size=%20&size=M&size=M&size=${tooLong}`).sizes).toEqual(['M']);
  });

  test('respeta el tope de valores del endpoint', () => {
    const query = Array.from({ length: 20 }, (_, i) => `size=${i}`).join('&');
    expect(parse(query).sizes).toHaveLength(MAX_CATALOG_FACET_VALUES);
  });
});

test.describe('writeCatalogFilters', () => {
  test('conserva params ajenos y no escribe el orden por defecto', () => {
    const base = new URLSearchParams('category=Zapatos&sort=price_desc&size=XL');
    const next = writeCatalogFilters(base, { sort: 'newest', sizes: ['M'], colors: ['Rojo'] });
    expect(next.toString()).toBe('category=Zapatos&size=M&color=Rojo');
  });

  test('ida y vuelta con caracteres especiales y emojis', () => {
    const filters = { sort: 'name_asc' as const, sizes: ['38/39', 'Único & más'], colors: ['Azul|#1E90FF', 'Rosa 🌸'] };
    const url = writeCatalogFilters(new URLSearchParams(), filters);
    expect(parseCatalogFilters(new URLSearchParams(url.toString()))).toEqual(filters);
  });

  test('filtersKey ignora params inválidos o ajenos', () => {
    expect(filtersKey(parse('utm=1&sort=zzz&size=M'))).toBe(filtersKey(parse('size=M')));
  });
});

test.describe('helpers de selección', () => {
  test('toggleValue agrega y quita', () => {
    expect(toggleValue(['M'], 'L')).toEqual(['M', 'L']);
    expect(toggleValue(['M', 'L'], 'M')).toEqual(['L']);
  });

  test('countActiveFilters suma talles y colores (no cuenta el orden)', () => {
    expect(countActiveFilters({ sort: 'price_asc', sizes: ['M', 'L'], colors: ['Negro'] })).toBe(3);
  });

  test('pruneToFacets quita lo que la categoría no ofrece', () => {
    const filters = { sort: 'newest' as const, sizes: ['M', 'ZZ'], colors: ['Negro', 'Fucsia'] };
    expect(pruneToFacets(filters, { sizes: ['S', 'M'], colors: ['Negro'] })).toEqual({
      sort: 'newest',
      sizes: ['M'],
      colors: ['Negro'],
    });
  });
});

test.describe('buildCatalogSearchParams', () => {
  test('repite category, size y color; OR/AND los resuelve el servidor', () => {
    const query = buildCatalogSearchParams({
      categoryNames: ['Zapatos', 'Botas'],
      filters: { sort: 'price_asc', sizes: ['38', '39'], colors: ['Negro'] },
      offset: 24,
    });
    expect(query.getAll('category')).toEqual(['Zapatos', 'Botas']);
    expect(query.getAll('size')).toEqual(['38', '39']);
    expect(query.getAll('color')).toEqual(['Negro']);
    expect(query.get('sort')).toBe('price_asc');
    expect(query.get('offset')).toBe('24');
    expect(query.get('limit')).toBe('24');
  });

  test('sin categoría ni filtros: solo sort, offset y limit', () => {
    const query = buildCatalogSearchParams({ filters: EMPTY_FILTERS, offset: 0 });
    expect(query.toString()).toBe('sort=newest&offset=0&limit=24');
  });

  test('codifica caracteres especiales y respeta el tope de categorías', () => {
    const names = Array.from({ length: 50 }, (_, i) => `Cat ${i} & más`);
    const query = buildCatalogSearchParams({ categoryNames: names, filters: EMPTY_FILTERS, offset: -5.7 });
    expect(query.getAll('category')).toHaveLength(MAX_CATALOG_CATEGORIES);
    expect(query.toString()).toContain('Cat+0+%26+m%C3%A1s');
    expect(query.get('offset')).toBe('0');
  });
});

test.describe('describeResults', () => {
  test('singular, plural, sin resultados y con más páginas', () => {
    expect(describeResults(1, false)).toBe('1 producto encontrado.');
    expect(describeResults(7, false)).toBe('7 productos encontrados.');
    expect(describeResults(0, false)).toBe('No se encontraron productos.');
    expect(describeResults(24, true)).toBe('Mostrando 24 productos. Hay más para ver.');
  });
});

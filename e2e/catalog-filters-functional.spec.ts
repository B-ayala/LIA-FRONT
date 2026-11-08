import { test, expect } from '@playwright/test';
import { installCatalogMock, MOCK_CATEGORIES, REMERA_COUNT, type MockCategory } from './helpers/catalogMock';
import {
  activeChips, announcer, cards, chip, DESKTOP, MOBILE, openCatalog, PAGE_SIZE, productNames, urlParams, waitForCards,
} from './helpers/catalogUi';

// Casos funcionales con endpoint simulado (TC-CATF-05..12, 15..17, 21). Requiere Vite en http://localhost:5173.
// Datos del mock: 45 remeras (30 con talle M, 15 negras, 15 negras con M, ninguna roja con M).

const NEGRAS = REMERA_COUNT / 3;
const CON_TALLE_M = 30;
const lastQuery = (requests: string[]) => new URLSearchParams(requests[requests.length - 1]);

test.describe('funcional de filtros', () => {
  test.use({ viewport: DESKTOP });

  test('talle + color combinados: AND y un request por cambio', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await chip(page, 'M').click();
    // El aviso de la lista base ya dice lo mismo: se espera la request de "M" para no juntar los dos toques en un solo render.
    await expect.poll(() => mock.requests.length).toBe(2);
    await expect(announcer(page)).toHaveText('Mostrando 24 productos. Hay más para ver.');
    await chip(page, 'Negro').click();
    await expect(cards(page)).toHaveCount(NEGRAS);
    await expect(announcer(page)).toHaveText('15 productos encontrados.');
    expect(lastQuery(mock.requests).getAll('size')).toEqual(['M']);
    expect(lastQuery(mock.requests).getAll('color')).toEqual(['Negro']);
    expect(mock.requests).toHaveLength(3);
  });

  test('dos talles = OR dentro del mismo grupo', async ({ page }) => {
    await openCatalog(page, '/products?category=Remeras&size=S&size=L');
    await waitForCards(page);
    await expect(chip(page, 'S')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'L')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
  });

  test('categoría con descendientes: pide la raíz y sus hijas, con facets propios', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Ropa');
    await waitForCards(page);
    expect(new URLSearchParams(mock.requests[0]).getAll('category')).toEqual(['Ropa', 'Remeras']);
    await expect(chip(page, 'S')).toBeVisible();
    await expect(chip(page, '38')).toHaveCount(0);
  });

  test('"Todos" (sin categoría) filtra todo el catálogo sin param category', async ({ page }) => {
    const mock = await openCatalog(page, '/products');
    await waitForCards(page);
    await chip(page, 'Negro').click();
    await expect(activeChips(page)).toContainText('Negro');
    expect(lastQuery(mock.requests).getAll('category')).toEqual([]);
    expect(lastQuery(mock.requests).getAll('color')).toEqual(['Negro']);
  });

  test('breadcrumb: cambiar de categoría conserva el orden y suelta talle/color', async ({ page }) => {
    await openCatalog(page, '/products?category=Ropa&subcategory=Remeras&sort=price_desc&size=M&color=Negro');
    await waitForCards(page);
    await page.getByRole('navigation', { name: 'breadcrumb' }).getByRole('button', { name: 'Ropa' }).click();
    await expect.poll(() => urlParams(page).getAll('size')).toEqual([]);
    expect(urlParams(page).get('sort')).toBe('price_desc');
    expect(urlParams(page).get('color')).toBeNull();
    await waitForCards(page);
  });

  test('filtro por URL que la categoría no ofrece se quita solo (replace) y consulta una vez más', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Zapatos&size=M&color=Negro');
    await waitForCards(page);
    await expect.poll(() => urlParams(page).getAll('size')).toEqual([]);
    expect(urlParams(page).getAll('color')).toEqual(['Negro']);
    expect(mock.requests).toHaveLength(2);
    await expect(page.getByRole('navigation', { name: 'breadcrumb' })).toContainText('Zapatos');
    expect(await page.evaluate(() => window.history.length)).toBeLessThanOrEqual(2);
  });

  test('URL compartida abierta en otra pestaña: mismos filtros y resultados', async ({ page, context }) => {
    await openCatalog(page, '/products?category=Remeras&sort=price_asc&size=M&color=Negro');
    await waitForCards(page);
    const first = await productNames(page);
    const second = await context.newPage();
    await installCatalogMock(second);
    await second.goto(page.url());
    await waitForCards(second);
    expect(await productNames(second)).toEqual(first);
    await expect(chip(second, 'M')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(second, 'Negro')).toHaveAttribute('aria-pressed', 'true');
    await expect(second.getByLabel('Ordenar por')).toHaveValue('price_asc');
  });

  test('URL con valores inválidos: sort cae al default, vacíos/repetidos se ignoran, sin errores', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const mock = await openCatalog(page, '/products?category=Remeras&sort=hack&size=&size=ZZ&size=M&size=M&color=%20');
    await waitForCards(page);
    await expect(page.getByLabel('Ordenar por')).toHaveValue('newest');
    await expect.poll(() => urlParams(page).getAll('size')).toEqual(['M']);
    expect(errors).toEqual([]);
    expect(mock.requests.length).toBeLessThanOrEqual(2);
  });

  test('atrás/adelante restauran filtros y resultados', async ({ page }) => {
    await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await chip(page, 'M').click();
    await expect.poll(() => urlParams(page).getAll('size')).toEqual(['M']);
    await chip(page, 'Negro').click();
    await expect.poll(() => urlParams(page).getAll('color')).toEqual(['Negro']);
    await expect(cards(page)).toHaveCount(NEGRAS);
    await page.goBack();
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'false');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await page.goBack();
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    await page.goForward();
    await page.goForward();
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'true');
    await expect(cards(page)).toHaveCount(NEGRAS);
  });

  test('sin resultados: estado vacío con "Limpiar filtros" que conserva el orden', async ({ page }) => {
    await openCatalog(page, '/products?category=Remeras&sort=price_desc&size=M&color=Rojo');
    await expect(page.getByText('No hay productos con esos filtros.')).toBeVisible();
    await expect(announcer(page)).toHaveText('No se encontraron productos.');
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await waitForCards(page);
    expect(urlParams(page).get('sort')).toBe('price_desc');
    expect(urlParams(page).getAll('size')).toEqual([]);
  });

  test('"Ver más" con filtro activo: offset=24 con los mismos filtros y sin duplicados', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras&size=M');
    await waitForCards(page);
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(cards(page)).toHaveCount(CON_TALLE_M);
    expect(lastQuery(mock.requests).get('offset')).toBe('24');
    expect(lastQuery(mock.requests).getAll('size')).toEqual(['M']);
    const names = await productNames(page);
    expect(new Set(names).size).toBe(names.length);
    await expect(announcer(page)).toHaveText('30 productos encontrados.');
  });

  test('cambiar un filtro mientras carga "Ver más" descarta esa respuesta', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    mock.setDelay(1200);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await chip(page, 'Negro').click();
    mock.setDelay(0);
    await expect(cards(page)).toHaveCount(NEGRAS);
    await page.waitForTimeout(1500);
    await expect(cards(page)).toHaveCount(NEGRAS);
  });

  test('doble click en "Ver más": una sola request offset=24 y sin repetidos', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await page.getByRole('button', { name: 'Ver más' }).dblclick();
    await expect(cards(page)).toHaveCount(REMERA_COUNT);
    expect(mock.requests.filter((request) => request.includes('offset=24'))).toHaveLength(1);
    const names = await productNames(page);
    expect(new Set(names).size).toBe(names.length);
  });

  test('categoría sin talles ni colores: no hay grupos de filtro', async ({ page }) => {
    await openCatalog(page, '/products?category=Accesorios');
    await waitForCards(page);
    await expect(page.getByRole('group', { name: 'Talle' })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Color' })).toHaveCount(0);
  });

  test('categoría sin facets en mobile: no hay botón "Filtrar"', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await openCatalog(page, '/products?category=Accesorios');
    await waitForCards(page);
    await expect(page.getByRole('button', { name: /Filtrar/ })).toHaveCount(0);
  });

  test('categoría con más de 40 descendientes: se envían como máximo 40 category', async ({ page }) => {
    const children: MockCategory[] = Array.from({ length: 50 }, (_, i) => ({
      id: `m${i}`, name: `Sub ${i}`, slug: `sub-${i}`, parent_id: 'mega', level: 2,
    }));
    const categories = [...MOCK_CATEGORIES, { id: 'mega', name: 'Mega', slug: 'mega', parent_id: null, level: 1 }, ...children];
    const mock = await openCatalog(page, '/products?category=Mega', { categories });
    await expect(page.getByText('No hay productos en esta categoría.')).toBeVisible();
    expect(new URLSearchParams(mock.requests[0]).getAll('category')).toHaveLength(40);
  });

  test('un param ajeno (utm) se conserva al cambiar el orden', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras&utm_source=x');
    await waitForCards(page);
    await page.getByLabel('Ordenar por').selectOption('name_desc');
    await expect.poll(() => mock.requests.length).toBe(2);
    expect(urlParams(page).get('utm_source')).toBe('x');
  });
});

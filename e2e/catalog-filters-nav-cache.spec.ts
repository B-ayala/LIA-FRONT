import { test, expect, type Page } from '@playwright/test';
import { installCatalogMock, MOCK_CATEGORIES } from './helpers/catalogMock';
import {
  cards, chip, pickChip, DESKTOP, errorState, INITIAL_ATTEMPTS, productNames, sawSkeleton, settledRequestCount, spaNavigate, urlParams, waitForCards, watchSkeleton,
} from './helpers/catalogUi';

// Cambio de categoría con árbol y facets cacheados (TC-CATF-52 a 59) con endpoint simulado.
// Requiere Vite en http://localhost:5173. Las navegaciones son del router (sin recargar) para conservar las cachés.

const SETTLE_MS = 600;
const SLOW_RESPONSE_MS = 900;
const TTL_PAST_MS = 61_000;
const PRICE_BUMP = 500;
const REMERAS = '/products?category=Remeras';
const ZAPATOS = '/products?category=Zapatos';
const SKELETON = '.product-grid[aria-busy="true"]';

interface FetchCall { url: string; cache: string | null }

/** Registra el modo de caché HTTP con que sale cada request al catálogo. */
const recordCatalogFetchModes = (page: Page) =>
  page.addInitScript(() => {
    const calls: { url: string; cache: string | null }[] = [];
    (window as unknown as { __catalogFetches: typeof calls }).__catalogFetches = calls;
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/products/catalog')) calls.push({ url, cache: init?.cache ?? null });
      return original(input, init);
    };
  });

const catalogFetches = (page: Page) =>
  page.evaluate(() => (window as unknown as { __catalogFetches: FetchCall[] }).__catalogFetches);

test.describe('cambio de categoría con cachés', () => {
  test.use({ viewport: DESKTOP });

  test('TC-CATF-52: A → B → A dentro del TTL no vuelve a pedir facets ni muestra skeleton', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(REMERAS);
    await waitForCards(page);
    await spaNavigate(page, ZAPATOS);
    await expect(chip(page, '38')).toHaveCount(1);
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(2);

    await watchSkeleton(page);
    await spaNavigate(page, REMERAS);
    await expect(chip(page, 'S')).toHaveCount(1);
    await expect(chip(page, '38')).toHaveCount(0);
    await expect(cards(page)).toHaveCount(24);
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(2);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-53: filtros de talle/color inexistentes en la categoría destino se podan una sola vez', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(REMERAS);
    await waitForCards(page);
    await spaNavigate(page, `${ZAPATOS}&size=M&color=Negro`);
    await expect.poll(() => urlParams(page).getAll('size')).toEqual([]);
    expect(urlParams(page).getAll('color')).toEqual(['Negro']);
    await waitForCards(page);
    await expect(page.locator(SKELETON)).toHaveCount(0);
    // Remeras, Zapatos con M+Negro (sin copia) y Zapatos solo Negro: nada más, sin bucle.
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(3);
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'true');
  });

  test('TC-CATF-54: la poda con facets ya cacheados tampoco deja el skeleton colgado', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(`${ZAPATOS}&color=Negro`);
    await waitForCards(page);
    await spaNavigate(page, REMERAS);
    await waitForCards(page);
    await spaNavigate(page, `${ZAPATOS}&size=M&color=Negro`);
    await expect.poll(() => urlParams(page).getAll('size')).toEqual([]);
    await waitForCards(page);
    await expect(page.locator(SKELETON)).toHaveCount(0);
    // Solo se pidió la combinación inválida (M+Negro): "solo Negro" salió de la caché.
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(3);
    expect(mock.requests.filter((query) => query.includes('size=M'))).toHaveLength(1);
  });

  test('TC-CATF-55: la respuesta de A que llega después de elegir B no pisa la pantalla', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(ZAPATOS);
    await waitForCards(page);
    mock.setDelay(SLOW_RESPONSE_MS);
    await spaNavigate(page, REMERAS);
    await page.waitForTimeout(SETTLE_MS / 2);
    mock.setDelay(0);
    await spaNavigate(page, ZAPATOS);
    await expect(chip(page, '38')).toHaveCount(1);
    await page.waitForTimeout(SLOW_RESPONSE_MS * 2);
    const names = await productNames(page);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((name) => name.includes('Zapato'))).toBe(true);
    await expect(chip(page, 'S')).toHaveCount(0);
  });

  test('TC-CATF-56: si el árbol de categorías falla no se pide el catálogo y "Reintentar" vuelve a pedir el árbol', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failCategories(true);
    await page.goto(REMERAS);
    await expect(errorState(page)).toBeVisible();
    expect(mock.requests).toHaveLength(0);
    const readsBeforeRetry = mock.categoryRequests();

    mock.failCategories(false);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await waitForCards(page);
    await expect(errorState(page)).toHaveCount(0);
    expect(mock.categoryRequests()).toBeGreaterThan(readsBeforeRetry);
    expect(new URLSearchParams(mock.requests[0]).getAll('category')).toEqual(['Remeras']);
  });

  test('TC-CATF-57: un árbol que cambió se revalida y la página se pide con la clave nueva sin skeleton', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto('/products?category=Ropa');
    await waitForCards(page);
    expect(new URLSearchParams(mock.requests[0]).getAll('category')).toEqual(['Ropa', 'Remeras']);
    await spaNavigate(page, ZAPATOS);
    await expect(chip(page, '38')).toHaveCount(1);

    mock.setCategories([...MOCK_CATEGORIES, { id: 'c-zap-x', name: 'Zapatos', slug: 'zapatos-x', parent_id: 'c-ropa', level: 2 }]);
    await page.clock.fastForward(TTL_PAST_MS);
    await watchSkeleton(page);
    const before = mock.requests.length;
    await spaNavigate(page, '/products?category=Ropa');
    await expect(cards(page).first()).toBeVisible();
    await expect.poll(() => mock.requests.length).toBe(before + 1);
    const lastQuery = new URLSearchParams(mock.requests[mock.requests.length - 1]);
    expect(lastQuery.getAll('category')).toEqual(['Ropa', 'Remeras', 'Zapatos']);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-58: al invalidar, "Ver más" no mezcla páginas de momentos distintos', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(REMERAS);
    await waitForCards(page);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(cards(page)).toHaveCount(45);

    const before = await productNames(page);

    await spaNavigate(page, ZAPATOS);
    await expect(chip(page, '38')).toHaveCount(1);
    await page.clock.fastForward(TTL_PAST_MS);
    mock.setPriceOffset(PRICE_BUMP);
    await spaNavigate(page, REMERAS);
    await expect.poll(async () => (await productNames(page))[0]).not.toBe(before[0]);
    await expect(cards(page)).toHaveCount(24);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(cards(page)).toHaveCount(45);
    // La segunda página vieja quedó vencida: se volvió a pedir en vez de mezclarla con la primera nueva.
    expect(mock.requests.filter((query) => query.includes('offset=24'))).toHaveLength(2);
    const after = await productNames(page);
    expect(after.every((text, index) => text !== before[index])).toBe(true);
  });

  test('TC-CATF-59: las revalidaciones y el reintento salen con cache no-cache; la carga normal, no', async ({ page }) => {
    await recordCatalogFetchModes(page);
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(REMERAS);
    await waitForCards(page);
    await pickChip(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await pickChip(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    expect((await catalogFetches(page)).map((call) => call.cache)).toEqual([null, null]);

    await page.clock.fastForward(TTL_PAST_MS);
    await pickChip(page, 'M');
    await expect.poll(async () => (await catalogFetches(page)).length).toBe(3);
    expect((await catalogFetches(page))[2].cache).toBe('no-cache');

    mock.failWith('http500', { times: INITIAL_ATTEMPTS });
    await pickChip(page, 'Negro');
    await expect(errorState(page)).toBeVisible();
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await waitForCards(page);
    const calls = await catalogFetches(page);
    expect(calls[calls.length - 1].cache).toBe('no-cache');
  });
});

import { test, expect } from '@playwright/test';
import { installCatalogMock, REMERA_COUNT } from './helpers/catalogMock';
import {
  cards, DESKTOP, errorState, INITIAL_ATTEMPTS, PAGE_SIZE, productNames, settledRequestCount, waitForCards, WITHTIMEOUT_MS,
} from './helpers/catalogUi';

// Fallos del endpoint simulado (TC-CATF-13, 14, 15, 29). Requiere Vite en http://localhost:5173.

const RETRY = 'Reintentar';

test.describe('errores de carga', () => {
  test.use({ viewport: DESKTOP });

  test('500: la primera carga reintenta sola 3 veces, después mensaje genérico y "Reintentar" recupera', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('http500', { times: INITIAL_ATTEMPTS });
    await page.goto('/products?category=Remeras');
    await expect(errorState(page)).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length)).toBe(INITIAL_ATTEMPTS);
    await expect(page.getByLabel('Ordenar por')).toBeEnabled();
    await page.getByRole('button', { name: RETRY }).click();
    await waitForCards(page);
    await expect(errorState(page)).toHaveCount(0);
    expect(mock.requests).toHaveLength(INITIAL_ATTEMPTS + 1);
  });

  test('500 una sola vez (backend despertando): se recupera solo, sin mostrar el error', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('http500', { times: 1 });
    await page.goto('/products?category=Remeras');
    await waitForCards(page);
    await expect(errorState(page)).toHaveCount(0);
    expect(mock.requests).toHaveLength(2);
  });

  test('400 VALIDATION_ERROR: error de contrato genérico, sin bucle; "Reintentar" hace una sola request', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('http400');
    await page.goto('/products?category=Remeras');
    await expect(errorState(page)).toBeVisible();
    await expect(page.locator('body')).not.toContainText('VALIDATION_ERROR');
    expect(await settledRequestCount(page, () => mock.requests.length, 2000)).toBe(1);
    await page.getByRole('button', { name: RETRY }).click();
    await expect(errorState(page)).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length)).toBe(2);
    mock.clearFailure();
    await page.getByRole('button', { name: RETRY }).click();
    await waitForCards(page);
  });

  test('200 con forma inesperada se trata como error de contrato', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('badShape', { times: 1 });
    await page.goto('/products?category=Remeras');
    await expect(errorState(page)).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length)).toBe(1);
  });

  test('red caída (abort): error y "Reintentar" recupera cuando vuelve la red', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('abort');
    await page.goto('/products?category=Remeras');
    await expect(errorState(page)).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length)).toBe(INITIAL_ATTEMPTS);
    mock.clearFailure();
    await page.getByRole('button', { name: RETRY }).click();
    await waitForCards(page);
  });

  test('timeout real: una request colgada vence en el withTimeout y el reintento automático carga sin mostrar error', async ({ page }) => {
    test.setTimeout(40_000);
    const mock = await installCatalogMock(page);
    mock.failWith('hang', { times: 1 });
    const startedAt = Date.now();
    await page.goto('/products?category=Remeras');
    await expect(page.locator('.product-grid[aria-busy="true"]')).toBeVisible();
    await page.waitForTimeout(WITHTIMEOUT_MS - 3000);
    await expect(cards(page)).toHaveCount(0);
    await waitForCards(page);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(WITHTIMEOUT_MS - 500);
    await expect(errorState(page)).toHaveCount(0);
    expect(mock.requests).toHaveLength(2);
  });

  test('error en "Ver más": conserva los productos cargados y ofrece reintentar', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto('/products?category=Remeras');
    await waitForCards(page);
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    mock.failWith('http500', { times: 1, onlyOffset: PAGE_SIZE });
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(page.getByRole('alert')).toContainText('No pudimos cargar los productos');
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    const retry = page.getByRole('button', { name: RETRY });
    await expect(retry).toBeEnabled();
    await retry.click();
    await expect(cards(page)).toHaveCount(REMERA_COUNT);
    await expect(page.getByRole('button', { name: /Ver más|Reintentar/ })).toHaveCount(0);
    const names = await productNames(page);
    expect(new Set(names).size).toBe(names.length);
  });

  test('error en "Ver más" por red caída: conserva los productos', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto('/products?category=Remeras');
    await waitForCards(page);
    mock.failWith('abort', { times: 1, onlyOffset: PAGE_SIZE });
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
  });

  test('con la carga inicial fallida el orden sigue usable y al elegir otro se vuelve a pedir', async ({ page }) => {
    const mock = await installCatalogMock(page);
    mock.failWith('http500', { times: INITIAL_ATTEMPTS });
    await page.goto('/products?category=Remeras');
    await expect(errorState(page)).toBeVisible();
    await page.getByLabel('Ordenar por').selectOption('price_asc');
    await waitForCards(page);
    expect(mock.requests[INITIAL_ATTEMPTS]).toContain('sort=price_asc');
  });
});

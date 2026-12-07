import { test, expect, type Page } from '@playwright/test';
import { installCatalogMock } from './helpers/catalogMock';
import {
  cards, chip, pickChip, DESKTOP, errorState, INITIAL_ATTEMPTS, productNames, settledRequestCount, sawSkeleton, urlParams, waitForCards, watchSkeleton,
} from './helpers/catalogUi';

// Caché stale-while-revalidate del catálogo (TC-CATF-42 a 49) con endpoint simulado.
// Requiere Vite en http://localhost:5173. El reloj se adelanta con page.clock (TTL fresco = 60 s).

const TTL_MS = 60_000;
const PAST_TTL_MS = TTL_MS + 1000;
const SLOW_RESPONSE_MS = 900;
const SETTLE_MS = 600;
const PRICE_BUMP = 500;
const BASE_URL = '/products?category=Remeras';

const firstCardText = (page: Page) => cards(page).first().innerText();

const toggle = async (page: Page, name: string) => {
  await pickChip(page, name);
};

test.describe('caché SWR del catálogo', () => {
  test.use({ viewport: DESKTOP });

  test('TC-CATF-42: volver a un filtro ya visto dentro de 60 s no pide a la red ni muestra skeleton', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await expect(cards(page).first()).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(2);

    await watchSkeleton(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    await expect(cards(page)).toHaveCount(24);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(2);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-43: entrada vencida se muestra al instante y, si el dato cambió, la UI se actualiza sin skeleton', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    const before = await firstCardText(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');

    await page.clock.fastForward(PAST_TTL_MS);
    mock.setPriceOffset(PRICE_BUMP);
    mock.setDelay(SLOW_RESPONSE_MS);
    await watchSkeleton(page);
    const requestsBefore = mock.requests.length;
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    // Al instante: copia vieja visible, sin skeleton, mientras la revalidación sigue en vuelo.
    await expect(cards(page).first()).toBeVisible();
    expect(await firstCardText(page)).toBe(before);
    await expect.poll(() => mock.requests.length).toBe(requestsBefore + 1);

    await expect.poll(() => firstCardText(page)).not.toBe(before);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-44: si la revalidación trae lo mismo no cambia nada ni se anuncia otra vez', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');

    await page.clock.fastForward(PAST_TTL_MS);
    await watchSkeleton(page);
    const announcer = page.locator('p.sr-only[role="status"]');
    await announcer.evaluate((node) => {
      const flags = window as unknown as { __announcerMutations: number };
      flags.__announcerMutations = 0;
      new MutationObserver(() => { flags.__announcerMutations += 1; }).observe(node, { childList: true, characterData: true, subtree: true });
    });
    const requestsBefore = mock.requests.length;
    await toggle(page, 'M');
    await expect.poll(() => mock.requests.length).toBe(requestsBefore + 1);
    await page.waitForTimeout(SETTLE_MS);
    // Una sola actualización del aviso (la del cambio de filtro); la revalidación sin cambios no suma otra.
    const mutations = await announcer.evaluate(() => (window as unknown as { __announcerMutations: number }).__announcerMutations);
    expect(mutations).toBeLessThanOrEqual(2);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-45: un error en la revalidación no rompe ni reemplaza lo mostrado', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    // aria-pressed cambia antes que la grilla: se espera a que termine la carga para leer lo mostrado.
    await expect(page.locator('.product-grid[aria-busy="true"]')).toHaveCount(0);
    await waitForCards(page);
    const namesBefore = await productNames(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');

    await page.clock.fastForward(PAST_TTL_MS);
    mock.failWith('http500');
    await watchSkeleton(page);
    const requestsBefore = mock.requests.length;
    await toggle(page, 'M');
    await expect.poll(() => mock.requests.length).toBe(requestsBefore + 1);
    await page.waitForTimeout(SETTLE_MS);
    await expect(errorState(page)).toHaveCount(0);
    expect(await productNames(page)).toEqual(namesBefore);
    expect(await sawSkeleton(page)).toBe(false);

    // El fallo no envenenó la caché: la copia vieja sigue ahí y revalida bien cuando el back vuelve.
    mock.clearFailure();
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    await expect(cards(page)).toHaveCount(24);
  });

  test('TC-CATF-46: cambiar de filtro durante una revalidación no mezcla resultados', async ({ page }) => {
    await page.clock.install();
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    const oldPrice = await firstCardText(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');

    await page.clock.fastForward(PAST_TTL_MS);
    mock.setPriceOffset(PRICE_BUMP);
    mock.setDelay(SLOW_RESPONSE_MS);
    await toggle(page, 'M');
    await toggle(page, 'Negro');
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'true');
    await expect(cards(page).first()).toBeVisible();
    await page.waitForTimeout(SLOW_RESPONSE_MS * 2);
    expect(urlParams(page).getAll('size')).toEqual(['M']);
    expect(urlParams(page).getAll('color')).toEqual(['Negro']);
    const shown = await productNames(page);

    // Lo mostrado es exactamente lo que devuelve M + Negro pedido en limpio.
    await page.reload();
    await waitForCards(page);
    expect(await productNames(page)).toEqual(shown);

    // La revalidación obsoleta de "solo M" quedó guardada bajo su propia clave: vuelve fresca y con el dato nuevo.
    await toggle(page, 'Negro');
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'false');
    await expect(cards(page).first()).toBeVisible();
    expect(await firstCardText(page)).not.toBe(oldPrice);
  });

  test('TC-CATF-47: las opciones de talle/color no se pierden ni se piden de nuevo al cambiar talle o color', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    for (const name of ['S', 'M', 'L', 'Negro', 'Blanco', 'Rojo']) await expect(chip(page, name)).toHaveCount(1);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await toggle(page, 'Negro');
    await expect(chip(page, 'Negro')).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['S', 'L', 'Blanco', 'Rojo']) await expect(chip(page, name)).toHaveCount(1);
    // Una request por combinación nueva (base, M, M+Negro) y ninguna extra para las opciones.
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(3);
    expect(mock.requests.every((query) => query.includes('offset=0'))).toBe(true);
  });

  test('TC-CATF-48: "Reintentar" tras un error pide a la red y deja el resto de la caché a revalidar', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    // La primera página de cada consulta se reintenta sola INITIAL_ATTEMPTS veces antes de mostrar el error.
    mock.failWith('http500', { times: INITIAL_ATTEMPTS });
    await toggle(page, 'M');
    await expect(errorState(page)).toBeVisible();
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(1 + INITIAL_ATTEMPTS);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await waitForCards(page);
    await expect(errorState(page)).toHaveCount(0);
    expect(mock.requests).toHaveLength(2 + INITIAL_ATTEMPTS);
    expect(mock.requests[1 + INITIAL_ATTEMPTS]).toBe(mock.requests[1]);

    // Tras el reintento todo lo anterior queda vencido: la base se muestra al instante y revalida.
    await watchSkeleton(page);
    await toggle(page, 'M');
    await expect(cards(page).first()).toBeVisible();
    await expect.poll(() => mock.requests.length).toBe(3 + INITIAL_ATTEMPTS);
    expect(await sawSkeleton(page)).toBe(false);
  });

  test('TC-CATF-49: "Ver más" se cachea por clave y no se mezcla entre filtros', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(cards(page)).toHaveCount(45);
    expect(mock.requests).toHaveLength(2);

    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    const filtered = await productNames(page);
    await toggle(page, 'M');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    await expect(cards(page)).toHaveCount(24);
    // La segunda página del listado base sale de la caché y es la del listado base, no la de "M".
    await page.getByRole('button', { name: 'Ver más' }).click();
    await expect(cards(page)).toHaveCount(45);
    expect(await settledRequestCount(page, () => mock.requests.length, SETTLE_MS)).toBe(3);
    const all = await productNames(page);
    expect(new Set(all).size).toBe(all.length);
    expect(filtered.length).toBeLessThan(all.length);
  });
});

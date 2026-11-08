import { test, expect, type Page } from '@playwright/test';
import { installCatalogMock } from './helpers/catalogMock';
import { cards, DESKTOP, settledRequestCount, waitForCards } from './helpers/catalogUi';

// Sincronización entre pestañas por BroadcastChannel (TC-CATF-61 a 64) con endpoint simulado.
// Requiere Vite en http://localhost:5173 recién iniciado (tras un HMR, el import dinámico de los módulos crea una
// segunda instancia y el "sin eco" se contamina). Dos páginas del mismo contexto comparten el canal.

const SETTLE_MS = 800;
const PROPAGATION_BUDGET_MS = 1000;
const BASE_URL = '/products?category=Remeras';
const CATALOG_MODULE = '/src/services/catalogService.ts';
const PRODUCT_MODULE = '/src/services/productService.ts';
const PRODUCT_ID = 'rem-1';
// El mock responde 401 al refresh de sesión; el navegador lo loguea como error de recurso.
const MOCKED_REFRESH_401 = 'status of 401';

/** Lo que haría productService tras un guardado confirmado, sin necesitar un admin logueado. */
const announceFrom = (page: Page) =>
  page.evaluate(`import("${CATALOG_MODULE}").then((m) => m.announceCatalogChanged())`);

const mockProductUpdate = (page: Page, status: number) =>
  page.route(`**/api/products/${PRODUCT_ID}`, (route) => route.fulfill({
    status, contentType: 'application/json', body: JSON.stringify({ success: status < 400, message: 'x' }),
  }));

const updateFrom = (page: Page) =>
  page.evaluate(`import("${PRODUCT_MODULE}").then((m) => m.updateProduct("${PRODUCT_ID}", { name: "Nuevo" }, "token").then(() => "ok", () => "error"))`);

/** Fuerza el estado de visibilidad de la pestaña (en headless todas figuran visibles). */
const forceVisibility = (page: Page) =>
  page.addInitScript(() => {
    const state = { value: 'visible' };
    (window as unknown as { __setVisibility: (v: string) => void }).__setVisibility = (v) => {
      state.value = v;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state.value });
  });

const setVisibility = (page: Page, value: 'visible' | 'hidden') =>
  page.evaluate((v) => (window as unknown as { __setVisibility: (x: string) => void }).__setVisibility(v), value);

const openTwoTabs = async (context: Parameters<Parameters<typeof test>[2]>[0]['context'], hiddenSecond = false) => {
  const first = await context.newPage();
  const second = await context.newPage();
  if (hiddenSecond) await forceVisibility(second);
  const firstMock = await installCatalogMock(first);
  const secondMock = await installCatalogMock(second);
  await first.goto(BASE_URL);
  await second.goto(BASE_URL);
  await waitForCards(first);
  await waitForCards(second);
  return { first, second, firstMock, secondMock };
};

test.describe('sincronización entre pestañas', () => {
  test.use({ viewport: DESKTOP });

  test('TC-CATF-61: una mutación en A actualiza B en menos de 1 s y A no se reinvalida a sí misma (sin eco)', async ({ context }) => {
    const { first, second, firstMock, secondMock } = await openTwoTabs(context);
    const before = { first: firstMock.requests.length, second: secondMock.requests.length };
    secondMock.setPriceOffset(500);

    const startedAt = Date.now();
    await announceFrom(first);
    await expect.poll(() => secondMock.requests.length, { timeout: PROPAGATION_BUDGET_MS }).toBe(before.second + 1);
    expect(Date.now() - startedAt).toBeLessThan(PROPAGATION_BUDGET_MS + SETTLE_MS);

    expect(await settledRequestCount(first, () => firstMock.requests.length, SETTLE_MS)).toBe(before.first);
    expect(secondMock.requests.length).toBe(before.second + 1);
    await expect(cards(second)).toHaveCount(24);
  });

  test('TC-CATF-62: una pestaña oculta solo se marca vencida y se actualiza al volver a verla', async ({ context }) => {
    const { first, second, secondMock } = await openTwoTabs(context, true);
    await setVisibility(second, 'hidden');
    const before = secondMock.requests.length;

    await announceFrom(first);
    expect(await settledRequestCount(second, () => secondMock.requests.length, SETTLE_MS)).toBe(before);

    await setVisibility(second, 'visible');
    await expect.poll(() => secondMock.requests.length).toBe(before + 1);
    await expect(cards(second)).toHaveCount(24);
  });

  test('TC-CATF-63: updateProduct confirmado avisa a las demás pestañas; uno rechazado por el backend, no', async ({ context }) => {
    const { first, secondMock, second } = await openTwoTabs(context);
    const before = secondMock.requests.length;

    await mockProductUpdate(first, 500);
    expect(await updateFrom(first)).toBe('error');
    expect(await settledRequestCount(second, () => secondMock.requests.length, SETTLE_MS)).toBe(before);

    await first.unroute(`**/api/products/${PRODUCT_ID}`);
    await mockProductUpdate(first, 200);
    expect(await updateFrom(first)).toBe('ok');
    await expect.poll(() => secondMock.requests.length, { timeout: PROPAGATION_BUDGET_MS }).toBe(before + 1);
  });

  test('TC-CATF-64: sin BroadcastChannel el catálogo funciona y no hay errores de consola', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes(MOCKED_REFRESH_401)) errors.push(message.text()); });
    await page.addInitScript(() => { delete (window as unknown as { BroadcastChannel?: unknown }).BroadcastChannel; });
    await installCatalogMock(page);
    await page.goto(BASE_URL);
    await waitForCards(page);
    expect(await page.evaluate('typeof BroadcastChannel')).toBe('undefined');
    await announceFrom(page);
    await expect(cards(page)).toHaveCount(24);
    expect(errors).toEqual([]);
  });
});

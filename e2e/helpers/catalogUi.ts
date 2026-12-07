import { expect, type Page } from '@playwright/test';
import { installCatalogMock } from './catalogMock';

export const DESKTOP = { width: 1440, height: 900 };
export const MOBILE = { width: 375, height: 667 };
export const PAGE_SIZE = 24;
// Mismo valor que DEFAULT_TIMEOUT_MS de src/utils/withTimeout.ts.
export const WITHTIMEOUT_MS = 8000;
// Mismo valor que MAX_INITIAL_ATTEMPTS de useCatalogProducts: la primera carga se reintenta sola (backend dormido).
export const INITIAL_ATTEMPTS = 3;

export const urlParams = (page: Page) => new URL(page.url()).searchParams;
export const cards = (page: Page) => page.locator('.product-grid .product-card');
export const activeChips = (page: Page) => page.getByRole('group', { name: 'Filtros activos' });
// includeHidden: en desktop los chips viven en desplegables cerrados (visibility: hidden) y igual tienen estado.
export const chip = (page: Page, name: string) => page.getByRole('button', { name, exact: true, includeHidden: true });

/** Deja el chip a la vista: en desktop abre el desplegable ("Talle" / "Color") que lo contiene si está cerrado. */
export const revealChip = async (page: Page, name: string) => {
  const target = chip(page, name);
  await expect(target).toHaveCount(1);
  const panel = page.locator('.catalog-dropdown__panel').filter({ has: target });
  if ((await panel.count()) > 0 && (await panel.getAttribute('data-open')) !== 'true') {
    await page.locator('.catalog-dropdown').filter({ has: target }).locator('.catalog-dropdown__trigger').click();
  }
  await expect(target).toBeVisible();
  return target;
};

export const pickChip = async (page: Page, name: string) => {
  await (await revealChip(page, name)).click();
};
// El loader global también usa role=status: se apunta al aviso de resultados.
export const announcer = (page: Page) => page.locator('p.sr-only[role="status"]');
export const errorState = (page: Page) =>
  page.getByText('No pudimos cargar los productos. Revisá tu conexión y reintentá.');

export const settledRequestCount = async (page: Page, count: () => number, settleMs = 1500) => {
  await page.waitForTimeout(settleMs);
  return count();
};

export const openCatalog = async (page: Page, path: string, options?: Parameters<typeof installCatalogMock>[1]) => {
  const mock = await installCatalogMock(page, options);
  await page.goto(path);
  return mock;
};

export const waitForCards = async (page: Page) => {
  await expect(cards(page).first()).toBeVisible();
};

export const productNames = (page: Page) => cards(page).evaluateAll((nodes) => nodes.map((n) => n.textContent ?? ''));

/** Navegación del router sin recargar la página (conserva las cachés en memoria del módulo). */
export const spaNavigate = (page: Page, path: string) =>
  page.evaluate((target) => {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

/** Registra si alguna vez apareció el skeleton desde que se llama (un parpadeo de un frame también cuenta). */
export const watchSkeleton = async (page: Page) => {
  await page.evaluate(() => {
    const flags = window as unknown as { __sawSkeleton: boolean };
    flags.__sawSkeleton = false;
    new MutationObserver(() => {
      if (document.querySelector('.product-grid[aria-busy="true"]')) flags.__sawSkeleton = true;
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  });
};
export const sawSkeleton = (page: Page) => page.evaluate(() => (window as unknown as { __sawSkeleton: boolean }).__sawSkeleton);

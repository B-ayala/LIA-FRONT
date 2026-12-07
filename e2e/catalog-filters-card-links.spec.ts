import { test, expect } from '@playwright/test';
import { cards, DESKTOP, MOBILE, openCatalog, waitForCards } from './helpers/catalogUi';

// Las cards del catálogo son enlaces reales: clic medio / Ctrl+clic abren pestaña nueva y los
// buscadores pueden seguir el href. Requiere Vite en http://localhost:5173 (catálogo simulado).

const PRODUCT_PATH = /^\/product\/[^/?]+/;

test.describe('Cards del catálogo como enlaces', () => {
  test('imagen y "Leer más" son <a href> al detalle; solo "Leer más" entra en el tabulado', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openCatalog(page, '/products');
    await waitForCards(page);

    const first = cards(page).first();
    const imageLink = first.locator('a.product-card__image-container');
    const readMore = first.getByRole('link', { name: /^Leer más sobre / });

    await expect(imageLink).toHaveAttribute('href', PRODUCT_PATH);
    await expect(imageLink).toHaveAttribute('tabindex', '-1');
    await expect(readMore).toHaveAttribute('href', PRODUCT_PATH);
    expect(await imageLink.getAttribute('href')).toBe(await readMore.getAttribute('href'));
  });

  test('Ctrl+clic en "Leer más" abre otra pestaña y no navega la actual', async ({ page, context }) => {
    await page.setViewportSize(DESKTOP);
    await openCatalog(page, '/products');
    await waitForCards(page);

    const popupPromise = context.waitForEvent('page');
    await cards(page).first().getByRole('link', { name: /^Leer más sobre / }).click({ modifiers: ['ControlOrMeta'] });
    const popup = await popupPromise;
    // La pestaña nace en about:blank: se espera a que reciba la navegación.
    await popup.waitForURL((url) => PRODUCT_PATH.test(url.pathname));

    expect(new URL(popup.url()).pathname).toMatch(PRODUCT_PATH);
    expect(new URL(page.url()).pathname).toBe('/products');
    await popup.close();
  });

  test('clic simple en la imagen (desktop) navega al detalle dentro de la SPA', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openCatalog(page, '/products');
    await waitForCards(page);

    const href = await cards(page).first().locator('a.product-card__image-container').getAttribute('href');
    await cards(page).first().locator('a.product-card__image-container').click();
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === href);
  });

  test('"Leer más" mantiene estilo de botón (sin subrayado, texto centrado)', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await openCatalog(page, '/products');
    await waitForCards(page);

    const style = await cards(page).first().locator('.product-card__button').evaluate((el) => {
      const s = getComputedStyle(el);
      return { decoration: s.textDecorationLine, align: s.textAlign };
    });
    expect(style).toEqual({ decoration: 'none', align: 'center' });
  });
});

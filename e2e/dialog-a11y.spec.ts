/**
 * N-009 (auditoría 2026-12-05): los modales hechos a mano se usan con teclado. Se prueba con el modal
 * de variantes por unidad del detalle de producto (comprar 2 unidades de un producto con talle y color),
 * que comparte el hook `useDialogA11y` con el selector de Cloudinary, el administrador de imágenes y
 * los diálogos de categorías.
 *
 * Pre-condición: servidor de dev en http://localhost:5173. Supabase y el backend se simulan con
 * page.route(): no se lee ni se escribe la base real.
 */

import { test, expect, type Page, type Route } from '@playwright/test';

const PRODUCT = {
  id: 'a11y-1', name: 'Remera Accesible', price: 1000, original_price: 1000, transfer_price: null, category: 'Remeras',
  stock: 10, images: [], image_url: '', discount: 0, condition: 'nuevo', free_shipping: false, status: 'active',
  description: 'Remera de prueba', variants: [
    { name: 'Talle', options: ['S', 'M'] },
    { name: 'Color', options: ['Negro|#000000', 'Blanco|#ffffff'] },
  ],
};

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const mockStore = async (page: Page) => {
  await page.route('**/api/auth/refresh', (route) => json(route, 401, { success: false, code: 'NO_SESSION' }));
  await page.route('**/rest/v1/**', (route) => {
    const url = route.request().url();
    if (url.includes('/productos')) {
      const wantsObject = (route.request().headers().accept ?? '').includes('vnd.pgrst.object');
      return json(route, 200, wantsObject ? PRODUCT : [PRODUCT]);
    }
    if (url.includes('key=eq.welcomeModal')) return json(route, 200, [{ value: { enabled: false, heading: 'x', lines: ['x'] }, updated_at: null }]);
    return json(route, 200, []);
  });
};

const openVariantDialog = async (page: Page) => {
  await mockStore(page);
  await page.goto(`/product/${PRODUCT.id}`);
  await expect(page.getByRole('heading', { name: PRODUCT.name })).toBeVisible();
  await page.getByRole('button', { name: 'S', exact: true }).click();
  await page.getByRole('button', { name: 'Negro' }).first().click();
  await page.getByRole('button', { name: /aumentar|sumar|\+/i }).first().click();
  const buy = page.getByRole('button', { name: /comprar/i }).first();
  // Como lo haría alguien con teclado (además, Safari no le da foco a un botón al hacerle clic).
  await buy.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Selección de variantes' });
  await expect(dialog).toBeVisible();
  return { dialog, buy };
};

test.describe('Modales accesibles con teclado (N-009)', () => {
  test('el modal es un diálogo con nombre, recibe el foco y el ✕ tiene nombre', async ({ page }) => {
    const { dialog } = await openVariantDialog(page);
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeFocused();
  });

  test('Tab y Shift+Tab no salen del diálogo', async ({ page }) => {
    const { dialog } = await openVariantDialog(page);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
  });

  test('Escape cierra y el foco vuelve al botón que lo abrió', async ({ page }) => {
    const { dialog, buy } = await openVariantDialog(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(buy).toBeFocused();
  });
});

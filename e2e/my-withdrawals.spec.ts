/**
 * Arrepentimientos en "Mis compras": no se mezclan con la lista de compras. Si el usuario pidió alguno
 * aparece un botón que abre su propia vista (código + estado) y la compra vinculada lleva el aviso.
 * Si el endpoint falla, las compras siguen visibles.
 *
 * Pre-condición: servidor de dev corriendo en http://localhost:5173 y viewport de escritorio
 * (el menú de perfil se abre desde el header). Backend y Supabase simulados con page.route().
 */

import { test, expect, type Page, type Route } from '@playwright/test';

const USER = { id: '22222222-2222-4222-8222-222222222222', name: 'Cliente Prueba', email: 'buyer@example.test', role: 'user' };
const VENTA_ID = '33333333-3333-4333-8333-333333333333';
const PURCHASE = {
  id: VENTA_ID, order_number: 1001, product_id: null, product_name: 'Campera Test', product_image: null,
  quantity: 1, unit_price: 50000, total_price: 50000, units_config: null, payment_method: 'mercadopago',
  payment_status: 'aprobado', shipping_method: 'correo', dispatch_status: 'preparando', created_at: '2026-12-01T12:00:00Z',
};
const WITHDRAWAL = {
  id: '44444444-4444-4444-8444-444444444444', code: 'ARR-2026-0007', status: 'en_gestion', order_number: 1001,
  created_at: '2026-12-02T12:00:00Z', resolved_at: null,
  purchases: [{ id: VENTA_ID, order_number: 1001, product_name: 'Campera Test', total_price: 50000 }],
};

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const mockSession = async (page: Page) => {
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user: USER, accessToken: 'tok', expiresIn: 3600 } }));
  await page.route('**/api/terms/status', (route) =>
    fulfillJson(route, 200, { success: true, currentVersion: '2026-10-28', accepted: true }));
  await page.route('**/api/orders/user*', (route) => fulfillJson(route, 200, { success: true, orders: [PURCHASE], total: 1 }));
  await page.addInitScript(() => localStorage.removeItem('lia:auth-no-session'));
};

const openMyPurchases = async (page: Page) => {
  await page.goto('/');
  await page.getByTitle(`Perfil de ${USER.name}`).click();
  await page.getByRole('button', { name: 'Mis compras' }).click();
  await expect(page.getByText('Campera Test').first()).toBeVisible();
};

test.describe('Arrepentimientos en Mis compras', () => {
  test.skip(({ isMobile }) => isMobile, 'El menú de perfil del header es de escritorio');

  test('con un arrepentimiento: botón aparte que abre su vista, y aviso en la compra', async ({ page }) => {
    await mockSession(page);
    await page.route('**/api/withdrawals/mine', (route) => fulfillJson(route, 200, { success: true, data: [WITHDRAWAL] }));
    await openMyPurchases(page);

    // En la lista de compras no se muestra la tarjeta del arrepentimiento, solo el acceso y el aviso.
    await expect(page.getByRole('region', { name: 'Mis arrepentimientos' })).toHaveCount(0);
    await expect(page.getByText('Arrepentimiento ARR-2026-0007')).toBeVisible();

    await page.getByRole('button', { name: /ver mi arrepentimiento/i }).click();
    const section = page.getByRole('region', { name: 'Mis arrepentimientos' });
    await expect(section).toBeVisible();
    await expect(section.getByText('ARR-2026-0007')).toBeVisible();
    await expect(section.getByText('En gestión')).toBeVisible();
    await expect(section.getByText('Pedido #1001 · Campera Test')).toBeVisible();
    await expect(page.getByText('1 compra', { exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Volver a mis compras' }).click();
    await expect(page.getByText('1 compra', { exact: true })).toBeVisible();
    await expect(section).toHaveCount(0);
  });

  test('sin arrepentimientos (o el admin los eliminó): no aparece el botón', async ({ page }) => {
    await mockSession(page);
    await page.route('**/api/withdrawals/mine', (route) => fulfillJson(route, 200, { success: true, data: [] }));
    await openMyPurchases(page);

    await expect(page.getByRole('button', { name: /ver mis? arrepentimientos?/i })).toHaveCount(0);
    await expect(page.getByText(/Arrepentimiento ARR-/)).toHaveCount(0);
  });

  test('si el endpoint falla: las compras se siguen viendo, sin sección', async ({ page }) => {
    await mockSession(page);
    await page.route('**/api/withdrawals/mine', (route) => fulfillJson(route, 500, { message: 'boom' }));
    await openMyPurchases(page);

    await expect(page.getByRole('button', { name: /ver mis? arrepentimientos?/i })).toHaveCount(0);
    await expect(page.getByText('1 compra', { exact: true })).toBeVisible();
  });
});

/**
 * Pedido por transferencia ya creado: el panel "Pedido creado" (alias, monto, "Abrir WhatsApp")
 * reemplaza al botón de pago para que no se cree otra venta igual. Tiene que sobrevivir a una
 * recarga de la pestaña, y solo para la misma cuenta y el mismo carrito.
 *
 * Pre-condición: servidor de dev corriendo en http://localhost:5173.
 * El backend y Supabase se simulan con page.route(): no se escribe nada en la base real.
 */

import { test, expect, type Page, type Route } from '@playwright/test';

const USER = { id: '22222222-2222-4222-8222-222222222222', name: 'Cliente Prueba', email: 'buyer@example.test', role: 'user' };
const PRODUCT = {
  id: 'p1', name: 'Sandalia Test', price: 50000, transferPrice: null,
  image: 'x.jpg', images: ['x.jpg'], stock: 5, variants: [],
};
const PRODUCT_ROW = {
  id: 'p1', name: 'Sandalia Test', price: 50000, original_price: null, transfer_price: null,
  image_url: 'x.jpg', images: ['x.jpg'], discount: null, stock: 5, hover_image_enabled: true, variants: null,
};
const ORDER_ID = '3f2b8c1e-9d4a-4b7e-8f00-0000000000aa';
const STORAGE_KEY = 'checkout_transfer_created';

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Sesión, precios y carrito simulados; devuelve cuántas ventas por transferencia se pidieron. */
const setUp = async (page: Page) => {
  const transfers = { count: 0 };
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user: USER, accessToken: 'tok', expiresIn: 3600 } }));
  await page.route('**/api/terms/status', (route) =>
    fulfillJson(route, 200, { success: true, currentVersion: '2026-10-28', accepted: true }));
  await page.route('**/rest/v1/productos*', (route) => fulfillJson(route, 200, [PRODUCT_ROW]));
  await page.route('**/api/orders/transfer', (route) => {
    transfers.count += 1;
    return fulfillJson(route, 201, { success: true, order_ids: [ORDER_ID], order_number: 1001 });
  });
  await page.context().route('https://wa.me/**', (route) => route.abort());
  await page.addInitScript((product) => {
    localStorage.removeItem('lia:auth-no-session');
    localStorage.setItem('damiana-bella-cart', JSON.stringify({
      state: { items: [{ product, quantity: 1, unitVariants: [{}] }], item: null }, version: 0, savedAt: Date.now(),
    }));
  }, PRODUCT);
  return transfers;
};

const createTransfer = async (page: Page) => {
  await page.goto('/checkout');
  await page.getByRole('button', { name: /continuar para el pago/i }).click();
  await expect(page.getByRole('heading', { name: 'Pago' })).toBeVisible();
  await page.getByText('Transferencia por alias').click();
  await page.locator('.checkout-step__actions button').first().click();
  await expect(page.getByText('Pedido creado')).toBeVisible();
};

const readStored = (page: Page) => page.evaluate((key) => sessionStorage.getItem(key), STORAGE_KEY);

test.describe('Pedido por transferencia creado: sobrevive a la recarga', () => {
  test('al recargar vuelve el panel con alias y monto, sin botón para crear otra venta', async ({ page }) => {
    const transfers = await setUp(page);
    await createTransfer(page);

    await page.reload();
    await expect(page.getByText('Pedido creado')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pago' })).toBeVisible();
    await expect(page.locator('.checkout-step__created').getByText('Liazapatos', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir WhatsApp' })).toBeVisible();
    await expect(page.getByRole('button', { name: /continuar al pago|confirmar pedido|enviar pedido/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Modificar' })).toBeDisabled();
    expect(transfers.count).toBe(1);
  });

  test('entrando de nuevo al checkout sin el paso en la URL también muestra el panel', async ({ page }) => {
    await setUp(page);
    await createTransfer(page);

    await page.goto('/checkout');
    await expect(page.getByText('Pedido creado')).toBeVisible();
  });

  test('"Volver a la tienda" lo olvida y vacía el carrito', async ({ page }) => {
    await setUp(page);
    await createTransfer(page);

    await page.getByRole('button', { name: 'Volver a la tienda' }).click();
    await expect(page).toHaveURL(/\/products/);
    expect(await readStored(page)).toBeNull();
  });

  test('el pedido guardado por otra cuenta en la misma pestaña no se muestra', async ({ page }) => {
    await setUp(page);
    await page.addInitScript(([key, orderId]) => {
      sessionStorage.setItem(key, JSON.stringify({
        ownerEmail: 'otra@example.test',
        itemsFingerprint: JSON.stringify([['p1', 1, [{}]]]),
        orderIds: [orderId], amount: 50000, whatsappUrl: 'https://wa.me/5491100000000?text=x', savedAt: Date.now(),
      }));
    }, [STORAGE_KEY, ORDER_ID]);

    await page.goto('/checkout');
    await expect(page.getByRole('button', { name: /continuar para el pago/i })).toBeVisible();
    await expect(page.getByText('Pedido creado')).toHaveCount(0);
  });

  test('con otro carrito (otra cantidad) no se muestra', async ({ page }) => {
    await setUp(page);
    await page.addInitScript(([key, orderId]) => {
      sessionStorage.setItem(key, JSON.stringify({
        ownerEmail: 'buyer@example.test',
        itemsFingerprint: JSON.stringify([['p1', 2, [{}, {}]]]),
        orderIds: [orderId], amount: 100000, whatsappUrl: 'https://wa.me/5491100000000?text=x', savedAt: Date.now(),
      }));
    }, [STORAGE_KEY, ORDER_ID]);

    await page.goto('/checkout');
    await expect(page.getByText('Pedido creado')).toHaveCount(0);
  });

  test('pasado el plazo de la reserva (5 h) no se muestra', async ({ page }) => {
    await setUp(page);
    await page.addInitScript(([key, orderId]) => {
      sessionStorage.setItem(key, JSON.stringify({
        ownerEmail: 'buyer@example.test',
        itemsFingerprint: JSON.stringify([['p1', 1, [{}]]]),
        orderIds: [orderId], amount: 50000, whatsappUrl: 'https://wa.me/5491100000000?text=x',
        savedAt: Date.now() - 5 * 60 * 60 * 1000 - 1000,
      }));
    }, [STORAGE_KEY, ORDER_ID]);

    await page.goto('/checkout');
    await expect(page.getByText('Pedido creado')).toHaveCount(0);
  });
});

/**
 * N-001 (auditoría 2026-12-05): al volver de Mercado Pago sin pagar, /checkout/result pide liberar
 * la reserva con los ids de venta GUARDADOS y manda la `external_reference` de MP (uuid de la compra)
 * solo como referencia aparte. Si el backend no encuentra ventas responde `not_found` y la pantalla
 * nunca dice que liberó algo.
 *
 * Pre-condición: servidor de dev corriendo en http://localhost:5173. En dev, StrictMode monta el
 * efecto dos veces y puede salir más de un pedido: se valida el cuerpo de cada uno, no la cantidad.
 * El backend se simula con page.route(): no se escribe nada en la base real.
 */

import { test, expect, type Page, type Route } from '@playwright/test';

const USER = { id: '22222222-2222-4222-8222-222222222222', name: 'Cliente Prueba', email: 'buyer@example.test', role: 'user' };
const ORDER_IDS = ['3f2b8c1e-9d4a-4b7e-8f00-000000000001', '3f2b8c1e-9d4a-4b7e-8f00-000000000002'];
// Lo que MP pone en external_reference: el purchaseId (uuid de compra), no ids de venta.
const PURCHASE_REF = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const mockSession = async (page: Page) => {
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user: USER, accessToken: 'tok', expiresIn: 3600 } }));
  await page.route('**/api/terms/status', (route) =>
    fulfillJson(route, 200, { success: true, currentVersion: '2026-10-28', accepted: true }));
  await page.addInitScript(() => localStorage.removeItem('lia:auth-no-session'));
};

const seedPendingPurchase = async (page: Page, orderIds: string[]) => {
  await page.addInitScript(({ ids, email }) => {
    sessionStorage.setItem('mp_order_ids', JSON.stringify(ids));
    sessionStorage.setItem('mp_owner', email);
    sessionStorage.setItem('mp_deadline', String(Date.now() + 10 * 60_000));
  }, { ids: orderIds, email: USER.email });
};

const captureCancel = async (page: Page, outcome: string) => {
  const bodies: Array<Record<string, unknown>> = [];
  await page.route('**/api/orders/mp-cancel', (route) => {
    bodies.push(JSON.parse(route.request().postData() ?? '{}'));
    return fulfillJson(route, 200, { success: true, outcome });
  });
  return bodies;
};

const openRejectedResult = (page: Page) =>
  page.goto(`/checkout/result?collection_status=rejected&status=rejected&external_reference=${PURCHASE_REF}&payment_id=null`);

test.describe('Resultado de MP rechazado: liberar la reserva (N-001)', () => {
  test('manda los ids guardados y la referencia de MP por separado; libera de verdad', async ({ page }) => {
    await mockSession(page);
    await seedPendingPurchase(page, ORDER_IDS);
    const bodies = await captureCancel(page, 'released');

    await openRejectedResult(page);
    await expect(page.getByRole('heading', { name: 'El pago no se pudo completar' })).toBeVisible();
    await expect.poll(() => bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect(body).toEqual({ orderIds: ORDER_IDS, purchaseRef: PURCHASE_REF });
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('mp_order_ids'))).toBeNull();
  });

  test('sin nada guardado en la pestaña igual pide liberar por la referencia de la compra', async ({ page }) => {
    await mockSession(page);
    const bodies = await captureCancel(page, 'released');

    await openRejectedResult(page);
    await expect.poll(() => bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect(body).toEqual({ orderIds: [], purchaseRef: PURCHASE_REF });
  });

  test('si el backend no encuentra ventas (not_found) no dice que liberó la reserva', async ({ page }) => {
    await mockSession(page);
    await seedPendingPurchase(page, ORDER_IDS);
    await captureCancel(page, 'not_found');

    await openRejectedResult(page);
    await expect(page.getByText(/no encontramos una reserva activa/i)).toBeVisible();
    await expect(page.getByText(/liberamos tu reserva/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /reintentar/i })).toHaveCount(0);
  });
});

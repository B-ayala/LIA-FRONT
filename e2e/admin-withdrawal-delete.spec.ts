/**
 * Admin → Arrepentimientos: eliminar una solicitud con el tachito, previa confirmación.
 *
 * Pre-condición: servidor de dev corriendo en http://localhost:5173.
 * El backend se simula con page.route(): no se escribe nada en la base real.
 */

import { test, expect, type Page, type Route } from '@playwright/test';

const ADMIN = { id: '11111111-1111-4111-8111-111111111111', name: 'Admin', email: 'admin@example.test', role: 'admin' };
const WITHDRAWAL = {
  id: '44444444-4444-4444-8444-444444444444', code: 'ARR-2026-0002', name: 'Marlene', email: 'cliente@example.test',
  description: 'No me quedó bien', order_number: null, purchase_date: null, purchase_amount: null,
  status: 'recibida', needs_review: true, admin_note: null, created_at: '2026-12-08T14:11:00Z', resolved_at: null,
  purchases: [],
};

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const mockAdmin = async (page: Page) => {
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user: ADMIN, accessToken: 'tok', expiresIn: 3600 } }));
  await page.addInitScript(() => localStorage.removeItem('lia:auth-no-session'));
};

/** Simula el backend: la lista deja de traer la solicitud una vez eliminada. */
const mockWithdrawals = async (page: Page, deleteStatus = 200) => {
  const state = { deleted: false, deleteCalls: 0 };
  await page.route('**/api/withdrawals**', (route) => {
    const method = route.request().method();
    if (method === 'DELETE') {
      state.deleteCalls += 1;
      if (deleteStatus === 200) state.deleted = true;
      return deleteStatus === 200
        ? fulfillJson(route, 200, { success: true })
        : fulfillJson(route, deleteStatus, { message: 'No pudimos completar la operación. Reintentá en unos segundos.' });
    }
    const rows = state.deleted ? [] : [WITHDRAWAL];
    return fulfillJson(route, 200, { success: true, data: rows, total: rows.length });
  });
  return state;
};

const openCard = async (page: Page) => {
  await page.goto('/admin/arrepentimientos');
  await expect(page.getByRole('heading', { name: 'ARR-2026-0002' })).toBeVisible();
};

test.describe('Admin: eliminar arrepentimiento', () => {
  test('pide confirmación; al cancelar no elimina nada', async ({ page }) => {
    await mockAdmin(page);
    const state = await mockWithdrawals(page);
    await openCard(page);

    await page.getByRole('button', { name: 'Eliminar la solicitud ARR-2026-0002' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('¿Eliminar la solicitud ARR-2026-0002?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancelar' }).click();

    await expect(page.getByRole('heading', { name: 'ARR-2026-0002' })).toBeVisible();
    expect(state.deleteCalls).toBe(0);
  });

  test('al confirmar, la solicitud desaparece del panel', async ({ page }) => {
    await mockAdmin(page);
    const state = await mockWithdrawals(page);
    await openCard(page);

    await page.getByRole('button', { name: 'Eliminar la solicitud ARR-2026-0002' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();

    await expect(page.getByText('Todavía no hay solicitudes')).toBeVisible();
    expect(state.deleteCalls).toBe(1);
  });

  test('si el backend falla, la tarjeta queda y muestra el error', async ({ page }) => {
    await mockAdmin(page);
    await mockWithdrawals(page, 500);
    await openCard(page);

    await page.getByRole('button', { name: 'Eliminar la solicitud ARR-2026-0002' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();

    await expect(page.getByText(/No pudimos completar la operación/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'ARR-2026-0002' })).toBeVisible();
  });
});

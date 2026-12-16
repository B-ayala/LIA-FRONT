/**
 * Asistente del panel: la consulta "Envíos a coordinar" separa las ventas con entrega a coordinar
 * de los retiros en local y deja escribirle al comprador por WhatsApp.
 *
 * Pre-condición: servidor de dev corriendo en http://localhost:5173.
 * El backend y Supabase se simulan con page.route(): no se escribe nada en la base real.
 */

import { test, expect, type Route } from '@playwright/test';
import { skipBrandSplash } from './helpers/brandSplash';

const ADMIN = { id: '11111111-1111-4111-8111-111111111111', name: 'Admin', email: 'admin@example.test', role: 'admin' };

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const insight = (id: string, rows: Array<Record<string, unknown>>, rowAction: Record<string, unknown>) => ({
  success: true,
  insight: {
    id, title: id === 'deliveries-to-coordinate' ? 'Envíos a coordinar con el comprador' : 'Retiros en local por confirmar',
    generatedAt: '2026-12-08T12:00:00Z', severity: rows.length ? 'warning' : 'ok',
    metrics: [{ label: 'Por despachar', value: rows.length, format: 'number' }],
    table: {
      columns: [
        { key: 'product_name', label: 'Producto', format: 'text' },
        { key: 'delivery_locality', label: 'Localidad', format: 'text' },
        { key: 'delivery_phone', label: 'WhatsApp', format: 'text' },
      ],
      rows, rowAction,
    },
    actions: [], emptyText: 'Nada pendiente.',
  },
});

test('Envíos a coordinar: lista las ventas a coordinar con localidad y link de WhatsApp al comprador', async ({ page }) => {
  await skipBrandSplash(page);
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user: ADMIN, accessToken: 'tok', expiresIn: 3600 } }));
  await page.addInitScript(() => localStorage.removeItem('lia:auth-no-session'));
  await page.route('**/api/admin/insights/pickups-to-confirm', (route) =>
    fulfillJson(route, 200, insight('pickups-to-confirm', [], { kind: 'contact-email', label: 'Contactar', emailKey: 'buyer_email' })));
  await page.route('**/api/admin/insights/deliveries-to-coordinate', (route) =>
    fulfillJson(route, 200, insight('deliveries-to-coordinate', [{
      id: 'v1', product_name: 'Sandalia Test', delivery_locality: 'Ramos Mejía', delivery_phone: '11 2345-6789',
    }], { kind: 'contact-whatsapp', label: 'Escribir por WhatsApp', phoneKey: 'delivery_phone' })));

  await page.goto('/admin');
  await page.getByRole('button', { name: 'Abrir asistente' }).click();
  await page.getByRole('button', { name: /^Envíos a coordinar Pagados/ }).click();

  await expect(page.getByRole('heading', { name: 'Envíos a coordinar con el comprador' })).toBeVisible();
  await expect(page.getByText('Ramos Mejía')).toBeVisible();
  const whatsapp = page.getByRole('link', { name: 'Escribir por WhatsApp' });
  await expect(whatsapp).toHaveAttribute('href', 'https://wa.me/5491123456789');
  await expect(whatsapp).toHaveAttribute('target', '_blank');
  await expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
});

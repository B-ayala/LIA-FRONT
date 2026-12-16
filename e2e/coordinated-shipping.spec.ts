/**
 * Entrega "Coordinar con el vendedor": el comprador deja WhatsApp y localidad (dirección y
 * aclaraciones opcionales), el envío figura "A coordinar" (no suma al total) y los datos viajan
 * en el pedido y en el mensaje de WhatsApp.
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

const fulfillJson = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const setUp = async (page: Page, user: Record<string, unknown> = USER) => {
  await page.route('**/api/auth/refresh', (route) =>
    fulfillJson(route, 200, { data: { user, accessToken: 'tok', expiresIn: 3600 } }));
  await page.route('**/api/terms/status', (route) =>
    fulfillJson(route, 200, { success: true, currentVersion: '2026-10-28', accepted: true }));
  await page.route('**/rest/v1/productos*', (route) => fulfillJson(route, 200, [PRODUCT_ROW]));
  await page.addInitScript((product) => {
    localStorage.removeItem('lia:auth-no-session');
    localStorage.setItem('damiana-bella-cart', JSON.stringify({
      state: { items: [{ product, quantity: 1, unitVariants: [{}] }], item: null }, version: 0, savedAt: Date.now(),
    }));
  }, PRODUCT);
};

/** Pedidos de transferencia enviados y URLs de WhatsApp abiertas. */
const captureTransfer = async (page: Page) => {
  const sent: Array<Record<string, unknown>> = [];
  const whatsapp: string[] = [];
  await page.route('**/api/orders/transfer', (route) => {
    sent.push(JSON.parse(route.request().postData() ?? '{}'));
    return fulfillJson(route, 201, { success: true, order_ids: ['o1'], order_number: 1001 });
  });
  await page.context().route('https://wa.me/**', (route) => {
    whatsapp.push(route.request().url());
    return route.abort();
  });
  return { sent, whatsapp };
};

const PURCHASE_REF = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

/** Mercado Pago simulado: la preferencia "redirige" directo a un resultado rechazado (volvió sin pagar). */
const mockMpRejected = async (page: Page) => {
  await page.route('**/api/orders/mp-preference', (route) => fulfillJson(route, 201, {
    success: true,
    order_ids: ['3f2b8c1e-9d4a-4b7e-8f00-000000000001'],
    init_point: `/checkout/result?collection_status=rejected&status=rejected&external_reference=${PURCHASE_REF}&payment_id=null`,
  }));
  await page.route('**/api/orders/mp-cancel', (route) => fulfillJson(route, 200, { success: true, outcome: 'released' }));
};

const deliveryField = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

const expectDeliveryRestored = async (page: Page) => {
  await expect(page.getByRole('radio', { name: /coordinar con el vendedor/i })).toBeChecked();
  await expect(deliveryField(page, 'WhatsApp')).toHaveValue('11 2345-6789');
  await expect(deliveryField(page, 'Localidad o barrio')).toHaveValue('Ramos Mejía');
  await expect(deliveryField(page, 'Dirección (opcional)')).toHaveValue('Av. Rivadavia 14000');
  await expect(deliveryField(page, 'Aclaraciones (opcional)')).toHaveValue('Después de las 18 hs');
};

const leaveToMpWithoutPaying = async (page: Page) => {
  await page.goto('/checkout');
  await chooseCoordinated(page);
  await fillDelivery(page);
  await continueButton(page).click();
  await expect(page.getByRole('heading', { name: 'Pago' })).toBeVisible();
  await page.locator('.checkout-step__actions button').first().click();
  await page.getByRole('button', { name: 'Ir a Mercado Pago' }).click();
  await expect(page.getByRole('heading', { name: 'El pago no se pudo completar' })).toBeVisible();
};

const continueButton = (page: Page) => page.getByRole('button', { name: /continuar para el pago/i });
const chooseCoordinated = (page: Page) => page.getByText('Coordinar con el vendedor', { exact: true }).click();

const fillDelivery = async (page: Page) => {
  await page.getByRole('textbox', { name: 'WhatsApp', exact: true }).fill('11 2345-6789');
  await page.getByRole('textbox', { name: 'Localidad o barrio', exact: true }).fill('Ramos Mejía');
  await page.getByRole('textbox', { name: 'Dirección (opcional)', exact: true }).fill('Av. Rivadavia 14000');
  await page.getByRole('textbox', { name: 'Aclaraciones (opcional)', exact: true }).fill('Después de las 18 hs');
};

const payByTransfer = async (page: Page) => {
  await continueButton(page).click();
  await expect(page.getByRole('heading', { name: 'Pago' })).toBeVisible();
  await page.getByText('Transferencia por alias').click();
  await page.locator('.checkout-step__actions button').first().click();
  await expect(page.getByText('Pedido creado')).toBeVisible();
};

test.describe('Entrega: coordinar con el vendedor', () => {
  test('ya no se ofrece Correo Argentino', async ({ page }) => {
    await setUp(page);
    await page.goto('/checkout');
    await expect(page.getByRole('radio')).toHaveCount(2);
    await expect(page.getByText('Correo Argentino')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /retiro en local/i })).toBeChecked();
    await expect(page.getByRole('group', { name: 'Datos para coordinar el envío' })).toHaveCount(0);
  });

  test('pide WhatsApp y localidad, valida al salir del campo y no deja avanzar sin ellos', async ({ page }) => {
    await setUp(page);
    await page.goto('/checkout');
    await chooseCoordinated(page);

    await expect(page.getByRole('group', { name: 'Datos para coordinar el envío' })).toBeVisible();
    await expect(continueButton(page)).toBeDisabled();
    await expect(page.getByText('Completá tu WhatsApp y tu localidad para coordinar el envío.')).toBeVisible();

    const phone = page.getByRole('textbox', { name: 'WhatsApp', exact: true });
    await phone.fill('123');
    await phone.blur();
    await expect(page.getByText(/Ingresá un WhatsApp válido/)).toBeVisible();
    await expect(phone).toHaveAttribute('aria-invalid', 'true');

    await phone.fill('11 2345 6789');
    await page.getByRole('textbox', { name: 'Localidad o barrio', exact: true }).fill('Haedo');
    await expect(page.getByText(/Ingresá un WhatsApp válido/)).toHaveCount(0);
    await expect(continueButton(page)).toBeEnabled();
  });

  test('el pedido y el WhatsApp llevan los datos de entrega; el envío figura "A coordinar"', async ({ page }) => {
    await setUp(page);
    const { sent, whatsapp } = await captureTransfer(page);
    await page.goto('/checkout');
    await chooseCoordinated(page);
    await fillDelivery(page);

    const toggle = page.getByRole('button', { name: 'Ver resumen' });
    if (await toggle.isVisible()) await toggle.click();
    await expect(page.locator('.order-summary__pending')).toHaveText('A coordinar');

    await continueButton(page).click();
    await expect(page.locator('.checkout-step__review-detail')).toHaveText('Ramos Mejía · WhatsApp 11 2345-6789');
    await page.getByRole('button', { name: 'Modificar' }).click();
    await expect(page.getByRole('textbox', { name: 'Localidad o barrio', exact: true })).toHaveValue('Ramos Mejía');

    await payByTransfer(page);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      shippingMethod: 'coordinar',
      shippingCost: 0,
      totalPrice: 50000,
      delivery: { phone: '11 2345-6789', locality: 'Ramos Mejía', address: 'Av. Rivadavia 14000', notes: 'Después de las 18 hs' },
    });
    await expect.poll(() => whatsapp.length).toBe(1);
    const message = new URL(whatsapp[0]).searchParams.get('text') ?? '';
    expect(message).toContain('Envío: a coordinar con el vendedor (se paga aparte)');
    expect(message).toContain('*Localidad / barrio:* Ramos Mejía');
    expect(message).toContain('*Aclaraciones:* Después de las 18 hs');
  });

  test('con retiro en local el pedido no lleva datos de entrega aunque se hayan cargado', async ({ page }) => {
    await setUp(page);
    const { sent } = await captureTransfer(page);
    await page.goto('/checkout');
    await chooseCoordinated(page);
    await fillDelivery(page);
    await page.getByText('Retiro en local', { exact: true }).click();
    await expect(page.getByRole('group', { name: 'Datos para coordinar el envío' })).toHaveCount(0);

    await payByTransfer(page);
    expect(sent[0].shippingMethod).toBe('local');
    expect(sent[0].delivery).toBeUndefined();
  });

  test('precarga el WhatsApp de la cuenta y no genera scroll horizontal', async ({ page }) => {
    await setUp(page, { ...USER, phone: '11 5555 0000' });
    await page.goto('/checkout');
    await chooseCoordinated(page);
    await expect(page.getByRole('textbox', { name: 'WhatsApp', exact: true })).toHaveValue('11 5555 0000');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('volviendo de Mercado Pago sin pagar, la entrega vuelve precargada y se puede modificar', async ({ page }) => {
    await setUp(page);
    await mockMpRejected(page);
    await leaveToMpWithoutPaying(page);

    await page.getByRole('button', { name: 'Volver al checkout' }).click();
    await expect(page.locator('.checkout-step__review-detail')).toHaveText('Ramos Mejía · WhatsApp 11 2345-6789');
    await page.getByRole('button', { name: 'Modificar' }).click();
    await expectDeliveryRestored(page);

    await deliveryField(page, 'Localidad o barrio').fill('Haedo');
    await expect(deliveryField(page, 'Localidad o barrio')).toHaveValue('Haedo');
    await expect(continueButton(page)).toBeEnabled();
  });

  test('también vuelve precargada si entra de nuevo al checkout sin pasar por el resultado (Atrás / recarga)', async ({ page }) => {
    await setUp(page);
    await mockMpRejected(page);
    await leaveToMpWithoutPaying(page);

    await page.goto('/checkout');
    await expectDeliveryRestored(page);
  });

  test('la entrega guardada por otra cuenta en la misma pestaña no se muestra', async ({ page }) => {
    await setUp(page, { ...USER, phone: '11 5555 0000' });
    await page.addInitScript(() => sessionStorage.setItem('checkout_delivery_draft', JSON.stringify({
      ownerEmail: 'otra@example.test', shipping: 'coordinar',
      contact: { phone: '11 9999 9999', locality: 'Morón', address: 'Calle 1', notes: '' },
    })));
    await page.goto('/checkout');
    await expect(page.getByRole('radio', { name: /retiro en local/i })).toBeChecked();
    await chooseCoordinated(page);
    await expect(deliveryField(page, 'WhatsApp')).toHaveValue('11 5555 0000');
    await expect(deliveryField(page, 'Localidad o barrio')).toHaveValue('');
  });

  test.describe('TC-SHIP-16: la entrega guardada se borra al pagar', () => {
    const DRAFT = 'checkout_delivery_draft';
    const readDraft = (page: Page) => page.evaluate((key) => sessionStorage.getItem(key), DRAFT);

    test('con Mercado Pago aprobado', async ({ page }) => {
      await setUp(page);
      await mockMpRejected(page);
      await page.route('**/api/orders/mp-confirm', (route) => fulfillJson(route, 200, { success: true, status: 'pagado' }));
      await leaveToMpWithoutPaying(page);
      expect(await readDraft(page)).not.toBeNull();

      await page.goto(`/checkout/result?collection_status=approved&status=approved&external_reference=${PURCHASE_REF}&payment_id=123`);
      await expect.poll(() => readDraft(page)).toBeNull();
    });

    test('si al volver resulta que el pago ya se acreditó (paid)', async ({ page }) => {
      await setUp(page);
      await mockMpRejected(page);
      await leaveToMpWithoutPaying(page);
      await page.unroute('**/api/orders/mp-cancel');
      await page.route('**/api/orders/mp-cancel', (route) => fulfillJson(route, 200, { success: true, outcome: 'paid' }));
      // El resultado termina de liberar el intento anterior antes de simular otra compra en vuelo.
      await expect.poll(() => page.evaluate(() => sessionStorage.getItem('mp_order_ids'))).toBeNull();
      // Atrás sin pasar por el resultado: la compra sigue guardada en la pestaña.
      await page.evaluate(() => {
        sessionStorage.setItem('mp_order_ids', JSON.stringify(['3f2b8c1e-9d4a-4b7e-8f00-000000000001']));
        sessionStorage.setItem('mp_owner', 'buyer@example.test');
        sessionStorage.setItem('mp_deadline', String(Date.now() + 10 * 60_000));
      });
      await page.goto('/checkout');
      await expect.poll(() => readDraft(page)).toBeNull();
    });

    test('con transferencia creada después de volver de MP (se conserva hasta cerrar el pedido)', async ({ page }) => {
      await setUp(page);
      await mockMpRejected(page);
      await captureTransfer(page);
      await leaveToMpWithoutPaying(page);
      await page.goto('/checkout');
      await expectDeliveryRestored(page);

      await payByTransfer(page);
      // Sigue guardada: si recarga, el panel "Pedido creado" vuelve con la entrega que eligió.
      expect(await readDraft(page)).not.toBeNull();
      await page.getByRole('button', { name: 'Volver a la tienda' }).click();
      await expect.poll(() => readDraft(page)).toBeNull();
    });
  });
});

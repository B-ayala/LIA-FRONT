import type { CheckoutItem } from '../../../store/cartStore';
import type { TransferCreated } from './hooks/useCheckoutPayment';
import { normalizeEmail } from './mpPendingPurchase';

/**
 * Pedido por transferencia ya creado (sessionStorage de la pestaña). El panel "Pedido creado" es
 * lo que impide un segundo envío: si se perdiera al recargar, el carrito sigue lleno y el comprador
 * podría crear otra venta igual. Se restaura solo para la misma cuenta y el mismo carrito.
 */
const STORAGE_KEY = 'checkout_transfer_created';
// Mismo plazo que el backend usa para liberar la reserva (TRANSFER_EXPIRY_HOURS = 5): pasado ese
// tiempo la venta ya expiró y el panel no tiene sentido.
const MAX_AGE_MS = 5 * 60 * 60 * 1000;
const WHATSAPP_URL_PREFIX = 'https://wa.me/';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface StoredTransfer {
  ownerEmail: string;
  itemsFingerprint: string;
  orderIds: string[];
  amount: number;
  whatsappUrl: string;
  savedAt: number;
}

/**
 * Qué se compró (producto, cantidad y variantes por unidad), sin precios: si el refresco de
 * precio y stock actualiza un importe, sigue siendo el mismo pedido.
 */
const fingerprintOf = (items: CheckoutItem[]): string =>
  JSON.stringify(items.map((item) => [String(item.product.id), item.quantity, item.unitVariants]));

const isOrderIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every((id) => typeof id === 'string' && UUID_RE.test(id));

const isValidStored = (value: Partial<StoredTransfer> | null): value is StoredTransfer =>
  !!value
  && typeof value.ownerEmail === 'string'
  && typeof value.itemsFingerprint === 'string'
  && isOrderIdList(value.orderIds)
  && typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount >= 0
  && typeof value.whatsappUrl === 'string' && value.whatsappUrl.startsWith(WHATSAPP_URL_PREFIX)
  && typeof value.savedAt === 'number';

const parseStored = (raw: string | null): StoredTransfer | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredTransfer> | null;
    return isValidStored(parsed) ? parsed : null;
  } catch {
    // Valor corrupto o de otra versión: se trata como ausente.
    return null;
  }
};

export const saveTransferCreated = (ownerEmail: string, items: CheckoutItem[], created: TransferCreated): void => {
  const stored: StoredTransfer = {
    ownerEmail: normalizeEmail(ownerEmail),
    itemsFingerprint: fingerprintOf(items),
    orderIds: created.orderIds,
    amount: created.amount,
    whatsappUrl: created.whatsappUrl,
    savedAt: Date.now(),
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
};

/** Pedido creado por ESTA cuenta con ESTE carrito y todavía dentro del plazo de la reserva. */
export const readTransferCreated = (
  ownerEmail: string,
  items: CheckoutItem[],
  now: number = Date.now(),
): TransferCreated | null => {
  const stored = parseStored(sessionStorage.getItem(STORAGE_KEY));
  if (!stored) return null;
  const sameOwner = stored.ownerEmail === normalizeEmail(ownerEmail);
  const fresh = now - stored.savedAt < MAX_AGE_MS;
  if (!sameOwner || stored.itemsFingerprint !== fingerprintOf(items) || !fresh) return null;
  // La ventana automática de WhatsApp no se reabre al recargar: el panel ofrece el botón.
  return { orderIds: stored.orderIds, amount: stored.amount, whatsappUrl: stored.whatsappUrl, windowOpened: false };
};

export const forgetTransferCreated = (): void => sessionStorage.removeItem(STORAGE_KEY);

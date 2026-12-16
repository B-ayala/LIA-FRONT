import type { OrderDeliveryPayload } from '../../../services/orderService';
import { parseReturnShipping, type ShippingMethod } from './checkoutUtils';
import { DELIVERY_MAX_LENGTH, type DeliveryContact } from './deliveryContact';
import { normalizeEmail } from './mpPendingPurchase';

/**
 * Entrega elegida antes de salir a Mercado Pago (sessionStorage de la pestaña). El estado del
 * checkout es local y se pierde al salir: si el comprador vuelve sin pagar (Atrás, "Volver al
 * checkout", recarga), la forma de entrega y sus datos vuelven precargados y editables.
 * Va en una key propia porque la compra pendiente se olvida apenas se libera la reserva.
 */
const DRAFT_KEY = 'checkout_delivery_draft';

export interface DeliveryDraft {
  shipping: ShippingMethod;
  /** null con retiro en local: no hay datos que restaurar. */
  contact: DeliveryContact | null;
}

interface StoredDraft extends DeliveryDraft {
  ownerEmail: string;
}

const readText = (value: unknown, max: number): string => (typeof value === 'string' ? value.slice(0, max) : '');

/** Valor guardado → contacto con los mismos topes del formulario; descarta lo que no sea texto. */
const parseContact = (raw: unknown): DeliveryContact | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const source = raw as Record<string, unknown>;
  return {
    phone: readText(source.phone, DELIVERY_MAX_LENGTH.phone),
    locality: readText(source.locality, DELIVERY_MAX_LENGTH.locality),
    address: readText(source.address, DELIVERY_MAX_LENGTH.address),
    notes: readText(source.notes, DELIVERY_MAX_LENGTH.notes),
  };
};

const parseStored = (raw: string | null): StoredDraft | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredDraft> | null;
    const shipping = parseReturnShipping(parsed);
    if (!parsed || !shipping || typeof parsed.ownerEmail !== 'string') return null;
    return { ownerEmail: parsed.ownerEmail, shipping, contact: parseContact(parsed.contact) };
  } catch {
    // Valor corrupto o de otra versión: se trata como ausente.
    return null;
  }
};

const toContact = (delivery: OrderDeliveryPayload): DeliveryContact => ({
  phone: delivery.phone,
  locality: delivery.locality,
  address: delivery.address ?? '',
  notes: delivery.notes ?? '',
});

export const saveDeliveryDraft = (ownerEmail: string, shipping: ShippingMethod, delivery: OrderDeliveryPayload | null): void => {
  const draft: StoredDraft = {
    ownerEmail: normalizeEmail(ownerEmail),
    shipping,
    contact: delivery ? toContact(delivery) : null,
  };
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
};

/** Entrega guardada por ESTE usuario; la de otra cuenta en la misma pestaña no se muestra. */
export const readDeliveryDraft = (ownerEmail: string): DeliveryDraft | null => {
  const stored = parseStored(sessionStorage.getItem(DRAFT_KEY));
  if (!stored || stored.ownerEmail !== normalizeEmail(ownerEmail)) return null;
  return { shipping: stored.shipping, contact: stored.contact };
};

/** La compra se pagó: los datos de entrega ya viajaron en la venta, no hace falta guardarlos. */
export const forgetDeliveryDraft = (): void => sessionStorage.removeItem(DRAFT_KEY);

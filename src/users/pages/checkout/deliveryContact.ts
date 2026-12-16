import type { OrderDeliveryPayload } from '../../../services/orderService';

/** Lo que el comprador carga para coordinar el envío con el vendedor. */
export interface DeliveryContact {
  phone: string;
  locality: string;
  address: string;
  notes: string;
}

export type DeliveryContactField = keyof DeliveryContact;
export type DeliveryContactErrors = Partial<Record<DeliveryContactField, string>>;

/** Mismos topes que valida el backend (`schemas/checkoutSchema.js`) y la base (CHECKs de `ventas`). */
export const DELIVERY_MAX_LENGTH: Record<DeliveryContactField, number> = {
  phone: 20,
  locality: 80,
  address: 120,
  notes: 300,
};

const MIN_PHONE_DIGITS = 8;
const MIN_LOCALITY_LENGTH = 2;
const PHONE_PATTERN = /^\+?[0-9 ()-]+$/;

const PHONE_REQUIRED_MESSAGE = 'Ingresá tu WhatsApp para que podamos escribirte.';
const PHONE_INVALID_MESSAGE = 'Ingresá un WhatsApp válido, con código de área (ej: 11 2345 6789).';
const LOCALITY_REQUIRED_MESSAGE = 'Ingresá tu localidad o barrio.';

export const MISSING_DELIVERY_MESSAGE = 'Completá tu WhatsApp y tu localidad para coordinar el envío.';

export const EMPTY_DELIVERY_CONTACT: DeliveryContact = { phone: '', locality: '', address: '', notes: '' };

const countDigits = (value: string): number => value.replace(/\D/g, '').length;

const validatePhone = (raw: string): string | undefined => {
  const phone = raw.trim();
  if (phone === '') return PHONE_REQUIRED_MESSAGE;
  const wellFormed = PHONE_PATTERN.test(phone)
    && phone.length <= DELIVERY_MAX_LENGTH.phone
    && countDigits(phone) >= MIN_PHONE_DIGITS;
  return wellFormed ? undefined : PHONE_INVALID_MESSAGE;
};

const validateLocality = (raw: string): string | undefined =>
  raw.trim().length < MIN_LOCALITY_LENGTH ? LOCALITY_REQUIRED_MESSAGE : undefined;

/** Errores por campo; objeto vacío si los datos alcanzan para coordinar el envío. */
export const validateDeliveryContact = (contact: DeliveryContact): DeliveryContactErrors => {
  const errors: DeliveryContactErrors = {};
  const phone = validatePhone(contact.phone);
  const locality = validateLocality(contact.locality);
  if (phone) errors.phone = phone;
  if (locality) errors.locality = locality;
  return errors;
};

export const hasDeliveryErrors = (errors: DeliveryContactErrors): boolean => Object.keys(errors).length > 0;

const optionalText = (value: string): string | null => value.trim() || null;

export const toDeliveryPayload = (contact: DeliveryContact): OrderDeliveryPayload => ({
  phone: contact.phone.trim(),
  locality: contact.locality.trim(),
  address: optionalText(contact.address),
  notes: optionalText(contact.notes),
});

/** Líneas del mensaje de WhatsApp con los datos de entrega. */
export const buildDeliveryMessageLines = (delivery: OrderDeliveryPayload): string[] => [
  `*WhatsApp:* ${delivery.phone}`,
  `*Localidad / barrio:* ${delivery.locality}`,
  ...(delivery.address ? [`*Dirección:* ${delivery.address}`] : []),
  ...(delivery.notes ? [`*Aclaraciones:* ${delivery.notes}`] : []),
];

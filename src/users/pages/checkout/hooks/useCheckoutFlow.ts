import { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useCartStore } from '../../../../store/cartStore';
import type { CheckoutItem } from '../../../../store/cartStore';
import type { AuthUser } from '../../../../store/authStore';
import {
  DEFAULT_PAYMENT,
  DEFAULT_SHIPPING,
  computeCheckoutTotals,
  getCheckoutBlockReason,
  isCoordinatedShipping,
  parseReturnShipping,
  type PaymentMethod,
  type ShippingMethod,
} from '../checkoutUtils';
import {
  EMPTY_DELIVERY_CONTACT,
  hasDeliveryErrors,
  toDeliveryPayload,
  validateDeliveryContact,
  type DeliveryContact,
  type DeliveryContactErrors,
} from '../deliveryContact';
import { readDeliveryDraft } from '../deliveryDraft';
import { readTransferCreated } from '../transferCreatedDraft';
import { useCheckoutStep } from './useCheckoutStep';
import { useCheckoutPayment } from './useCheckoutPayment';
import { useTransferNudge } from './useTransferNudge';
import { useTransferStatusWatch } from './useTransferStatusWatch';
import { useCartFreshness, type CartFreshness } from './useCartFreshness';
import type { ReleaseStatus } from './useReleaseAbandonedMpPayment';
import type { TermsGateStatus } from './useTermsReacceptance';

const VERIFYING_MESSAGE = 'Estamos verificando el precio y el stock de tu pedido…';
const INVALID_ITEMS_MESSAGE = 'Revisá los productos marcados en tu pedido antes de pagar.';
const RELEASING_MESSAGE = 'Liberando tu reserva anterior…';
const HELD_MESSAGE = 'Tu pago anterior todavía se está procesando. No vuelvas a pagar.';
const TERMS_CHECKING_MESSAGE = 'Estamos verificando los Términos y condiciones…';
export const TERMS_NEEDED_MESSAGE = 'Aceptá los Términos y condiciones actualizados para poder pagar.';

/** Motivo por el que no se puede enviar el pago ahora (además de los datos del comprador). */
const getSubmitLockReason = (freshness: CartFreshness, release: ReleaseStatus, terms: TermsGateStatus): string | null => {
  if (release === 'releasing') return RELEASING_MESSAGE;
  if (release === 'held') return HELD_MESSAGE;
  if (terms === 'checking') return TERMS_CHECKING_MESSAGE;
  if (terms === 'needed') return TERMS_NEEDED_MESSAGE;
  if (freshness.status === 'loading') return VERIFYING_MESSAGE;
  if (Object.keys(freshness.issues).length > 0) return INVALID_ITEMS_MESSAGE;
  return null;
};

/** Orquesta el estado del checkout (datos, entrega, pago, paso, stock fresco y nudge) para el container. */
export const useCheckoutFlow = (
  user: AuthUser,
  items: CheckoutItem[],
  isDirectPurchase: boolean,
  releaseStatus: ReleaseStatus,
  termsStatus: TermsGateStatus,
) => {
  const clearCart = useCartStore((s) => s.clearCart);
  const [nameDraft, setNameDraft] = useState('');
  const location = useLocation();
  // Volviendo de Mercado Pago sin pagar, la entrega que había elegido vuelve precargada.
  const [draft] = useState(() => readDeliveryDraft(user.email));
  const [shipping, setShipping] = useState<ShippingMethod>(
    () => parseReturnShipping(location.state) ?? draft?.shipping ?? DEFAULT_SHIPPING
  );
  // Recargó con el pedido por transferencia ya creado: vuelve el panel en vez del botón de pago.
  const [restoredTransfer] = useState(() => readTransferCreated(user.email, items));
  const [payment, setPayment] = useState<PaymentMethod>(restoredTransfer ? 'transfer' : DEFAULT_PAYMENT);
  // Si no hay datos previos, el WhatsApp de la cuenta (si lo cargó al registrarse) llega precargado.
  const [deliveryContact, setDeliveryContact] = useState<DeliveryContact>(
    () => draft?.contact ?? { ...EMPTY_DELIVERY_CONTACT, phone: user.phone?.trim() ?? '' }
  );
  const coordinated = isCoordinatedShipping(shipping);
  const deliveryErrors: DeliveryContactErrors = coordinated ? validateDeliveryContact(deliveryContact) : {};
  const delivery = coordinated && !hasDeliveryErrors(deliveryErrors) ? toDeliveryPayload(deliveryContact) : null;
  const sessionName = user.name.trim();
  // Nombre y e-mail salen de la sesión: el e-mail es la clave de propiedad de la venta
  // (Mis compras, cancelación MP y nudge comparan buyer_email con el usuario logueado).
  const buyerName = sessionName || nameDraft;
  const buyerEmail = user.email;
  const totals = computeCheckoutTotals(items, shipping, payment);
  // Solo datos del comprador/precio: decide si se puede ENTRAR al paso Pago (no rebota la URL
  // mientras se verifica el stock).
  const blockReason = getCheckoutBlockReason(totals, buyerName, buyerEmail, !hasDeliveryErrors(deliveryErrors));
  const freshness = useCartFreshness(items);
  const submitLockReason = getSubmitLockReason(freshness, releaseStatus, termsStatus);
  const stepper = useCheckoutStep(blockReason === null);
  const nudge = useTransferNudge(clearCart);
  const pay = useCheckoutPayment({
    items, isDirectPurchase, buyerName, buyerEmail, shipping, delivery, payment, totals,
    submitBlocked: blockReason !== null || submitLockReason !== null,
    restoredTransfer,
    onTransferCreated: nudge.armNudge,
    onStockError: freshness.refresh,
  });
  const [transferClosedNotice, setTransferClosedNotice] = useState(false);
  const { discardTransfer } = pay;
  const { closeDeadline, finish } = nudge;
  const onTransferClosed = useCallback(() => {
    closeDeadline();
    discardTransfer();
    setTransferClosedNotice(true);
  }, [closeDeadline, discardTransfer]);
  const statusHandlers = useMemo(() => ({ onPaid: finish, onClosed: onTransferClosed }), [finish, onTransferClosed]);
  useTransferStatusWatch(pay.transferCreated, statusHandlers);

  return {
    items, totals, blockReason, submitLockReason, freshness, stepper, nudge, pay, isDirectPurchase, transferClosedNotice,
    buyer: { name: buyerName, email: buyerEmail, needsName: sessionName === '', setName: setNameDraft },
    shipping, setShipping, payment, setPayment,
    deliveryContact: { value: deliveryContact, errors: deliveryErrors, delivery, setValue: setDeliveryContact },
  };
};

export type CheckoutFlowState = ReturnType<typeof useCheckoutFlow>;

import { useEffect, useRef } from 'react';
import { getTransferStatus } from '../../../../services/transferStatusService';
import type { TransferCreated } from './useCheckoutPayment';

interface TransferStatusHandlers {
  /** El admin confirmó la transferencia: la compra terminó. */
  onPaid: () => void;
  /** Cancelado o vencido: el panel "Pedido creado" ya no corresponde. */
  onClosed: () => void;
}

const MS_PER_SECOND = 1000;
// Margen para que el sweep del backend ya haya cerrado la reserva cuando se vuelve a consultar.
const EXPIRY_GRACE_MS = 5 * MS_PER_SECOND;

/**
 * Mientras se muestra "Pedido creado", confirma con el backend que el pedido sigue pendiente:
 * al montar (p. ej. tras recargar), cada vez que el comprador vuelve a la pestaña y al vencer
 * el plazo. Si la consulta falla se deja el panel: es lo que evita crear otra venta igual.
 */
export const useTransferStatusWatch = (created: TransferCreated | null, handlers: TransferStatusHandlers): void => {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  const orderKey = created ? created.orderIds.join(',') : '';

  useEffect(() => {
    if (!orderKey) return undefined;
    const orderIds = orderKey.split(',');
    let active = true;
    let expiryTimer: number | null = null;

    const clearExpiryTimer = () => {
      if (expiryTimer !== null) window.clearTimeout(expiryTimer);
      expiryTimer = null;
    };

    const check = async () => {
      try {
        const { status, expiresInSeconds } = await getTransferStatus(orderIds);
        if (!active) return;
        if (status === 'paid') handlersRef.current.onPaid();
        else if (status === 'closed') handlersRef.current.onClosed();
        else if (expiresInSeconds !== null) {
          clearExpiryTimer();
          expiryTimer = window.setTimeout(() => void check(), expiresInSeconds * MS_PER_SECOND + EXPIRY_GRACE_MS);
        }
      } catch {
        // Sin respuesta no se sabe si el pedido sigue vigente: se mantiene el panel (no se duplica la venta).
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };

    void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearExpiryTimer();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [orderKey]);
};

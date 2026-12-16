import { useCallback, useEffect, useRef, useState } from 'react';
import { recordNudge } from '../../../../services/orderService';
import type { NudgeResponse, NudgeResult } from '../../../../services/orderService';
import { forgetDeliveryDraft } from '../deliveryDraft';
import { forgetTransferCreated } from '../transferCreatedDraft';

/**
 * - ask: "¿Pudiste completar tu compra?"
 * - confirm-cancel: confirmación antes de liberar la reserva (X, Esc, clic afuera o "Cancelar").
 * - deadline: "Todavía no lo envié" → plazo real para transferir.
 * - inactive: la reserva ya no está pendiente (venció o ya se procesó).
 */
export type NudgeView = 'ask' | 'confirm-cancel' | 'deadline' | 'inactive';

export interface TransferNudge {
  nudgeOpen: boolean;
  nudgeBusy: boolean;
  nudgeError: string | null;
  view: NudgeView;
  /** Segundos restantes de la reserva informados por el backend (solo en la vista `deadline`). */
  secondsLeft: number | null;
  armNudge: (orderIds: string[]) => void;
  confirmSent: () => Promise<void>;
  notSentYet: () => Promise<void>;
  requestCancel: () => void;
  keepReservation: () => void;
  confirmCancel: () => Promise<void>;
  /** X / Esc / clic afuera: nunca libera la reserva sin una confirmación explícita. */
  dismiss: () => void;
  /** Cierra el aviso del plazo y deja al usuario en el checkout con el alias y el monto a la vista. */
  closeDeadline: () => void;
  finish: () => void;
}

const RESPONSE_ERROR = 'No pudimos registrar tu respuesta. Tu reserva sigue activa: reintentá en unos segundos.';
const CANCEL_ERROR = 'No pudimos liberar tu reserva. Reintentá en unos segundos.';

const viewAfterNotSent = (result: NudgeResult): NudgeView =>
  result.applied > 0 && result.expiresInSeconds !== null && result.expiresInSeconds > 0 ? 'deadline' : 'inactive';

/**
 * Nudge "¿al final comprás?" tras abrir WhatsApp en la compra por transferencia.
 * Se dispara cuando el usuario vuelve a la pestaña. La reserva solo se libera si el usuario
 * lo confirma explícitamente; si no, la libera el backend al vencer el plazo. Al terminar se
 * vacía el carrito (la venta ya está creada) y eso redirige a /products desde el checkout.
 */
export const useTransferNudge = (clearCart: () => void): TransferNudge => {
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const [nudgeError, setNudgeError] = useState<string | null>(null);
  const [view, setView] = useState<NudgeView>('ask');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const orderIdsRef = useRef<string[]>([]);
  const cleanupRef = useRef<(() => void) | null>(null);
  // Bloqueo síncrono: el estado `nudgeBusy` tarda un render y un doble clic llegaría a mandar dos veces.
  const inFlightRef = useRef(false);

  // El listener de "volvió de WhatsApp" se arma imperativamente; lo limpiamos si
  // el usuario abandona el checkout sin volver, para no dejar listeners colgados.
  useEffect(() => () => cleanupRef.current?.(), []);

  const armNudge = useCallback((orderIds: string[]) => {
    orderIdsRef.current = orderIds;
    cleanupRef.current?.();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        cleanup();
        setView('ask');
        setNudgeOpen(true);
      }
    };
    const cleanup = () => {
      document.removeEventListener('visibilitychange', onVisible);
      cleanupRef.current = null;
    };
    document.addEventListener('visibilitychange', onVisible);
    cleanupRef.current = cleanup;
  }, []);

  const finish = useCallback(() => {
    setNudgeOpen(false);
    setNudgeBusy(false);
    setNudgeError(null);
    setView('ask');
    setSecondsLeft(null);
    orderIdsRef.current = [];
    forgetTransferCreated();
    forgetDeliveryDraft();
    clearCart();
  }, [clearCart]);

  const send = useCallback(async (response: NudgeResponse, errorMessage: string): Promise<NudgeResult | null> => {
    if (inFlightRef.current) return null;
    inFlightRef.current = true;
    setNudgeBusy(true);
    setNudgeError(null);
    try {
      return await recordNudge(orderIdsRef.current, response);
    } catch {
      setNudgeError(errorMessage);
      return null;
    } finally {
      inFlightRef.current = false;
      setNudgeBusy(false);
    }
  }, []);

  const confirmSent = useCallback(async () => {
    if (await send('confirmado', RESPONSE_ERROR)) finish();
  }, [send, finish]);

  const notSentYet = useCallback(async () => {
    const result = await send('sin_confirmar', RESPONSE_ERROR);
    if (!result) return;
    setSecondsLeft(result.expiresInSeconds);
    setView(viewAfterNotSent(result));
  }, [send]);

  const confirmCancel = useCallback(async () => {
    if (await send('abandonado', CANCEL_ERROR)) finish();
  }, [send, finish]);

  const requestCancel = useCallback(() => {
    setNudgeError(null);
    setView('confirm-cancel');
  }, []);

  const keepReservation = useCallback(() => {
    setNudgeError(null);
    setView('ask');
  }, []);

  const closeDeadline = useCallback(() => {
    setNudgeOpen(false);
    setNudgeError(null);
    setView('ask');
    setSecondsLeft(null);
  }, []);

  const dismiss = useCallback(() => {
    if (inFlightRef.current) return;
    if (view === 'ask') requestCancel();
    else if (view === 'confirm-cancel') keepReservation();
    else if (view === 'deadline') closeDeadline();
    else finish();
  }, [view, requestCancel, keepReservation, closeDeadline, finish]);

  return {
    nudgeOpen, nudgeBusy, nudgeError, view, secondsLeft,
    armNudge, confirmSent, notSentYet, requestCancel, keepReservation, confirmCancel, dismiss, closeDeadline, finish,
  };
};

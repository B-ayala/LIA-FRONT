import { apiFetch, API_BASE_URL } from '../utils/apiFetch';

/**
 * Estado de un pedido por transferencia según el backend:
 * - pending: la reserva sigue activa.
 * - paid: el admin ya confirmó la transferencia.
 * - closed: cancelado, vencido o inexistente.
 */
export type TransferStatus = 'pending' | 'paid' | 'closed';

const KNOWN_STATUSES: readonly TransferStatus[] = ['pending', 'paid', 'closed'];

export interface TransferStatusResult {
  status: TransferStatus;
  /** Segundos que le quedan a la reserva (solo con `pending`). */
  expiresInSeconds: number | null;
}

const isTransferStatus = (value: unknown): value is TransferStatus =>
  typeof value === 'string' && (KNOWN_STATUSES as readonly string[]).includes(value);

/** Consulta si el pedido por transferencia guardado en la pestaña sigue vigente. */
export const getTransferStatus = async (orderIds: string[]): Promise<TransferStatusResult> => {
  const res = await apiFetch(`${API_BASE_URL}/orders/transfer-status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderIds }),
  });
  if (!res.ok) throw new Error('No se pudo consultar el pedido.');

  const data = (await res.json().catch(() => null)) as { status?: unknown; expiresInSeconds?: unknown } | null;
  if (!data || !isTransferStatus(data.status)) throw new Error('Respuesta inesperada al consultar el pedido.');
  const seconds = data.expiresInSeconds;
  const expiresInSeconds = typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  return { status: data.status, expiresInSeconds };
};

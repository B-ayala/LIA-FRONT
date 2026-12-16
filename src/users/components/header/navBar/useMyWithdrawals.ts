import { useEffect, useState } from 'react';
import { getMyWithdrawals, type OwnWithdrawal } from '../../../../services/withdrawalService';

const REFRESH_INTERVAL_MS = 20_000;
const REQUEST_TIMEOUT_MS = 15_000;
const NO_WITHDRAWALS: OwnWithdrawal[] = [];

/**
 * Arrepentimientos del usuario mientras "Mis compras" está abierto, con el mismo refresco silencioso
 * que las compras para que vea los cambios de estado del admin. Es información secundaria: si falla,
 * se conserva lo último mostrado (o nada) y no bloquea la lista de compras.
 */
export const useMyWithdrawals = (isOpen: boolean): OwnWithdrawal[] => {
  const [withdrawals, setWithdrawals] = useState<OwnWithdrawal[]>(NO_WITHDRAWALS);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    let inFlight = false;
    let controller: AbortController | null = null;

    const load = () => {
      if (document.hidden || inFlight) return;
      inFlight = true;
      const requestController = new AbortController();
      controller = requestController;
      const timeoutId = window.setTimeout(() => requestController.abort(), REQUEST_TIMEOUT_MS);
      getMyWithdrawals(requestController.signal)
        .then((rows) => { if (!cancelled) setWithdrawals(rows); })
        .catch(() => undefined)
        .finally(() => {
          window.clearTimeout(timeoutId);
          inFlight = false;
        });
    };

    load();
    const intervalId = window.setInterval(load, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      cancelled = true;
      controller?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', load);
    };
  }, [isOpen]);

  return withdrawals;
};

/** Más nueva primero: si una compra tiene varias solicitudes, gana la última. */
export const indexWithdrawalsByPurchase = (withdrawals: OwnWithdrawal[]): ReadonlyMap<string, OwnWithdrawal> => {
  const byPurchase = new Map<string, OwnWithdrawal>();
  for (const withdrawal of withdrawals) {
    for (const purchase of withdrawal.purchases) {
      if (!byPurchase.has(purchase.id)) byPurchase.set(purchase.id, withdrawal);
    }
  }
  return byPurchase;
};

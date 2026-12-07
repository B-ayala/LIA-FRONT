import { useCallback, useEffect, useState } from 'react';
import { acceptTerms, getTermsStatus, TermsVersionOutdatedError } from '../../../../services/termsService';

/**
 * checking = consultando; needed = hay una versión vigente que la cuenta no aceptó;
 * ok = aceptada; unknown = no se pudo consultar (no se bloquea la compra: el backend la permite
 * y solo deja constancia si la versión vigente está aceptada).
 */
export type TermsGateStatus = 'checking' | 'needed' | 'ok' | 'unknown';

export interface TermsReacceptance {
  status: TermsGateStatus;
  currentVersion: string;
  accepting: boolean;
  error: string;
  /** El modal está abierto (hace falta aceptar y el usuario no lo cerró). */
  open: boolean;
  accept: () => void;
  dismiss: () => void;
  reopen: () => void;
}

const OUTDATED_HINT = 'Los términos se actualizaron recién. Revisalos de nuevo antes de aceptar.';

/**
 * Antes de pagar, la cuenta tiene que haber aceptado la versión VIGENTE de los Términos: si el
 * admin publicó una nueva después del registro, se pide aceptarla (queda constancia con IP).
 */
export const useTermsReacceptance = (): TermsReacceptance => {
  const [status, setStatus] = useState<TermsGateStatus>('checking');
  const [currentVersion, setCurrentVersion] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    getTermsStatus().then(
      (result) => {
        if (!active) return;
        setCurrentVersion(result.currentVersion);
        setStatus(result.accepted ? 'ok' : 'needed');
      },
      () => { if (active) setStatus('unknown'); },
    );
    return () => {
      active = false;
    };
  }, []);

  const accept = useCallback(() => {
    if (accepting || !currentVersion) return;
    setAccepting(true);
    setError('');
    acceptTerms(currentVersion).then(
      () => setStatus('ok'),
      (err: unknown) => {
        if (err instanceof TermsVersionOutdatedError) {
          setCurrentVersion(err.currentVersion);
          setError(OUTDATED_HINT);
          return;
        }
        setError(err instanceof Error ? err.message : 'No pudimos registrar tu aceptación. Intentá de nuevo.');
      },
    ).finally(() => setAccepting(false));
  }, [accepting, currentVersion]);

  const dismiss = useCallback(() => setDismissed(true), []);
  const reopen = useCallback(() => setDismissed(false), []);

  return {
    status, currentVersion, accepting, error, accept, dismiss, reopen,
    open: status === 'needed' && !dismissed,
  };
};

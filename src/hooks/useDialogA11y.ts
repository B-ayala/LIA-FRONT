import { useCallback, useEffect, useRef, type KeyboardEvent } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const focusableIn = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => el.getClientRects().length > 0);

interface DialogA11yOptions {
  open: boolean;
  onClose: () => void;
  /** Mientras es true (p. ej. guardando), Escape no cierra. */
  closeDisabled?: boolean;
}

/**
 * Comportamiento de teclado de un modal hecho a mano (N-009, auditoría 2026-12-05): al abrir lleva
 * el foco adentro, Tab y Shift+Tab no se escapan del diálogo, Escape cierra y al cerrar el foco
 * vuelve al botón que lo abrió. El contenedor además necesita `role="dialog"`, `aria-modal="true"`
 * y un nombre accesible (`aria-labelledby` o `aria-label`).
 *
 * Escape detiene la propagación: un modal anidado dentro de otro (MUI incluido) cierra solo el de arriba.
 */
export const useDialogA11y = <T extends HTMLElement = HTMLDivElement>({ open, onClose, closeDisabled = false }: DialogA11yOptions) => {
  const dialogRef = useRef<T>(null);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = dialogRef.current;
    if (root) {
      const [first] = focusableIn(root);
      (first ?? root).focus();
    }
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [open]);

  const onKeyDown = useCallback((event: KeyboardEvent<T>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!closeDisabled) onClose();
      return;
    }
    const root = dialogRef.current;
    if (event.key !== 'Tab' || !root) return;
    const items = focusableIn(root);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }, [closeDisabled, onClose]);

  return { dialogRef, onKeyDown };
};

import type { ReactNode } from 'react';
import { useDialogA11y } from '../../../hooks/useDialogA11y';

interface ManagerDialogProps {
  onClose: () => void;
  className: string;
  /** Id del título visible; si el diálogo no tiene título, usar `label`. */
  labelledBy?: string;
  label?: string;
  children: ReactNode;
}

/** Diálogo del administrador de imágenes: se monta solo mientras está abierto. */
const ManagerDialog = ({ onClose, className, labelledBy, label, children }: ManagerDialogProps) => {
  const { dialogRef, onKeyDown } = useDialogA11y({ open: true, onClose });

  return (
    <div className="cloudinary-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className={className}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </div>
  );
};

export default ManagerDialog;

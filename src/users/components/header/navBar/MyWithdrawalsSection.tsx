import { FiCheckCircle, FiChevronRight, FiClock, FiRefreshCw, FiRotateCcw, FiXCircle } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import {
  WITHDRAWAL_STATUS_LABEL,
  type OwnWithdrawal,
  type WithdrawalStatus,
} from '../../../../services/withdrawalService';
import { formatDate } from '../../../../utils/formatters';
import './MyWithdrawalsSection.css';

interface StatusCopy {
  hint: string;
  icon: IconType;
  tone: 'progress' | 'done' | 'closed';
}

const STATUS_COPY: Record<WithdrawalStatus, StatusCopy> = {
  recibida: {
    hint: 'Recibimos tu solicitud. Dentro de las 24 horas nos contactamos para coordinar la devolución.',
    icon: FiClock,
    tone: 'progress',
  },
  en_gestion: {
    hint: 'Estamos gestionando la devolución. Te reintegramos lo que pagaste por el mismo medio de pago.',
    icon: FiRefreshCw,
    tone: 'progress',
  },
  resuelta: {
    hint: 'Tu arrepentimiento quedó resuelto. Si algo no te cerró, escribinos por WhatsApp.',
    icon: FiCheckCircle,
    tone: 'done',
  },
  rechazada: {
    hint: 'No pudimos aprobar la solicitud. Escribinos por WhatsApp citando el código y lo revisamos con vos.',
    icon: FiXCircle,
    tone: 'closed',
  },
};

export const WithdrawalStatusBadge = ({ status }: { status: WithdrawalStatus }) => (
  <span className={`withdrawal-badge withdrawal-badge--${STATUS_COPY[status].tone}`}>
    {WITHDRAWAL_STATUS_LABEL[status]}
  </span>
);

const describePurchases = (withdrawal: OwnWithdrawal): string | null => {
  if (withdrawal.purchases.length > 0) {
    return withdrawal.purchases
      .map((p) => (p.order_number === null ? p.product_name : `Pedido #${p.order_number} · ${p.product_name}`))
      .join(', ');
  }
  return withdrawal.order_number === null ? null : `Pedido #${withdrawal.order_number}`;
};

const WithdrawalCard = ({ withdrawal }: { withdrawal: OwnWithdrawal }) => {
  const copy = STATUS_COPY[withdrawal.status];
  const Icon = copy.icon;
  const purchases = describePurchases(withdrawal);

  return (
    <li className={`withdrawal-card withdrawal-card--${copy.tone}`}>
      <div className="withdrawal-card__header">
        <span className="withdrawal-card__code">{withdrawal.code}</span>
        <WithdrawalStatusBadge status={withdrawal.status} />
      </div>
      {purchases && <p className="withdrawal-card__purchases">{purchases}</p>}
      <p className="withdrawal-card__date">
        Pedida el {formatDate(withdrawal.created_at)}
        {withdrawal.resolved_at && ` · Cerrada el ${formatDate(withdrawal.resolved_at)}`}
      </p>
      <p className="withdrawal-card__hint">
        <Icon size={16} aria-hidden="true" className="withdrawal-card__hint-icon" />
        <span>{copy.hint}</span>
      </p>
    </li>
  );
};

/** Aviso dentro de la compra que tiene un arrepentimiento en curso o cerrado. */
export const WithdrawalPurchaseNote = ({ withdrawal }: { withdrawal: OwnWithdrawal }) => (
  <div className="withdrawal-purchase-note">
    <span>Arrepentimiento {withdrawal.code}</span>
    <WithdrawalStatusBadge status={withdrawal.status} />
  </div>
);

/** Acceso desde "Mis compras": solo aparece si el usuario pidió algún arrepentimiento. */
export const MyWithdrawalsEntry = ({ count, onOpen }: { count: number; onOpen: () => void }) => {
  if (count === 0) return null;
  return (
    <button type="button" className="withdrawals-entry" onClick={onOpen}>
      <FiRotateCcw size={18} aria-hidden="true" className="withdrawals-entry__icon" />
      <span className="withdrawals-entry__label">
        {count === 1 ? 'Ver mi arrepentimiento' : 'Ver mis arrepentimientos'}
      </span>
      <span className="withdrawals-entry__count" aria-label={`${count} ${count === 1 ? 'solicitud' : 'solicitudes'}`}>
        {count}
      </span>
      <FiChevronRight size={18} aria-hidden="true" />
    </button>
  );
};

/** Vista propia de los arrepentimientos, separada de la lista de compras. */
const MyWithdrawalsSection = ({ withdrawals }: { withdrawals: OwnWithdrawal[] }) => {
  if (withdrawals.length === 0) {
    return (
      <p className="withdrawals-section__empty" role="status">
        No tenés solicitudes de arrepentimiento.
      </p>
    );
  }

  return (
    <section className="withdrawals-section" aria-label="Mis arrepentimientos" aria-live="polite">
      <ul className="withdrawals-section__list">
        {withdrawals.map((w) => <WithdrawalCard key={w.id} withdrawal={w} />)}
      </ul>
    </section>
  );
};

export default MyWithdrawalsSection;

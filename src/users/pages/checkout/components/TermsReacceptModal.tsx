import { Link } from 'react-router-dom';
import Modal from '../../../../components/common/Modal/Modal';
import PrimaryPillButton from './PrimaryPillButton';
import type { TermsReacceptance } from '../hooks/useTermsReacceptance';

interface TermsReacceptModalProps {
  terms: TermsReacceptance;
}

/** Pide aceptar la versión vigente de los Términos antes de pagar (cuenta que aceptó una anterior). */
const TermsReacceptModal = ({ terms }: TermsReacceptModalProps) => (
  <Modal isOpen={terms.open} onClose={terms.dismiss} title="Actualizamos los Términos y condiciones">
    <div className="terms-reaccept">
      <p>
        Para seguir con tu compra necesitamos que aceptes la versión vigente de los Términos y condiciones.
      </p>
      <p>
        <Link to="/terminos" target="_blank" rel="noopener noreferrer">Leer los Términos y condiciones</Link>
        {' '}(se abre en otra pestaña).
      </p>
      {terms.error && <p className="terms-reaccept__error" role="alert">{terms.error}</p>}
      <div className="terms-reaccept__actions">
        <PrimaryPillButton variant="secondary" onClick={terms.dismiss} disabled={terms.accepting}>
          Ahora no
        </PrimaryPillButton>
        <PrimaryPillButton onClick={terms.accept} loading={terms.accepting}>
          {terms.accepting ? 'Registrando…' : 'Leí y acepto'}
        </PrimaryPillButton>
      </div>
    </div>
  </Modal>
);

export default TermsReacceptModal;

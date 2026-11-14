import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import SEO from '../../../components/common/SEO/SEO';
import './NotFound.css';

const NotFound = () => (
  <section className="not-found">
    <SEO title="Página no encontrada" description="La página que buscás no existe o cambió de dirección." noIndex />
    <Compass size={56} className="not-found__icon" aria-hidden="true" />
    <h1 className="not-found__title">No encontramos esta página</h1>
    <p className="not-found__text">
      El enlace puede estar mal escrito o la página ya no existe.
    </p>
    <div className="not-found__actions">
      <Link to="/products" className="not-found__btn not-found__btn--primary">Ver productos</Link>
      <Link to="/" className="not-found__btn">Ir al inicio</Link>
    </div>
  </section>
);

export default NotFound;

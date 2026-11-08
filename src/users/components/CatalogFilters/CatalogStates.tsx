import type { ReactNode } from 'react';
import { FiPackage, FiRefreshCw, FiSearch } from 'react-icons/fi';
import './CatalogStates.css';

interface StateShellProps {
  icon: ReactNode;
  title: string;
  hint?: string;
  role?: 'alert';
  children?: ReactNode;
}

const StateShell = ({ icon, title, hint, role, children }: StateShellProps) => (
  <div className="catalog-state" role={role}>
    <span className="catalog-state__icon" aria-hidden="true">{icon}</span>
    <p className="catalog-state__title">{title}</p>
    {hint && <p className="catalog-state__hint">{hint}</p>}
    {children}
  </div>
);

export const CatalogEmptyState = ({ filtered, onClear }: { filtered: boolean; onClear: () => void }) => (
  filtered ? (
    <StateShell
      icon={<FiSearch />}
      title="No hay productos con esos filtros."
      hint="Probá sacar algún talle o color para ver más opciones."
    >
      <button type="button" className="catalog-state__cta" onClick={onClear}>Limpiar filtros</button>
    </StateShell>
  ) : (
    <StateShell icon={<FiPackage />} title="No hay productos en esta categoría." hint="Pronto vamos a sumar novedades." />
  )
);

export const CatalogErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <StateShell icon={<FiRefreshCw />} title={message} role="alert">
    <button type="button" className="catalog-state__cta" onClick={onRetry}>Reintentar</button>
  </StateShell>
);

/** Región en vivo (polite): avisa a lectores de pantalla cuando termina de cargar. */
export const ResultsAnnouncer = ({ message }: { message: string }) => (
  <p className="sr-only" role="status" aria-live="polite">{message}</p>
);

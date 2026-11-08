import Drawer from '@mui/material/Drawer';
import { FiX } from 'react-icons/fi';
import MuiThemeScope from '../../../components/common/MuiTheme/MuiThemeScope';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import CatalogFilterPanel from './CatalogFilterPanel';
import type { CatalogFacets, CatalogFilters, FiltersUpdate } from '../../../utils/catalogFilters';
import './CatalogFilters.css';

const ENTER_MS = 300;
const EXIT_MS = 200;
// Mismas curvas que el resto del sitio: entra desacelerando, sale acelerando.
const ENTER_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
const EXIT_EASING = 'cubic-bezier(0.4, 0, 1, 1)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface CatalogFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Terminó la animación de salida: el botón "Filtrar" recupera el foco. */
  onExited: () => void;
  loading: boolean;
  resultCount: number;
  hasMore: boolean;
  facets: CatalogFacets;
  filters: CatalogFilters;
  activeCount: number;
  onChange: (update: FiltersUpdate) => void;
  onClear: () => void;
}

const formatResultCount = (count: number, hasMore: boolean) => `${count}${hasMore ? '+' : ''}`;

/** Bottom sheet mobile (MUI Drawer: foco atrapado, Escape y scroll lock). Los cambios se aplican al instante. */
const CatalogFilterDrawer = ({
  open, onClose, onExited, loading, resultCount, hasMore, facets, filters, activeCount, onChange, onClear,
}: CatalogFilterDrawerProps) => {
  const reduceMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const duration = reduceMotion ? { enter: 1, exit: 1 } : { enter: ENTER_MS, exit: EXIT_MS };

  return (
    <MuiThemeScope>
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        transitionDuration={duration}
        slotProps={{
          paper: { className: 'catalog-drawer__paper', 'aria-labelledby': 'catalog-drawer-title' },
          transition: { easing: { enter: ENTER_EASING, exit: EXIT_EASING }, onExited },
        }}
      >
        <div className="catalog-drawer__handle" aria-hidden="true" />
        <div className="catalog-drawer__header">
          <h2 className="catalog-drawer__title" id="catalog-drawer-title">
            Filtrar{activeCount > 0 ? ` (${activeCount})` : ''}
          </h2>
          <button type="button" className="catalog-icon-btn" onClick={onClose} aria-label="Cerrar filtros">
            <FiX aria-hidden="true" />
          </button>
        </div>
        <div className="catalog-drawer__body">
          <CatalogFilterPanel facets={facets} filters={filters} onChange={onChange} />
        </div>
        <div className="catalog-drawer__footer">
          <button type="button" className="catalog-btn catalog-btn--ghost" onClick={onClear} disabled={activeCount === 0}>
            Limpiar filtros
          </button>
          <button type="button" className="catalog-btn catalog-btn--primary" onClick={onClose} aria-busy={loading}>
            Ver productos
            {loading
              ? <span className="catalog-spinner" aria-hidden="true" />
              : <span className="catalog-btn__badge">{formatResultCount(resultCount, hasMore)}</span>}
          </button>
        </div>
      </Drawer>
    </MuiThemeScope>
  );
};

export default CatalogFilterDrawer;

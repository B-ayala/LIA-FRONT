import { lazy, Suspense, useRef, useState } from 'react';
import { FiSliders } from 'react-icons/fi';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import {
  CATALOG_SORTS,
  CATALOG_SORT_LABELS,
  EMPTY_FILTERS,
  countActiveFilters,
  type CatalogFacets,
  type CatalogFilters,
  type CatalogSort,
  type FiltersUpdate,
} from '../../../utils/catalogFilters';
import ActiveFilterChips from './ActiveFilterChips';
import CatalogFilterPanel from './CatalogFilterPanel';
import './CatalogFilters.css';

// MUI solo se descarga si alguien abre el bottom sheet en mobile.
const CatalogFilterDrawer = lazy(() => import('./CatalogFilterDrawer'));

const DESKTOP_QUERY = '(min-width: 768px)';

interface CatalogToolbarProps {
  facets: CatalogFacets;
  filters: CatalogFilters;
  onChange: (update: FiltersUpdate) => void;
  /** Hay una consulta en curso: se muestra una barra de progreso fina. */
  loading: boolean;
  /** Productos ya cargados (para el botón "Ver productos" del bottom sheet). */
  resultCount: number;
  hasMore: boolean;
}

const CatalogToolbar = ({ facets, filters, onChange, loading, resultCount, hasMore }: CatalogToolbarProps) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Una vez abierto se mantiene montado para poder animar la salida.
  const [drawerMounted, setDrawerMounted] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const activeCount = countActiveFilters(filters);
  const hasFacets = facets.sizes.length > 0 || facets.colors.length > 0;
  const showFilters = hasFacets || activeCount > 0;
  const clearFilters = () => onChange((current) => ({ ...EMPTY_FILTERS, sort: current.sort }));
  const openDrawer = () => {
    setDrawerMounted(true);
    setDrawerOpen(true);
  };

  return (
    <section className="catalog-toolbar" aria-label="Ordenar y filtrar productos" aria-busy={loading}>
      <div className="catalog-toolbar__bar">
        <div className="catalog-sort">
          <label className="catalog-sort__label" htmlFor="catalog-sort">Ordenar por</label>
          <select
            id="catalog-sort"
            className="catalog-sort__select"
            value={filters.sort}
            onChange={(event) => {
              const sort = event.target.value as CatalogSort;
              onChange((current) => ({ ...current, sort }));
            }}
          >
            {CATALOG_SORTS.map((sort) => (
              <option key={sort} value={sort}>{CATALOG_SORT_LABELS[sort]}</option>
            ))}
          </select>
        </div>
        {showFilters && !isDesktop && (
          <button
            ref={filterButtonRef}
            type="button"
            className="catalog-btn catalog-btn--outline"
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            onClick={openDrawer}
          >
            <FiSliders aria-hidden="true" />
            Filtrar
            {activeCount > 0 && <span key={activeCount} className="catalog-btn__count">({activeCount})</span>}
          </button>
        )}
      </div>
      <div className="catalog-toolbar__progress" data-active={loading} aria-hidden="true" />
      {showFilters && isDesktop && <CatalogFilterPanel facets={facets} filters={filters} onChange={onChange} />}
      <ActiveFilterChips filters={filters} onChange={onChange} onClear={clearFilters} />
      {drawerMounted && !isDesktop && (
        <Suspense fallback={null}>
          <CatalogFilterDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            onExited={() => filterButtonRef.current?.focus()}
            loading={loading}
            resultCount={resultCount}
            hasMore={hasMore}
            facets={facets}
            filters={filters}
            activeCount={activeCount}
            onChange={onChange}
            onClear={clearFilters}
          />
        </Suspense>
      )}
    </section>
  );
};

export default CatalogToolbar;

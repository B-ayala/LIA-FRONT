import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { FiChevronDown } from 'react-icons/fi';
import type { CatalogFacets, CatalogFilters, FiltersUpdate } from '../../../utils/catalogFilters';
import CatalogFilterPanel from './CatalogFilterPanel';
import './CatalogFilters.css';

interface FilterDropdownProps {
  label: string;
  count: number;
  children: ReactNode;
}

const FilterDropdown = ({ label, count, children }: FilterDropdownProps) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="catalog-dropdown" ref={rootRef}>
      <button
        type="button"
        className="catalog-dropdown__trigger"
        data-active={count > 0}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={count > 0 ? `${label}, ${count} ${count === 1 ? 'seleccionado' : 'seleccionados'}` : label}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
        {count > 0 && <span key={count} className="catalog-dropdown__count">{count}</span>}
        <FiChevronDown className="catalog-dropdown__chevron" aria-hidden="true" />
      </button>
      {/* Sin rol propio: el panel ya contiene el grupo con nombre ("Talle" / "Color"); dos anidados se anunciarían dos veces. */}
      <div id={panelId} className="catalog-dropdown__panel" data-open={open}>
        {children}
      </div>
    </div>
  );
};

interface DesktopFilterBarProps {
  facets: CatalogFacets;
  filters: CatalogFilters;
  onChange: (update: FiltersUpdate) => void;
}

/** Desktop: una sola fila compacta con un desplegable por filtro (las opciones no ocupan espacio fijo). */
const DesktopFilterBar = ({ facets, filters, onChange }: DesktopFilterBarProps) => (
  <div className="catalog-filter-bar">
    {facets.sizes.length > 0 && (
      <FilterDropdown label="Talle" count={filters.sizes.length}>
        <CatalogFilterPanel facets={facets} filters={filters} onChange={onChange} only="sizes" />
      </FilterDropdown>
    )}
    {facets.colors.length > 0 && (
      <FilterDropdown label="Color" count={filters.colors.length}>
        <CatalogFilterPanel facets={facets} filters={filters} onChange={onChange} only="colors" />
      </FilterDropdown>
    )}
  </div>
);

export default DesktopFilterBar;

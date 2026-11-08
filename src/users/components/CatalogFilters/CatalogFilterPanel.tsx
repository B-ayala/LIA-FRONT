import type { ReactNode } from 'react';
import { FiCheck } from 'react-icons/fi';
import { parseColorOption } from '../../../utils/constants';
import { toggleValue, type CatalogFacets, type CatalogFilters, type FiltersUpdate } from '../../../utils/catalogFilters';
import './CatalogFilters.css';

interface CatalogFilterPanelProps {
  facets: CatalogFacets;
  filters: CatalogFilters;
  onChange: (update: FiltersUpdate) => void;
  /** Muestra solo un grupo (los desplegables de desktop ya traen su propio título). */
  only?: 'sizes' | 'colors';
}

interface ChipGroupProps {
  id: string;
  title: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  renderLabel: (value: string) => ReactNode;
}

const ChipGroup = ({ id, title, options, selected, onToggle, renderLabel }: ChipGroupProps) => (
  <div className="catalog-filter-group" role="group" aria-labelledby={id}>
    <h3 className="catalog-filter-group__title" id={id}>{title}</h3>
    <div className="catalog-filter-group__chips">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className="catalog-chip"
          aria-pressed={selected.includes(option)}
          onClick={() => onToggle(option)}
        >
          {renderLabel(option)}
          <span className="catalog-chip__check" aria-hidden="true"><FiCheck /></span>
        </button>
      ))}
    </div>
  </div>
);

const renderColorLabel = (value: string) => {
  const { name, hex } = parseColorOption(value);
  return (
    <>
      <span className="catalog-chip__swatch" style={{ backgroundColor: hex }} aria-hidden="true" />
      {name}
    </>
  );
};

const renderSizeLabel = (value: string) => value;

/** Chips de talle y color. Si un grupo no tiene opciones, no se muestra. */
const CatalogFilterPanel = ({ facets, filters, onChange, only }: CatalogFilterPanelProps) => (
  <div className="catalog-filter-panel">
    {facets.sizes.length > 0 && only !== 'colors' && (
      <ChipGroup
        id="catalog-filter-size"
        title="Talle"
        options={facets.sizes}
        selected={filters.sizes}
        onToggle={(size) => onChange((current) => ({ ...current, sizes: toggleValue(current.sizes, size) }))}
        renderLabel={renderSizeLabel}
      />
    )}
    {facets.colors.length > 0 && only !== 'sizes' && (
      <ChipGroup
        id="catalog-filter-color"
        title="Color"
        options={facets.colors}
        selected={filters.colors}
        onToggle={(color) => onChange((current) => ({ ...current, colors: toggleValue(current.colors, color) }))}
        renderLabel={renderColorLabel}
      />
    )}
  </div>
);

export default CatalogFilterPanel;

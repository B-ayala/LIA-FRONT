import { useEffect, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { parseColorOption } from '../../../utils/constants';
import { toggleValue, type CatalogFilters, type FiltersUpdate } from '../../../utils/catalogFilters';
import './ActiveFilterChips.css';

/** Coincide con la duración de `active-chip-out` en ActiveFilterChips.css. */
const EXIT_MS = 180;

interface ChipItem {
  key: string;
  kind: 'sizes' | 'colors';
  value: string;
  label: string;
  hex?: string;
}

interface DisplayedChip {
  item: ChipItem;
  exiting: boolean;
}

interface ActiveFilterChipsProps {
  filters: CatalogFilters;
  onChange: (update: FiltersUpdate) => void;
  onClear: () => void;
}

const buildItems = (filters: CatalogFilters): ChipItem[] => [
  ...filters.sizes.map((value): ChipItem => ({ key: `sizes:${value}`, kind: 'sizes', value, label: `Talle ${value}` })),
  ...filters.colors.map((value): ChipItem => {
    const { name, hex } = parseColorOption(value);
    return { key: `colors:${value}`, kind: 'colors', value, label: name, hex };
  }),
];

/** Los chips quitados siguen montados (`exiting`) un instante para poder animar su salida. */
const mergeExiting = (previous: DisplayedChip[], items: ChipItem[]): DisplayedChip[] => {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const kept = previous.map((chip) => {
    const current = byKey.get(chip.item.key);
    return current ? { item: current, exiting: false } : { item: chip.item, exiting: true };
  });
  const known = new Set(previous.map((chip) => chip.item.key));
  const added = items.filter((item) => !known.has(item.key)).map((item) => ({ item, exiting: false }));
  return [...kept, ...added];
};

const useDisplayedChips = (items: ChipItem[]) => {
  const itemsKey = items.map((item) => item.key).join('|');
  const [displayed, setDisplayed] = useState<DisplayedChip[]>(() => items.map((item) => ({ item, exiting: false })));
  const [seenKey, setSeenKey] = useState(itemsKey);
  if (seenKey !== itemsKey) {
    setSeenKey(itemsKey);
    setDisplayed(mergeExiting(displayed, items));
  }
  const hasExiting = displayed.some((chip) => chip.exiting);
  useEffect(() => {
    if (!hasExiting) return undefined;
    const timer = window.setTimeout(() => setDisplayed((current) => current.filter((chip) => !chip.exiting)), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [hasExiting]);
  return displayed;
};

/** Resumen de los filtros activos: un toque en el chip lo quita. */
const ActiveFilterChips = ({ filters, onChange, onClear }: ActiveFilterChipsProps) => {
  const displayed = useDisplayedChips(buildItems(filters));
  if (displayed.length === 0) return null;
  const hasActive = displayed.some((chip) => !chip.exiting);

  return (
    <div className="active-chips" role="group" aria-label="Filtros activos">
      <ul className="active-chips__list">
        {displayed.map(({ item, exiting }) => (
          <li
            key={item.key}
            className={`active-chips__item${exiting ? ' active-chips__item--exiting' : ''}`}
            aria-hidden={exiting || undefined}
          >
            <button
              type="button"
              className="active-chip"
              aria-label={`Quitar filtro ${item.label}`}
              disabled={exiting}
              onClick={() => onChange((current) => ({ ...current, [item.kind]: toggleValue(current[item.kind], item.value) }))}
            >
              {item.hex && <span className="active-chip__swatch" style={{ backgroundColor: item.hex }} aria-hidden="true" />}
              {item.label}
              <FiX className="active-chip__icon" aria-hidden="true" />
            </button>
          </li>
        ))}
        {hasActive && (
          <li className="active-chips__item">
            <button type="button" className="active-chips__clear" onClick={onClear}>
              Limpiar todo
            </button>
          </li>
        )}
      </ul>
    </div>
  );
};

export default ActiveFilterChips;

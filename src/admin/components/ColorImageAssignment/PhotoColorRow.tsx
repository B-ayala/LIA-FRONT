import { useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { buildCloudinaryUrl } from '../../../utils/cloudinary';
import { parseColorOption } from '../../../utils/constants';
import { MAX_PHOTOS_PER_COLOR, SOURCE_LABEL, type PhotoConflict, type PhotoHint } from './photoSuggestion';
import type { PhotoAnalysis } from './useColorSuggestions';

interface PhotoColorRowProps {
  url: string;
  position: number;
  colorOptions: string[];
  assignedColors: string[];
  /** Colores que ya tienen el máximo de fotos: no admiten una más. */
  fullColors: ReadonlySet<string>;
  /** false si la foto no es de Cloudinary: el backend no admite asociarla a un color. */
  assignable: boolean;
  analysis?: PhotoAnalysis;
  /** null si la foto ya tiene color asignado o no es asignable: lo guardado manda. */
  hint: PhotoHint | null;
  onToggleColor: (color: string) => void;
  onMarkCommon: () => void;
  onApplySuggestion: () => void;
  /** Agrega el color sugerido a los colores del producto y le asigna esta foto. */
  onAddNewColor: (color: string) => void;
  onRetry: () => void;
}

const THUMB_SIZE = 96;

const ColorSwatch = ({ option }: { option: string }) => (
  <span className="cia-swatch" style={{ backgroundColor: parseColorOption(option).hex }} aria-hidden="true" />
);

const ConflictNote = ({ conflict }: { conflict: PhotoConflict }) => (
  <p className="cia-note cia-note--warn">
    <span>
    El nombre del archivo dice <ColorSwatch option={conflict.nameColor} /> {parseColorOption(conflict.nameColor).name}, pero
    la foto parece <ColorSwatch option={conflict.paletteColor} /> {parseColorOption(conflict.paletteColor).name}. Elegí el color a mano.
    </span>
  </p>
);

const AnalysisNote = ({ analysis, hasSuggestion, onRetry }: {
  analysis: PhotoAnalysis;
  hasSuggestion: boolean;
  onRetry: () => void;
}) => {
  if (analysis.status === 'loading') {
    return (
      <p className="cia-note">
        <Loader2 size={16} className="cia-spin" aria-hidden="true" /> Analizando…
      </p>
    );
  }
  if (analysis.status === 'error') {
    return (
      <p className="cia-note cia-note--warn">
        No se pudo analizar. Asignala a mano.
        <button type="button" className="cia-link-btn" onClick={onRetry}>Reintentar</button>
      </p>
    );
  }
  if (analysis.status === 'unanalyzable') {
    return <p className="cia-note">No se puede analizar esta foto (no está en la biblioteca de imágenes). Asignala a mano.</p>;
  }
  return hasSuggestion ? null : <p className="cia-note">Sin sugerencia clara. Asignala a mano.</p>;
};

const PhotoColorRow = ({
  url, position, colorOptions, assignedColors, fullColors, assignable, analysis, hint,
  onToggleColor, onMarkCommon, onApplySuggestion, onAddNewColor, onRetry,
}: PhotoColorRowProps) => {
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());
  const isCommon = assignedColors.length === 0;
  const visibleSuggestion = isCommon && assignable ? hint?.suggestion ?? null : null;
  const conflict = isCommon && assignable ? hint?.conflict ?? null : null;
  const newColor = isCommon && assignable ? hint?.newColor ?? null : null;

  const addNewColor = () => {
    if (!newColor) return;
    onAddNewColor(newColor.color);
    // El chip del color nuevo recién existe en el próximo render.
    requestAnimationFrame(() => chipRefs.current.get(newColor.color)?.focus());
  };
  const suggestionBlocked = visibleSuggestion ? fullColors.has(visibleSuggestion.color) : false;

  const applySuggestion = () => {
    if (!visibleSuggestion) return;
    onApplySuggestion();
    // El bloque de la sugerencia desaparece: el foco pasa al chip del color recién asignado.
    chipRefs.current.get(visibleSuggestion.color)?.focus();
  };

  return (
    <li className="cia-row" aria-busy={analysis?.status === 'loading'}>
      <img
        className="cia-thumb"
        src={buildCloudinaryUrl(url, { width: THUMB_SIZE, height: THUMB_SIZE, crop: 'fill' })}
        alt={`Foto ${position}`}
        width={64}
        height={64}
        loading="lazy"
      />
      <div className="cia-row__body">
        <div className="cia-chips" role="group" aria-label={`Colores de la foto ${position}`}>
          <button
            type="button"
            className={`cia-chip cia-chip--common${isCommon ? ' is-active' : ''}`}
            aria-pressed={isCommon || !assignable}
            onClick={onMarkCommon}
          >
            Común para todos
          </button>
          {colorOptions.map((option) => {
            const active = assignedColors.includes(option);
            const full = !active && fullColors.has(option);
            return (
              <button
                key={option}
                ref={(node) => {
                  if (node) chipRefs.current.set(option, node);
                  else chipRefs.current.delete(option);
                }}
                type="button"
                className={`cia-chip${active ? ' is-active' : ''}`}
                aria-pressed={active}
                disabled={!assignable || full}
                title={full ? `Este color ya tiene ${MAX_PHOTOS_PER_COLOR} fotos (máximo)` : undefined}
                onClick={() => onToggleColor(option)}
              >
                <ColorSwatch option={option} />
                {parseColorOption(option).name}
              </button>
            );
          })}
        </div>
        {!assignable && (
          <p className="cia-note cia-note--warn">
            Solo las fotos subidas a Cloudinary pueden asociarse a un color; esta quedará como común.
          </p>
        )}
        {visibleSuggestion && (
          <div className="cia-suggestion">
            <span className="cia-suggestion__label">
              Sugerido: <ColorSwatch option={visibleSuggestion.color} /> {parseColorOption(visibleSuggestion.color).name}
              <small className="cia-suggestion__source"> ({SOURCE_LABEL[visibleSuggestion.source]})</small>
            </span>
            <button type="button" className="cia-btn cia-btn--small" onClick={applySuggestion} disabled={suggestionBlocked}>
              Aplicar
            </button>
            {suggestionBlocked && (
              <p className="cia-note cia-note--warn">
                {parseColorOption(visibleSuggestion.color).name} ya tiene {MAX_PHOTOS_PER_COLOR} fotos (máximo). Quitale una o dejá esta como común.
              </p>
            )}
          </div>
        )}
        {newColor && (
          <div className="cia-suggestion">
            <span className="cia-suggestion__label">
              Parece <ColorSwatch option={newColor.color} /> {parseColorOption(newColor.color).name}, que el producto todavía no tiene
              <small className="cia-suggestion__source"> ({SOURCE_LABEL[newColor.source]})</small>
            </span>
            <button type="button" className="cia-btn cia-btn--small" onClick={addNewColor}>
              Agregar {parseColorOption(newColor.color).name} y asignar
            </button>
          </div>
        )}
        {conflict && <ConflictNote conflict={conflict} />}
        {isCommon && assignable && analysis && !conflict && (
          <AnalysisNote analysis={analysis} hasSuggestion={Boolean(visibleSuggestion || newColor)} onRetry={onRetry} />
        )}
      </div>
    </li>
  );
};

export default PhotoColorRow;

import { Loader2 } from 'lucide-react';
import { buildCloudinaryUrl } from '../../../utils/cloudinary';
import { parseColorOption } from '../../../utils/constants';
import type { ColorSuggestion } from '../../../utils/imageColors';
import type { PhotoAnalysis } from './useColorSuggestions';

interface PhotoColorRowProps {
  url: string;
  position: number;
  colorOptions: string[];
  assignedColors: string[];
  /** false si la foto no es de Cloudinary: el backend no admite asociarla a un color. */
  assignable: boolean;
  analysis?: PhotoAnalysis;
  suggestion: ColorSuggestion | null;
  onToggleColor: (color: string) => void;
  onMarkCommon: () => void;
  onApplySuggestion: () => void;
  onRetry: () => void;
}

const THUMB_SIZE = 96;

const ColorSwatch = ({ option }: { option: string }) => (
  <span className="cia-swatch" style={{ backgroundColor: parseColorOption(option).hex }} aria-hidden="true" />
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
  url, position, colorOptions, assignedColors, assignable, analysis, suggestion,
  onToggleColor, onMarkCommon, onApplySuggestion, onRetry,
}: PhotoColorRowProps) => {
  const isCommon = assignedColors.length === 0;
  const visibleSuggestion = isCommon && assignable ? suggestion : null;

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
            return (
              <button
                key={option}
                type="button"
                className={`cia-chip${active ? ' is-active' : ''}`}
                aria-pressed={active}
                disabled={!assignable}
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
            </span>
            <button type="button" className="cia-btn cia-btn--small" onClick={onApplySuggestion}>
              Aplicar
            </button>
          </div>
        )}
        {isCommon && assignable && analysis && (
          <AnalysisNote analysis={analysis} hasSuggestion={Boolean(visibleSuggestion)} onRetry={onRetry} />
        )}
      </div>
    </li>
  );
};

export default PhotoColorRow;

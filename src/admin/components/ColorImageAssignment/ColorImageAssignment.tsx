import { useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { markCommon, toggleAssign, type ImagesByOption } from '../../../utils/imagesByColor';
import { parseColorOption } from '../../../utils/constants';
import { isAnalyzableUrl } from '../../../utils/imageColors';
import PhotoColorRow from './PhotoColorRow';
import {
  colorsOfPhoto, countPhotosByColor, getFullPhotoHint, MAX_PHOTOS_PER_COLOR, planApplyAll, type PhotoHint,
} from './photoSuggestion';
import { useColorSuggestions } from './useColorSuggestions';
import './ColorImageAssignment.css';

interface ColorImageAssignmentProps {
  images: string[];
  colorOptions: string[];
  value: ImagesByOption | undefined;
  onChange: (next: ImagesByOption | undefined) => void;
  /** Todos los colores elegibles (paleta fija + guardados): contra ellos se detectan colores nuevos. */
  paletteOptions: string[];
  /** Agrega `color` a los colores del producto y le asigna la foto `url`, en una sola actualización. */
  onAddColorWithPhoto: (color: string, url: string) => void;
  /** false cuando el modal está cerrado o la pestaña no está a la vista: cancela los análisis. */
  enabled: boolean;
}

const photoCountLabel = (count: number): string => {
  if (count === 0) return 'sin fotos propias (muestra todas)';
  const label = `${count} ${count === 1 ? 'foto propia' : 'fotos propias'}`;
  return count >= MAX_PHOTOS_PER_COLOR ? `${label} (máximo)` : label;
};

const ColorImageAssignment = ({
  images, colorOptions: rawColorOptions, value, onChange, paletteOptions, onAddColorWithPhoto, enabled,
}: ColorImageAssignmentProps) => {
  const { results, progress, analyze, retry, cancel } = useColorSuggestions(enabled);
  const photos = useMemo(() => [...new Set(images.map((url) => url.trim()).filter(Boolean))], [images]);
  // Colores repetidos en el texto ("Negro, Negro") se tratan como uno solo.
  const colorOptions = useMemo(() => [...new Set(rawColorOptions)], [rawColorOptions]);
  const hasColors = colorOptions.length > 0;
  const analyzeRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Fotos que el admin marcó como comunes a mano: la detección no vuelve a proponerles un color.
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());

  // Solo se sugiere para fotos comunes y asignables: una asociación guardada nunca se pisa.
  const hints = useMemo(() => {
    const found = new Map<string, PhotoHint>();
    photos.forEach((url) => {
      if (!isAnalyzableUrl(url) || dismissed.has(url) || colorsOfPhoto(value, url, colorOptions).length > 0) return;
      found.set(url, getFullPhotoHint(url, colorOptions, paletteOptions, results[url]));
    });
    return found;
  }, [photos, results, colorOptions, paletteOptions, value, dismissed]);
  const newColorCount = useMemo(() => [...hints.values()].filter((hint) => hint.newColor).length, [hints]);

  const suggestions = useMemo(
    () => [...hints].flatMap(([url, hint]) => (hint.suggestion ? [[url, hint.suggestion] as const] : [])),
    [hints],
  );
  const counts = useMemo(() => countPhotosByColor(value, photos, colorOptions), [value, photos, colorOptions]);
  const fullColors = useMemo(
    () => new Set(colorOptions.filter((color) => (counts.get(color) ?? 0) >= MAX_PHOTOS_PER_COLOR)),
    [colorOptions, counts],
  );
  const applicable = useMemo(() => planApplyAll(suggestions, counts), [suggestions, counts]);

  if (photos.length === 0) {
    return <p className="cia-empty">Agregá fotos primero (pestaña Datos Básicos) para asociarlas a un color.</p>;
  }

  const analyzedCount = photos.filter((url) => results[url]).length;
  const failedAll = !progress && analyzedCount > 0
    && photos.filter((url) => results[url]?.status === 'error').length === photos.filter((url) => results[url]).length;
  const blockedCount = suggestions.length - applicable.length;
  const applyAll = () => {
    onChange(applicable.reduce<ImagesByOption | undefined>((acc, [url, suggestion]) => toggleAssign(acc, suggestion.color, url), value));
    // El botón desaparece al aplicar: el foco no puede quedar en <body>.
    const analyzeButton = analyzeRef.current;
    if (analyzeButton && !analyzeButton.disabled) analyzeButton.focus();
    else titleRef.current?.focus();
  };
  const dismiss = (url: string) => setDismissed((prev) => new Set(prev).add(url));

  let banner = '';
  if (progress) banner = `Analizando ${Math.min(progress.done + 1, progress.total)} de ${progress.total} fotos…`;
  else if (failedAll) banner = 'No pudimos analizar las fotos. Asignalas a mano.';
  else if (applicable.length > 0) banner = `Hay sugerencias para ${applicable.length} de ${photos.length} fotos. Revisalas y aplicalas.`;
  else if (newColorCount > 0) banner = `${newColorCount === 1 ? '1 foto parece' : `${newColorCount} fotos parecen`} de un color que el producto no tiene. Revisalas abajo.`;
  if (!progress && blockedCount > 0) {
    banner = `${banner} ${blockedCount === 1 ? '1 sugerencia no se puede aplicar' : `${blockedCount} sugerencias no se pueden aplicar`}: cada color admite hasta ${MAX_PHOTOS_PER_COLOR} fotos.`.trim();
  }

  return (
    <section className="cia" aria-labelledby="cia-title">
      <h4 id="cia-title" className="cia-title" ref={titleRef} tabIndex={-1}>Fotos por color <small>(opcional)</small></h4>
      <p className="cia-hint">
        Cuando el cliente elige un color, ve las fotos de ese color y las comunes. Las fotos sin color asignado se muestran siempre.
        Sugerimos colores por el nombre del archivo; para más precisión, analizá los colores de las fotos. Si una foto es de un color
        que el producto no tiene, te proponemos agregarlo. Nada se aplica sin tu confirmación.
      </p>
      {!hasColors && (
        <p className="cia-empty">Todavía no elegiste colores: analizá las fotos y te proponemos cuáles agregar, o elegilos arriba.</p>
      )}
      <div className="cia-actions">
        <button
          ref={analyzeRef}
          type="button"
          className="cia-btn"
          disabled={Boolean(progress)}
          onClick={() => analyze(photos)}
        >
          <Sparkles size={16} aria-hidden="true" /> Analizar colores de las fotos
        </button>
        {progress && <button type="button" className="cia-btn cia-btn--ghost" onClick={cancel}>Cancelar</button>}
        {applicable.length > 0 && (
          <button type="button" className="cia-btn cia-btn--primary" onClick={applyAll}>
            Aplicar todas ({applicable.length})
          </button>
        )}
      </div>
      <p className="cia-banner" role="status">{banner}</p>
      {hasColors && (
        <ul className="cia-summary" aria-label="Fotos por color">
          {colorOptions.map((option) => (
            <li key={option} className="cia-summary__item">
              <span className="cia-swatch" style={{ backgroundColor: parseColorOption(option).hex }} aria-hidden="true" />
              <span>
                <strong>{parseColorOption(option).name}:</strong> {photoCountLabel(counts.get(option) ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <ul className="cia-list">
          {photos.map((url, index) => (
            <PhotoColorRow
              key={url}
              url={url}
              position={index + 1}
              colorOptions={colorOptions}
              assignedColors={colorsOfPhoto(value, url, colorOptions)}
              fullColors={fullColors}
              assignable={isAnalyzableUrl(url)}
              analysis={results[url]}
              hint={hints.get(url) ?? null}
              onToggleColor={(color) => {
                const assigned = colorsOfPhoto(value, url, colorOptions);
                // Quitarle a mano su único color es una corrección: no volver a sugerírselo.
                if (assigned.length === 1 && assigned[0] === color) dismiss(url);
                onChange(toggleAssign(value, color, url));
              }}
              onMarkCommon={() => {
                dismiss(url);
                onChange(markCommon(value, url));
              }}
              onApplySuggestion={() => {
                const suggestion = hints.get(url)?.suggestion;
                if (suggestion) onChange(toggleAssign(value, suggestion.color, url));
              }}
              onAddNewColor={(color) => onAddColorWithPhoto(color, url)}
              onRetry={() => retry(url)}
            />
          ))}
      </ul>
    </section>
  );
};

export default ColorImageAssignment;

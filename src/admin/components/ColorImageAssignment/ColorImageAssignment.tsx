import { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { markCommon, toggleAssign, type ImagesByOption } from '../../../utils/imagesByColor';
import { isAnalyzableUrl, suggestForColors, type ColorSuggestion } from '../../../utils/imageColors';
import PhotoColorRow from './PhotoColorRow';
import { useColorSuggestions } from './useColorSuggestions';
import './ColorImageAssignment.css';

interface ColorImageAssignmentProps {
  images: string[];
  colorOptions: string[];
  value: ImagesByOption | undefined;
  onChange: (next: ImagesByOption | undefined) => void;
  /** false cuando el modal está cerrado o la pestaña no está a la vista: cancela los análisis. */
  enabled: boolean;
}

// Solo cuentan los colores vigentes: una asignación a un color ya quitado no debe dejar la foto sin chip activo.
const colorsOfPhoto = (value: ImagesByOption | undefined, url: string, colorOptions: string[]): string[] =>
  Object.entries(value ?? {})
    .filter(([color, urls]) => colorOptions.includes(color) && urls.includes(url))
    .map(([color]) => color);

const ColorImageAssignment = ({ images, colorOptions, value, onChange, enabled }: ColorImageAssignmentProps) => {
  const { results, progress, analyze, retry, cancel } = useColorSuggestions(enabled);
  const photos = useMemo(() => [...new Set(images.map((url) => url.trim()).filter(Boolean))], [images]);
  const hasColors = colorOptions.length > 0;

  const suggestions = useMemo(() => {
    const found = new Map<string, ColorSuggestion>();
    photos.forEach((url) => {
      const analysis = results[url];
      if (analysis?.status !== 'done' || colorsOfPhoto(value, url, colorOptions).length > 0) return;
      const suggestion = suggestForColors(analysis.palette, colorOptions);
      if (suggestion) found.set(url, suggestion);
    });
    return found;
  }, [photos, results, colorOptions, value]);

  if (photos.length === 0) {
    return <p className="cia-empty">Agregá fotos primero (pestaña Datos Básicos) para asociarlas a un color.</p>;
  }

  const analyzedCount = photos.filter((url) => results[url]).length;
  const failedAll = !progress && analyzedCount > 0
    && photos.filter((url) => results[url]?.status === 'error').length === photos.filter((url) => results[url]).length;
  const applyAll = () => {
    onChange([...suggestions].reduce<ImagesByOption | undefined>((acc, [url, s]) => toggleAssign(acc, s.color, url), value));
  };

  let banner = '';
  if (progress) banner = `Analizando ${Math.min(progress.done + 1, progress.total)} de ${progress.total} fotos…`;
  else if (failedAll) banner = 'No pudimos analizar las fotos. Asignalas a mano.';
  else if (analyzedCount > 0 && suggestions.size > 0) banner = `Hay sugerencias para ${suggestions.size} de ${photos.length} fotos. Revisalas y aplicalas.`;

  return (
    <section className="cia" aria-labelledby="cia-title">
      <h4 id="cia-title" className="cia-title">Fotos por color <small>(opcional)</small></h4>
      <p className="cia-hint">
        Cuando el cliente elige un color, ve las fotos de ese color y las comunes. Las fotos sin color asignado se muestran siempre.
      </p>
      {hasColors ? (
        <div className="cia-actions">
          <button
            type="button"
            className="cia-btn"
            disabled={Boolean(progress)}
            onClick={() => analyze(photos)}
          >
            <Sparkles size={16} aria-hidden="true" /> Sugerir colores
          </button>
          {progress && <button type="button" className="cia-btn cia-btn--ghost" onClick={cancel}>Cancelar</button>}
          {suggestions.size > 0 && (
            <button type="button" className="cia-btn cia-btn--primary" onClick={applyAll}>
              Aplicar todas ({suggestions.size})
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="cia-empty">Elegí primero los colores del producto en esta pestaña.</p>
          <button type="button" className="cia-btn" disabled><Sparkles size={16} aria-hidden="true" /> Sugerir colores</button>
        </>
      )}
      <p className="cia-banner" role="status">{banner}</p>
      {hasColors && (
        <ul className="cia-list">
          {photos.map((url, index) => (
            <PhotoColorRow
              key={url}
              url={url}
              position={index + 1}
              colorOptions={colorOptions}
              assignedColors={colorsOfPhoto(value, url, colorOptions)}
              assignable={isAnalyzableUrl(url)}
              analysis={results[url]}
              suggestion={suggestions.get(url) ?? null}
              onToggleColor={(color) => onChange(toggleAssign(value, color, url))}
              onMarkCommon={() => onChange(markCommon(value, url))}
              onApplySuggestion={() => {
                const suggestion = suggestions.get(url);
                if (suggestion) onChange(toggleAssign(value, suggestion.color, url));
              }}
              onRetry={() => retry(url)}
            />
          ))}
        </ul>
      )}
    </section>
  );
};

export default ColorImageAssignment;

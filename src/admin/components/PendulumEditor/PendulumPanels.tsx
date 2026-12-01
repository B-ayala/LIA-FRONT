import { ImagePlus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ColorField, SegmentedField, SliderField, TextField } from '../BannerEditor/controls';
import {
  PENDULUM_LIMITS,
  secondsToShowAllPairs,
  type PendulumDesign,
  type PendulumFont,
  type PendulumPair,
} from '../../../utils/carouselPendulum';

export type PatchPendulum = (patch: Partial<PendulumDesign>) => void;

interface SectionProps {
  design: PendulumDesign;
  onPatch: PatchPendulum;
}

const FONT_OPTIONS: readonly { value: PendulumFont; label: string }[] = [
  { value: 'sans', label: 'La del sitio' },
  { value: 'serif', label: 'Serif' },
];

export const PairsSection = ({ design, onPatch }: SectionProps) => {
  const { pairs } = design;
  const patchPair = (index: number, patch: Partial<PendulumPair>) =>
    onPatch({ pairs: pairs.map((pair, i) => (i === index ? { ...pair, ...patch } : pair)) });

  return (
    <section className="be-panel__section" aria-labelledby="pe-pairs-title">
      <div className="be-panel__heading"><h3 id="pe-pairs-title">Preguntas y respuestas</h3></div>
      <p className="be-field__hint">
        Cada balanceo completo de la ficha muestra el par siguiente. Con frases cortas (hasta ~25 letras) se ven grandes;
        las más largas se achican para entrar.
      </p>
      {pairs.map((pair, index) => (
        <fieldset key={index} className="pe-pair">
          <legend className="pe-pair__legend">
            Par {index + 1}
            <button
              type="button"
              className="be-icon-btn"
              onClick={() => onPatch({ pairs: pairs.filter((_, i) => i !== index) })}
              disabled={pairs.length <= PENDULUM_LIMITS.minPairs}
              aria-label={`Quitar el par ${index + 1}`}
              title="Quitar"
            >
              <Trash2 size={16} />
            </button>
          </legend>
          <TextField label="Pregunta (izquierda)" value={pair.question} maxLength={PENDULUM_LIMITS.maxTextLength} onChange={(question) => patchPair(index, { question })} />
          <TextField label="Respuesta (derecha)" value={pair.answer} maxLength={PENDULUM_LIMITS.maxTextLength} onChange={(answer) => patchPair(index, { answer })} />
        </fieldset>
      ))}
      <button
        type="button"
        className="be-btn be-btn--outline"
        onClick={() => onPatch({ pairs: [...pairs, { question: '', answer: '' }] })}
        disabled={pairs.length >= PENDULUM_LIMITS.maxPairs}
      >
        <Plus size={16} /> Agregar par
      </button>
      {pairs.length >= PENDULUM_LIMITS.maxPairs && (
        <p className="be-field__hint">Llegaste al máximo de {PENDULUM_LIMITS.maxPairs} pares.</p>
      )}
    </section>
  );
};

interface TileSectionProps extends SectionProps {
  onPickLogo: () => void;
}

export const TileSection = ({ design, onPatch, onPickLogo }: TileSectionProps) => (
  <section className="be-panel__section be-panel__section--divided" aria-labelledby="pe-tile-title">
    <div className="be-panel__heading"><h3 id="pe-tile-title">Ficha y cordón</h3></div>
    <div className="be-field">
      <span className="be-field__label">Logo de la ficha</span>
      <p className="be-field__hint">{design.logoUrl ? 'Usando un logo elegido de la galería.' : 'Usando el logo de la tienda.'}</p>
      <div className="be-row">
        <button type="button" className="be-btn be-btn--outline" onClick={onPickLogo}>
          <ImagePlus size={16} /> Elegir otro
        </button>
        {design.logoUrl && (
          <button type="button" className="be-btn be-btn--ghost" onClick={() => onPatch({ logoUrl: null })}>
            <RotateCcw size={16} /> Usar el de la tienda
          </button>
        )}
      </div>
    </div>
    <ColorField label="Color de la ficha" value={design.tileColor} onChange={(tileColor) => onPatch({ tileColor })} />
    <ColorField label="Color del cordón" value={design.cordColor} onChange={(cordColor) => onPatch({ cordColor })} />
  </section>
);

export const TextStyleSection = ({ design, onPatch }: SectionProps) => (
  <section className="be-panel__section be-panel__section--divided" aria-labelledby="pe-text-title">
    <div className="be-panel__heading"><h3 id="pe-text-title">Textos y fondos</h3></div>
    <SegmentedField label="Tipografía" value={design.font} options={FONT_OPTIONS} onChange={(font) => onPatch({ font })} />
    <ColorField label="Fondo de la pregunta" value={design.questionBackground} onChange={(questionBackground) => onPatch({ questionBackground })} />
    <ColorField label="Texto de la pregunta" value={design.questionColor} onChange={(questionColor) => onPatch({ questionColor })} />
    <ColorField label="Fondo de la respuesta" value={design.answerBackground} onChange={(answerBackground) => onPatch({ answerBackground })} />
    <ColorField label="Texto de la respuesta" value={design.answerColor} onChange={(answerColor) => onPatch({ answerColor })} />
  </section>
);

export const MotionSection = ({ design, onPatch }: SectionProps) => (
  <section className="be-panel__section be-panel__section--divided" aria-labelledby="pe-motion-title">
    <div className="be-panel__heading"><h3 id="pe-motion-title">Movimiento</h3></div>
    <SliderField
      label="Duración de cada balanceo"
      value={design.periodSeconds}
      min={PENDULUM_LIMITS.minPeriod}
      max={PENDULUM_LIMITS.maxPeriod}
      step={0.5}
      unit=" s"
      onChange={(periodSeconds) => onPatch({ periodSeconds })}
    />
    <SliderField
      label="Ángulo máximo"
      value={design.maxAngle}
      min={PENDULUM_LIMITS.minAngle}
      max={PENDULUM_LIMITS.maxAngle}
      step={1}
      unit="°"
      onChange={(maxAngle) => onPatch({ maxAngle })}
    />
    <p className="be-field__hint">
      La ficha siempre llega a destapar el texto entero: si el texto es ancho, se abre un poco más que este ángulo.
    </p>
    <SliderField
      label="Freno del aire (amortiguación)"
      value={design.damping}
      min={PENDULUM_LIMITS.minDamping}
      max={PENDULUM_LIMITS.maxDamping}
      step={0.1}
      onChange={(damping) => onPatch({ damping })}
    />
    <p className="be-field__hint">Con más freno se nota más cómo pierde y recupera impulso en cada pasada.</p>
  </section>
);

export const ScreenTimeSection = ({ design, onPatch }: SectionProps) => {
  const neededSeconds = secondsToShowAllPairs(design.pairs.length, design.periodSeconds);
  const showsAllPairs = design.slideSeconds >= neededSeconds;
  return (
    <section className="be-panel__section be-panel__section--divided" aria-labelledby="pe-time-title">
      <div className="be-panel__heading"><h3 id="pe-time-title">Tiempo en pantalla</h3></div>
      <SliderField
        label="Segundos antes de pasar al siguiente slide"
        value={design.slideSeconds}
        min={PENDULUM_LIMITS.minSlideSeconds}
        max={PENDULUM_LIMITS.maxSlideSeconds}
        step={1}
        unit=" s"
        onChange={(slideSeconds) => onPatch({ slideSeconds })}
      />
      <p className={`be-field__hint${showsAllPairs ? '' : ' pe-hint--warning'}`} role={showsAllPairs ? undefined : 'status'}>
        {showsAllPairs
          ? `Solo cambia este slide; el resto del carrusel sigue igual. Alcanza para mostrar los ${design.pairs.length} pares (mínimo ${neededSeconds} s).`
          : `Con ${design.slideSeconds} s no llegan a verse todos los pares: hacen falta al menos ${neededSeconds} s.`}
      </p>
      {!showsAllPairs && (
        <button type="button" className="be-btn be-btn--outline" onClick={() => onPatch({ slideSeconds: neededSeconds })}>
          Usar {neededSeconds} s
        </button>
      )}
    </section>
  );
};

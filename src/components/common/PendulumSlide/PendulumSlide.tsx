import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import { buildPendulumLogoUrl, type PendulumDesign } from '../../../utils/carouselPendulum';
// @ts-expect-error - vite-imagetools query param (512 px: se usa como textura de la ficha 3D)
import defaultLogo from '../../../assets/img/logo.jpeg?w=512&format=webp&quality=85';
import { usePendulumEngine } from './usePendulumEngine';
import './PendulumSlide.css';

interface PendulumSlideProps {
  design: PendulumDesign;
  // 'live' anima con WebGL; 'static' es la miniatura del admin (sin WebGL:
  // varias a la vez agotarían los contextos del navegador).
  mode?: 'live' | 'static';
  // Solo el slide visible del carrusel anima; el resto queda en pausa.
  active?: boolean;
}

const TILE_LABEL = 'Ficha con el logo de la tienda. Arrastrala o usá las flechas para hacerla balancear.';

// Hasta este largo el texto va a tamaño titular; más largo se achica para
// entrar en la franja debajo de la ficha (el admin admite hasta 120).
const FULL_SIZE_CHARS = 20;
const MIN_TEXT_SCALE = 0.4;
const SCALE_EXPONENT = 0.6;

const textStyle = (text: string): CSSProperties => {
  const scale = Math.min(1, Math.max(MIN_TEXT_SCALE, (FULL_SIZE_CHARS / Math.max(1, text.length)) ** SCALE_EXPONENT));
  return { '--pendulum-text-scale': scale.toFixed(2) } as CSSProperties;
};

const PendulumSlide = ({ design, mode = 'live', active = true }: PendulumSlideProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const armRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const reduceMotion = useReducedMotion();
  const animated = mode === 'live' && !reduceMotion && !webglFailed;
  const logoUrl = design.logoUrl ? buildPendulumLogoUrl(design.logoUrl) : defaultLogo;
  const handleSceneFailed = useCallback(() => setWebglFailed(true), []);

  const { pairIndex, sceneStatus, handlers } = usePendulumEngine({
    enabled: animated,
    active,
    design,
    logoUrl,
    rootRef,
    armRef,
    questionRef,
    canvasRef,
    onSceneFailed: handleSceneFailed,
  });

  // Quieto (reduced-motion, sin WebGL o miniatura): siempre el primer par.
  const pair = design.pairs[animated ? pairIndex : 0];
  const style = {
    '--pendulum-question-bg': design.questionBackground,
    '--pendulum-question-color': design.questionColor,
    '--pendulum-answer-bg': design.answerBackground,
    '--pendulum-answer-color': design.answerColor,
    '--pendulum-tile-color': design.tileColor,
    '--pendulum-cord-color': design.cordColor,
  } as CSSProperties;
  const tileClass = `pendulum-tile${sceneStatus === 'ready' ? ' is-3d' : ''}`;
  const tileFace = <img className="pendulum-tile__logo" src={logoUrl} alt="" draggable={false} />;

  return (
    <div
      ref={rootRef}
      className={`pendulum pendulum--${animated ? 'live' : 'static'} pendulum-font--${design.font}`}
      style={style}
    >
      <dl className="pendulum-sr-only">
        {design.pairs.map((item, index) => (
          <div key={index}>
            <dt>{item.question}</dt>
            <dd>{item.answer}</dd>
          </div>
        ))}
      </dl>

      <div className="pendulum-layer pendulum-layer--answer" aria-hidden="true">
        <p key={`a-${pairIndex}`} className="pendulum-text" style={textStyle(pair.answer)}>{pair.answer}</p>
      </div>
      <div ref={questionRef} className="pendulum-layer pendulum-layer--question" aria-hidden="true">
        <p key={`q-${pairIndex}`} className="pendulum-text" style={textStyle(pair.question)}>{pair.question}</p>
      </div>

      {animated && <canvas ref={canvasRef} className="pendulum-canvas" aria-hidden="true" />}

      <div ref={armRef} className="pendulum-arm">
        <span className={`pendulum-cord${sceneStatus === 'ready' ? ' is-3d' : ''}`} aria-hidden="true" />
        {animated ? (
          <button type="button" className={`${tileClass} pendulum-tile--handle`} aria-label={TILE_LABEL} {...handlers}>
            {tileFace}
          </button>
        ) : (
          <span className={tileClass} aria-hidden="true">{tileFace}</span>
        )}
      </div>
    </div>
  );
};

export default PendulumSlide;

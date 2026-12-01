import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { PendulumDesign } from '../../../utils/carouselPendulum';
import type { PendulumLayout } from './pendulumScene';
import { applyPendulumFrame, applyPendulumLayout, computePendulumLayout, computeRevealAngle } from './pendulumLayout';
import { createPendulumState, stepPendulum, type PendulumParams } from './pendulumPhysics';
import { useElementShown } from './useElementShown';
import { usePendulumDrag } from './usePendulumDrag';
import { usePendulumScene } from './usePendulumScene';

interface Options {
  // Animación encendida (no es reduced-motion ni una vista previa estática).
  enabled: boolean;
  // El slide es el visible del carrusel: si no, se pausa sin desmontar.
  active: boolean;
  design: PendulumDesign;
  logoUrl: string;
  rootRef: RefObject<HTMLDivElement | null>;
  armRef: RefObject<HTMLDivElement | null>;
  questionRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onSceneFailed: () => void;
}

const DEG_TO_RAD = Math.PI / 180;
const TWIST_PER_VELOCITY = 0.09;
const MAX_TWIST = 0.45;

const toParams = (design: PendulumDesign, revealAngleRad = 0): PendulumParams => ({
  periodSeconds: design.periodSeconds,
  maxAngleRad: design.maxAngle * DEG_TO_RAD,
  damping: design.damping,
  revealAngleRad,
});

export function usePendulumEngine({ enabled, active, design, logoUrl, rootRef, armRef, questionRef, canvasRef, onSceneFailed }: Options) {
  const paramsRef = useRef<PendulumParams>(toParams(design));
  const stateRef = useRef(createPendulumState(toParams(design)));
  const layoutRef = useRef<PendulumLayout | null>(null);
  const [pairIndex, setPairIndex] = useState(0);
  const shown = useElementShown(rootRef, enabled);
  const { sceneRef, status } = usePendulumScene({
    enabled,
    canvasRef,
    colors: { tile: design.tileColor, cord: design.cordColor },
    logoUrl,
    onFailed: onSceneFailed,
  });
  const { isDragging, handlers } = usePendulumDrag({ rootRef, stateRef, layoutRef, paramsRef });

  // El ángulo que destapa el texto depende de cuánto mide el texto en pantalla:
  // se vuelve a medir al cambiar de par, de diseño o de tamaño.
  const measureReveal = useCallback(() => {
    const root = rootRef.current;
    const layout = layoutRef.current;
    if (!root || !layout) return;
    paramsRef.current = { ...paramsRef.current, revealAngleRad: computeRevealAngle(root, layout) };
  }, [rootRef]);

  useEffect(() => {
    paramsRef.current = toParams(design, paramsRef.current.revealAngleRad);
  }, [design]);

  const visiblePairIndex = pairIndex % design.pairs.length;
  useEffect(() => {
    if (enabled) measureReveal();
  }, [enabled, measureReveal, visiblePairIndex, design]);

  const draw = useCallback(() => {
    const layout = layoutRef.current;
    const arm = armRef.current;
    const questionLayer = questionRef.current;
    if (!layout || !arm || !questionLayer) return;
    const { angle, velocity } = stateRef.current;
    applyPendulumFrame({ arm, questionLayer }, layout, angle);
    const twist = Math.max(-MAX_TWIST, Math.min(MAX_TWIST, velocity * TWIST_PER_VELOCITY));
    sceneRef.current?.render(angle, twist);
  }, [armRef, questionRef, sceneRef]);

  // Tamaño real del slide: cambia al rotar el teléfono o redimensionar. Depende
  // de `status` a propósito: al quedar lista la escena se vuelve a observar, y
  // el primer aviso del observer le pasa el tamaño a la escena nueva.
  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width === 0 || height === 0) return;
      const layout = computePendulumLayout(width, height);
      layoutRef.current = layout;
      applyPendulumLayout(root, layout);
      sceneRef.current?.resize(layout);
      measureReveal();
      draw();
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [enabled, rootRef, sceneRef, draw, measureReveal, status]);

  // Al pasar a modo quieto (p. ej. falló WebGL) se borra lo que el loop dejó
  // escrito en línea, para que mande el CSS del layout estático.
  useEffect(() => {
    if (enabled) return;
    armRef.current?.style.removeProperty('transform');
    questionRef.current?.style.removeProperty('clip-path');
    ['--pendulum-pivot-x', '--pendulum-cord', '--pendulum-tile'].forEach((name) => rootRef.current?.style.removeProperty(name));
  }, [enabled, armRef, questionRef, rootRef]);

  const running = enabled && active && shown;
  useEffect(() => {
    if (!running) return undefined;
    let frameId = 0;
    let lastTime: number | null = null;

    const tick = (time: number) => {
      const seconds = lastTime === null ? 0 : (time - lastTime) / 1000;
      lastTime = time;
      if (!isDragging() && stepPendulum(stateRef.current, paramsRef.current, seconds).completedSwing) {
        setPairIndex((index) => index + 1);
      }
      draw();
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [running, draw, isDragging]);

  return {
    pairIndex: visiblePairIndex,
    sceneStatus: status,
    handlers,
  };
}

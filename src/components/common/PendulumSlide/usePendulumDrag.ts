import { useCallback, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { PendulumLayout } from './pendulumScene';
import {
  clampDragAngle,
  clampReleaseVelocity,
  naturalFrequency,
  releasePendulum,
  type PendulumParams,
  type PendulumState,
} from './pendulumPhysics';

interface DragSession {
  pointerId: number;
  // Diferencia entre el ángulo del puntero y el de la ficha al agarrarla: sin
  // esto, agarrarla de un costado la haría saltar.
  grabOffset: number;
  lastAngle: number;
  lastTime: number;
  velocity: number;
}

interface Options {
  rootRef: RefObject<HTMLElement | null>;
  stateRef: RefObject<PendulumState>;
  layoutRef: RefObject<PendulumLayout | null>;
  paramsRef: RefObject<PendulumParams>;
}

// Suaviza la velocidad del lanzamiento: un solo evento de puntero es ruidoso.
const VELOCITY_SMOOTHING = 0.6;
const KEY_PUSH = 1.6;

export function usePendulumDrag({ rootRef, stateRef, layoutRef, paramsRef }: Options) {
  const dragRef = useRef<DragSession | null>(null);

  const pointerAngle = useCallback((event: PointerEvent): number | null => {
    const root = rootRef.current;
    const layout = layoutRef.current;
    if (!root || !layout) return null;
    const rect = root.getBoundingClientRect();
    return Math.atan2(event.clientX - rect.left - layout.pivotX, event.clientY - rect.top);
  }, [rootRef, layoutRef]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    const angle = pointerAngle(event);
    if (angle === null || dragRef.current) return;
    // La ficha se queda con el puntero: ni el carrusel ni el scroll lo ven.
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      grabOffset: angle - stateRef.current.angle,
      lastAngle: stateRef.current.angle,
      lastTime: event.timeStamp,
      velocity: 0,
    };
  }, [pointerAngle, stateRef]);

  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const angle = pointerAngle(event);
    if (!drag || drag.pointerId !== event.pointerId || angle === null) return;
    event.stopPropagation();
    const nextAngle = clampDragAngle(angle - drag.grabOffset);
    const elapsed = (event.timeStamp - drag.lastTime) / 1000;
    if (elapsed > 0) {
      const instant = (nextAngle - drag.lastAngle) / elapsed;
      drag.velocity = VELOCITY_SMOOTHING * drag.velocity + (1 - VELOCITY_SMOOTHING) * instant;
    }
    drag.lastAngle = nextAngle;
    drag.lastTime = event.timeStamp;
    stateRef.current.angle = nextAngle;
    stateRef.current.velocity = 0;
  }, [pointerAngle, stateRef]);

  const endDrag = useCallback((event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    releasePendulum(stateRef.current, drag.lastAngle, drag.velocity, naturalFrequency(paramsRef.current.periodSeconds));
  }, [stateRef, paramsRef]);

  // Accesible por teclado: flechas para empujarla, Enter/Espacio para darle
  // impulso hacia donde ya va.
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    const state = stateRef.current;
    const pushes: Record<string, number> = {
      ArrowLeft: -KEY_PUSH,
      ArrowRight: KEY_PUSH,
      Enter: (Math.sign(state.velocity) || 1) * KEY_PUSH,
      ' ': (Math.sign(state.velocity) || 1) * KEY_PUSH,
    };
    const push = pushes[event.key];
    if (push === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    releasePendulum(state, state.angle, clampReleaseVelocity(state.velocity + push), naturalFrequency(paramsRef.current.periodSeconds));
  }, [stateRef, paramsRef]);

  const isDragging = useCallback(() => dragRef.current !== null, []);

  return {
    isDragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, onKeyDown },
  };
}

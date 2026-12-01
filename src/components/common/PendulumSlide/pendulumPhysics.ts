// Péndulo simple amortiguado: θ'' = -ω0²·sin θ - c·θ'. Ángulos en radianes,
// positivo = la ficha se va a la derecha.

export interface PendulumParams {
  periodSeconds: number;
  maxAngleRad: number;
  damping: number;
}

export interface PendulumState {
  angle: number;
  velocity: number;
  // Amplitud del último extremo alcanzado: decide cuándo darle otro empujón.
  lastAmplitude: number;
}

export interface StepResult {
  // Se completó un balanceo (ida y vuelta): toca el siguiente par de textos.
  completedSwing: boolean;
}

const SUBSTEP_SECONDS = 1 / 240;
// Tras una pestaña en segundo plano o un frame trabado, no se simula el hueco:
// la ficha saltaría a una posición arbitraria.
const MAX_FRAME_SECONDS = 1 / 20;
// Por debajo de esta fracción de la amplitud máxima la ficha recibe un empujón
// en el punto más bajo, como alguien que la vuelve a impulsar al pasar.
const REPUSH_THRESHOLD = 0.55;
// El empujón no devuelve siempre la misma amplitud: así no se ve un loop.
const REPUSH_MIN = 0.82;
const REPUSH_SPREAD = 0.18;
const MAX_DRAG_ANGLE_RAD = (80 * Math.PI) / 180;
const MAX_RELEASE_VELOCITY = 9;

export const naturalFrequency = (periodSeconds: number): number => (2 * Math.PI) / periodSeconds;

// Velocidad en el punto más bajo para llegar a una amplitud dada (conservación de energía).
const velocityForAmplitude = (amplitude: number, omega0: number): number => 2 * omega0 * Math.sin(amplitude / 2);

export function createPendulumState(params: PendulumParams): PendulumState {
  return { angle: params.maxAngleRad, velocity: 0, lastAmplitude: params.maxAngleRad };
}

function substep(state: PendulumState, omega0: number, damping: number, dt: number): void {
  const acceleration = -omega0 * omega0 * Math.sin(state.angle) - damping * state.velocity;
  // Euler semi-implícito: estable con pasos fijos y no inventa energía.
  state.velocity += acceleration * dt;
  state.angle += state.velocity * dt;
}

function repushIfTired(state: PendulumState, params: PendulumParams, omega0: number, previousAngle: number): void {
  const crossedBottom = Math.sign(previousAngle) !== Math.sign(state.angle) && state.angle !== 0;
  if (!crossedBottom || state.lastAmplitude >= params.maxAngleRad * REPUSH_THRESHOLD) return;
  const target = params.maxAngleRad * (REPUSH_MIN + Math.random() * REPUSH_SPREAD);
  const direction = Math.sign(state.velocity) || 1;
  state.velocity = direction * velocityForAmplitude(target, omega0);
  state.lastAmplitude = target;
}

// Muta `state` (se llama en cada frame; evita crear objetos por frame).
export function stepPendulum(state: PendulumState, params: PendulumParams, frameSeconds: number): StepResult {
  const omega0 = naturalFrequency(params.periodSeconds);
  let remaining = Math.min(frameSeconds, MAX_FRAME_SECONDS);
  let completedSwing = false;

  while (remaining > 0) {
    const dt = Math.min(SUBSTEP_SECONDS, remaining);
    const previousAngle = state.angle;
    const previousVelocity = state.velocity;
    substep(state, omega0, params.damping, dt);

    const reachedExtreme = previousVelocity !== 0 && Math.sign(previousVelocity) !== Math.sign(state.velocity);
    if (reachedExtreme) {
      state.lastAmplitude = Math.abs(state.angle);
      // Un balanceo completo termina cada vez que vuelve al extremo derecho.
      if (state.angle > 0) completedSwing = true;
    }
    repushIfTired(state, params, omega0, previousAngle);
    remaining -= dt;
  }

  return { completedSwing };
}

export const clampDragAngle = (angle: number): number =>
  Math.max(-MAX_DRAG_ANGLE_RAD, Math.min(MAX_DRAG_ANGLE_RAD, angle));

export const clampReleaseVelocity = (velocity: number): number =>
  Math.max(-MAX_RELEASE_VELOCITY, Math.min(MAX_RELEASE_VELOCITY, velocity));

// Al soltar, la amplitud a la que llega define si conviene empujar más tarde.
export function releasePendulum(state: PendulumState, angle: number, velocity: number, omega0: number): void {
  state.angle = clampDragAngle(angle);
  state.velocity = clampReleaseVelocity(velocity);
  const energy = 0.5 * state.velocity * state.velocity + omega0 * omega0 * (1 - Math.cos(state.angle));
  const cosAmplitude = Math.max(-1, 1 - energy / (omega0 * omega0));
  state.lastAmplitude = Math.acos(cosAmplitude);
}

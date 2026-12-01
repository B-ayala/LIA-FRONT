import type { PendulumLayout } from './pendulumScene';

const TILE_FRACTION = { mobile: 0.26, desktop: 0.2 } as const;
const CORD_FRACTION = { mobile: 0.36, desktop: 0.4 } as const;
const MIN_TILE_PX = 64;
const MAX_TILE_PX = 190;

export function computePendulumLayout(width: number, height: number): PendulumLayout {
  // Vertical = mobile, igual que la regla del CSS: vale también para la vista previa del editor.
  const device = height > width ? 'mobile' : 'desktop';
  const tileSize = Math.min(MAX_TILE_PX, Math.max(MIN_TILE_PX, Math.min(width, height) * TILE_FRACTION[device]));
  return { width, height, pivotX: width / 2, cordLength: height * CORD_FRACTION[device], tileSize };
}

export interface PendulumDom {
  arm: HTMLElement;
  questionLayer: HTMLElement;
}

// Lo que cambia en cada frame se escribe directo en el DOM: pasar por estado
// de React re-renderizaría el slide 60 veces por segundo.
//
// La pregunta queda a la izquierda de la recta del cordón, prolongada hasta el
// borde inferior del slide; la respuesta (debajo) asoma del otro lado.
export function applyPendulumFrame(dom: PendulumDom, layout: PendulumLayout, angle: number): void {
  const { pivotX, height } = layout;
  const bottomX = pivotX + height * Math.tan(angle);
  dom.questionLayer.style.clipPath = `polygon(0 0, ${pivotX}px 0, ${bottomX}px ${height}px, 0 ${height}px)`;
  // CSS gira en sentido horario y la física usa positivo = hacia la derecha.
  dom.arm.style.transform = `rotate(${-angle}rad)`;
}

// Aire entre el cordón y la letra más cercana cuando el texto ya se destapó.
const REVEAL_MARGIN_PX = 16;

const textRect = (root: HTMLElement, layer: 'question' | 'answer'): DOMRect | null =>
  root.querySelector<HTMLElement>(`.pendulum-layer--${layer} .pendulum-text`)?.getBoundingClientRect() ?? null;

// Ángulo mínimo para que, en cada extremo, el cordón quede entero al costado
// del texto: a la derecha de toda la pregunta, o a la izquierda de toda la
// respuesta. El cordón es una recta que sale del pivote, así que el punto más
// exigente es el borde superior del texto (ahí la recta se apartó menos).
export function computeRevealAngle(root: HTMLElement, layout: PendulumLayout): number {
  const rootRect = root.getBoundingClientRect();
  const question = textRect(root, 'question');
  const answer = textRect(root, 'answer');
  if (!question || !answer) return 0;

  const angleToClear = (horizontalGap: number, top: number): number =>
    top > 0 ? Math.atan(Math.max(0, horizontalGap + REVEAL_MARGIN_PX) / top) : 0;
  const questionAngle = angleToClear(question.right - rootRect.left - layout.pivotX, question.top - rootRect.top);
  const answerAngle = angleToClear(layout.pivotX - (answer.left - rootRect.left), answer.top - rootRect.top);
  return Math.max(questionAngle, answerAngle);
}

export function applyPendulumLayout(root: HTMLElement, layout: PendulumLayout): void {
  root.style.setProperty('--pendulum-pivot-x', `${layout.pivotX}px`);
  root.style.setProperty('--pendulum-cord', `${layout.cordLength}px`);
  root.style.setProperty('--pendulum-tile', `${layout.tileSize}px`);
}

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

export function applyPendulumLayout(root: HTMLElement, layout: PendulumLayout): void {
  root.style.setProperty('--pendulum-pivot-x', `${layout.pivotX}px`);
  root.style.setProperty('--pendulum-cord', `${layout.cordLength}px`);
  root.style.setProperty('--pendulum-tile', `${layout.tileSize}px`);
}

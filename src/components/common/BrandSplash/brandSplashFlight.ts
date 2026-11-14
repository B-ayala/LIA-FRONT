export const BRAND_ANCHOR_SELECTOR = '[data-brand-anchor]';
export const SPLASH_ATTRIBUTE = 'data-splash';

const FLIGHT_MS = 1000;
const FLIGHT_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';
const FADE_ONLY_MS = 400;
const AMBIENT_FADE_MS = 300;
const LANDING_CROSSFADE_MS = 180;
const MID_FLIGHT_LIFT_PX = 60;
const MID_FLIGHT_TILT_DEG = 8;
// El logo del navbar es una imagen con margen blanco: las letras ocupan ~2/3 de su ancho.
const LOGO_INK_WIDTH_RATIO = 0.66;
const LANDED_COLOR = '#08090a';

export interface SplashElements {
  overlay: HTMLElement;
  background: HTMLElement;
  stage: HTMLElement;
  word: HTMLElement;
  firstLetter: HTMLElement | null;
  ambient: HTMLElement[];
}

const finished = (animation: Animation): Promise<void> =>
  animation.finished.then(() => undefined, () => undefined);

const findVisibleAnchor = (): DOMRect | null => {
  for (const anchor of document.querySelectorAll<HTMLElement>(BRAND_ANCHOR_SELECTOR)) {
    const rect = anchor.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect;
  }
  return null;
};

const fadeOut = (element: HTMLElement, duration: number): Promise<void> =>
  finished(element.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' }));

const flightKeyframes = (dx: number, dy: number, scale: number): Keyframe[] => {
  const frame = (progress: number, lift: number, tilt: number) =>
    `perspective(900px) translate3d(${dx * progress}px, ${dy * progress}px, ${lift}px) ` +
    `rotateY(${360 * progress}deg) rotateX(${tilt}deg) scale(${1 + (scale - 1) * progress})`;

  return [
    { transform: frame(0, 0, 0) },
    { transform: frame(0.5, MID_FLIGHT_LIFT_PX, MID_FLIGHT_TILT_DEG) },
    { transform: frame(1, 0, 0), color: LANDED_COLOR },
  ];
};

const flyToAnchor = async (elements: SplashElements, anchor: DOMRect): Promise<void> => {
  const { stage, word, firstLetter, background, ambient } = elements;

  // El balanceo en perspectiva distorsiona la medición: se congela, se mide plano y
  // después se anima desde donde estaba hasta `none` para que no se vea el salto.
  const swayTransform = getComputedStyle(stage).transform;
  stage.style.animation = 'none';
  stage.style.transform = 'none';
  const origin = word.getBoundingClientRect();

  const scale = (anchor.width * LOGO_INK_WIDTH_RATIO) / origin.width;
  const dx = anchor.left + anchor.width / 2 - (origin.left + origin.width / 2);
  const dy = anchor.top + anchor.height / 2 - (origin.top + origin.height / 2);
  const timing: KeyframeAnimationOptions = { duration: FLIGHT_MS, easing: FLIGHT_EASING, fill: 'forwards' };

  ambient.forEach((element) => void fadeOut(element, AMBIENT_FADE_MS));
  stage.animate([{ transform: swayTransform }, { transform: 'none' }], timing);
  firstLetter?.animate([{}, { color: LANDED_COLOR }], timing);
  void fadeOut(background, FLIGHT_MS);
  await finished(word.animate(flightKeyframes(dx, dy, scale), timing));
};

/**
 * Salida del splash: la palabra vuela hasta el logo del navbar y se funde con él.
 * Sin ancla visible (rutas sin navbar, buscador mobile abierto) solo se desvanece.
 */
export const runSplashExit = async (elements: SplashElements): Promise<void> => {
  const anchor = findVisibleAnchor();
  const canAnimate = typeof elements.word.animate === 'function';

  if (!anchor || !canAnimate) {
    if (canAnimate) await fadeOut(elements.overlay, FADE_ONLY_MS);
    return;
  }

  await flyToAnchor(elements, anchor);
  // El logo real aparece justo debajo de la palabra ya aterrizada y recién ahí se retira.
  document.documentElement.removeAttribute(SPLASH_ATTRIBUTE);
  await fadeOut(elements.word, LANDING_CROSSFADE_MS);
};

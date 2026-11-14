import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { runSplashExit, SPLASH_ATTRIBUTE } from './brandSplashFlight';
import './BrandSplash.css';

const BRAND_NAME = 'LIA';
const BRAND_LETTERS = Array.from(BRAND_NAME);
const MIN_VISIBLE_MS = 2200;
// `load` espera a todas las imágenes: con red muy lenta el splash no puede quedar colgado.
const MAX_WAIT_MS = 6000;
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

interface BrandSplashProps {
  /** La app ya resolvió sus tareas de arranque (ruta y layout montados). */
  ready: boolean;
  onDone: () => void;
}

const wait = (ms: number) => new Promise<void>((resolve) => { globalThis.setTimeout(resolve, ms); });

const windowLoaded = () => new Promise<void>((resolve) => {
  if (document.readyState === 'complete') resolve();
  else window.addEventListener('load', () => resolve(), { once: true });
});

const pageSettled = (): Promise<unknown> => Promise.race([
  Promise.all([document.fonts?.ready, windowLoaded(), wait(MIN_VISIBLE_MS)]),
  wait(MAX_WAIT_MS),
]);

const BrandSplash = ({ ready, onDone }: BrandSplashProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);
  const exitStartedRef = useRef(false);
  const [settled, setSettled] = useState(false);
  const leaving = ready && settled;

  useEffect(() => {
    let cancelled = false;
    document.documentElement.setAttribute(SPLASH_ATTRIBUTE, '');
    void pageSettled().then(() => { if (!cancelled) setSettled(true); });
    return () => {
      cancelled = true;
      document.documentElement.removeAttribute(SPLASH_ATTRIBUTE);
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !globalThis.matchMedia(FINE_POINTER_QUERY).matches) return;
    let frame = 0;
    const onPointerMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        scene.style.setProperty('--splash-origin-x', `${(event.clientX / window.innerWidth) * 100}%`);
        scene.style.setProperty('--splash-origin-y', `${(event.clientY / window.innerHeight) * 100}%`);
      });
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  // Corre después del render de `leaving`: las letras ya están quietas y se pueden medir.
  useEffect(() => {
    const overlay = overlayRef.current;
    const background = backgroundRef.current;
    const stage = stageRef.current;
    const word = wordRef.current;
    if (!leaving || exitStartedRef.current || !overlay || !background || !stage || !word) return;
    exitStartedRef.current = true;
    void runSplashExit({
      overlay,
      background,
      stage,
      word,
      firstLetter: word.querySelector<HTMLElement>('.brand-splash__letter'),
      ambient: Array.from(stage.querySelectorAll<HTMLElement>('.brand-splash__ring, .brand-splash__line')),
    }).then(onDone);
  }, [leaving, onDone]);

  return (
    <div
      ref={overlayRef}
      className={`brand-splash${leaving ? ' brand-splash--leaving' : ''}`}
      role="status"
      aria-label={`Cargando ${BRAND_NAME}`}
    >
      <div ref={backgroundRef} className="brand-splash__background" />
      <div ref={sceneRef} className="brand-splash__scene" aria-hidden="true">
        <div ref={stageRef} className="brand-splash__stage">
          <span className="brand-splash__ring brand-splash__ring--outer" />
          <span className="brand-splash__ring brand-splash__ring--middle" />
          <span className="brand-splash__ring brand-splash__ring--inner" />
          <span ref={wordRef} className="brand-splash__word">
            {BRAND_LETTERS.map((letter, index) => (
              <span
                key={`${letter}-${index}`}
                className="brand-splash__letter"
                style={{ '--i': index } as CSSProperties}
              >
                {letter}
              </span>
            ))}
          </span>
          <span className="brand-splash__line" />
        </div>
      </div>
    </div>
  );
};

export default BrandSplash;

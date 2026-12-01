import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PendulumScene, PendulumSceneColors } from './pendulumScene';

export type SceneStatus = 'idle' | 'loading' | 'ready' | 'failed';

interface Options {
  enabled: boolean;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  colors: PendulumSceneColors;
  logoUrl: string;
  onFailed: () => void;
}

// Three.js se descarga recién acá (import dinámico): una visita sin slide
// péndulo no paga sus ~150 KB.
export function usePendulumScene({ enabled, canvasRef, colors, logoUrl, onFailed }: Options) {
  const onFailedRef = useRef(onFailed);
  useEffect(() => {
    onFailedRef.current = onFailed;
  }, [onFailed]);
  const sceneRef = useRef<PendulumScene | null>(null);
  const [status, setStatus] = useState<SceneStatus>('idle');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!enabled || !canvas) return undefined;
    let cancelled = false;
    setStatus('loading');

    import('./pendulumScene')
      .then(({ createPendulumScene }) => {
        if (cancelled) return;
        try {
          sceneRef.current = createPendulumScene(canvas);
          setStatus('ready');
        } catch {
          // Sin WebGL (desactivado, GPU en lista negra, contexto agotado): fallback estático.
          setStatus('failed');
          onFailedRef.current();
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('failed');
        onFailedRef.current();
      });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setStatus('idle');
    };
  }, [enabled, canvasRef]);

  const { tile, cord } = colors;
  useEffect(() => {
    if (status === 'ready') sceneRef.current?.setColors({ tile, cord });
  }, [status, tile, cord]);

  useEffect(() => {
    if (status === 'ready') sceneRef.current?.setLogo(logoUrl);
  }, [status, logoUrl]);

  return { sceneRef, status };
}

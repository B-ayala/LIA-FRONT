import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { resolveFailure, shouldProbeSrc } from './fadeImageLogic';
import './FadeImage.css';

interface FadeImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError' | 'onLoad'> {
  src: string;
  /** Se usa si `src` no carga (foto borrada o URL vieja); evita el ícono de imagen rota. */
  fallbackSrc?: string;
}

/**
 * Imagen que, al cambiar `src`, mantiene la anterior hasta que la nueva carga y recién ahí
 * la funde; mientras la primera carga muestra un fondo neutro.
 */
const FadeImage = ({ src, fallbackSrc, className = '', alt, ...rest }: FadeImageProps) => {
  const [shown, setShown] = useState(src);
  const [loadedSrc, setLoadedSrc] = useState('');
  // Foto que ya falló: no se vuelve a probar hasta que la prop `src` cambie (evita el bucle con fallback).
  const [failedSrc, setFailedSrc] = useState('');
  const [lastSrc, setLastSrc] = useState(src);
  if (lastSrc !== src) {
    setLastSrc(src);
    setFailedSrc('');
  }

  useEffect(() => {
    if (!shouldProbeSrc(src, shown, failedSrc)) return;
    const probe = new Image();
    probe.onload = () => setShown(src);
    probe.onerror = () => {
      const failure = resolveFailure(src, fallbackSrc);
      setFailedSrc(failure.failedSrc);
      setShown(failure.nextShown ?? src);
    };
    probe.src = src;
    return () => {
      probe.onload = null;
      probe.onerror = null;
    };
  }, [src, shown, failedSrc, fallbackSrc]);

  const handleError = () => {
    const failure = resolveFailure(shown, fallbackSrc);
    if (failure.nextShown === undefined) {
      setLoadedSrc(shown);
      return;
    }
    setFailedSrc(failure.failedSrc);
    setShown(failure.nextShown);
  };

  const isLoaded = loadedSrc === shown;
  return (
    <img
      {...rest}
      key={shown}
      src={shown}
      alt={alt}
      className={`${className} fade-image${isLoaded ? ' fade-image--loaded' : ''}`}
      onLoad={() => setLoadedSrc(shown)}
      onError={handleError}
    />
  );
};

export default FadeImage;

import { useState, type ReactNode } from 'react';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/cloudinary';
import { useInitialLoadTask } from '../../../components/common/InitialLoad/InitialLoadProvider';
import { getGalleryImageAttrs, getThumbnailUrl } from './galleryImage';
import './ProductGallery.css';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface ProductGalleryProps {
  productName: string;
  images: string[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  onZoom: () => void;
  badge?: ReactNode;
}

const prefersReducedMotion = (): boolean =>
  typeof globalThis.matchMedia === 'function' && globalThis.matchMedia(REDUCED_MOTION_QUERY).matches;

const ProductGallery = ({ productName, images, currentIndex, onSelect, onPrevious, onNext, onZoom, badge }: ProductGalleryProps) => {
  const current = images[currentIndex] ?? '';
  // Última foto ya cargada: se mantiene a la vista hasta que la nueva termine de cargar y funda encima.
  const [shown, setShown] = useState('');
  const [arrived, setArrived] = useState('');
  // Fotos que no cargaron (borradas en Cloudinary, link mal): se muestran como "Sin imagen".
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const markFailed = (url: string) =>
    setFailed((prev) => (prev.has(url) ? prev : new Set(prev).add(url)));
  const baseUrl = shown || current;
  const isSwapping = current !== '' && baseUrl !== current;
  const isFirstLoading = current !== '' && shown === '';
  // `arrived` solo vale mientras dura el cambio: si no, al volver a elegir una foto ya vista no habría skeleton.
  if (!isSwapping && arrived !== '') setArrived('');

  // Solo la carga inicial bloquea el loader global; cambiar de color/foto nunca lo vuelve a mostrar.
  useInitialLoadTask('route-image', isFirstLoading);

  const commit = (url: string) => {
    setShown(url);
    setArrived('');
  };

  const handleIncomingLoad = () => {
    if (prefersReducedMotion()) commit(current);
    else setArrived(current);
  };

  const attrs = (url: string) => ({
    ...(failed.has(url) ? { src: PRODUCT_IMAGE_PLACEHOLDER } : getGalleryImageAttrs(url)),
    alt: productName,
    width: 600,
    height: 800,
  });
  const isLoading = isFirstLoading || (isSwapping && arrived !== current);
  const multiple = images.length > 1;

  return (
    <div className="product-detail__gallery">
      <div className="gallery__main" aria-busy={isLoading}>
        {isLoading && <div className={`gallery__skeleton skeleton${isSwapping ? ' gallery__skeleton--overlay' : ''}`} aria-hidden="true" />}
        {baseUrl && (
          <img
            {...attrs(baseUrl)}
            className="gallery__image"
            onClick={onZoom}
            onLoad={() => { if (!shown) commit(baseUrl); }}
            onError={() => {
              markFailed(baseUrl);
              if (!shown) commit(baseUrl);
            }}
          />
        )}
        {isSwapping && (
          <img
            key={current}
            {...attrs(current)}
            className={`gallery__image gallery__image--incoming${arrived === current ? ' gallery__image--arrived' : ''}`}
            onClick={onZoom}
            onLoad={handleIncomingLoad}
            onError={() => {
              markFailed(current);
              commit(current);
            }}
            onAnimationEnd={() => commit(current)}
          />
        )}
        {multiple && (
          <>
            <button type="button" className="gallery__arrow gallery__arrow--left" onClick={onPrevious} aria-label="Foto anterior">‹</button>
            <button type="button" className="gallery__arrow gallery__arrow--right" onClick={onNext} aria-label="Foto siguiente">›</button>
          </>
        )}
        {badge}
      </div>

      {images.length > 0 && (
        <>
          <div className="gallery__thumbnails" role="group" aria-label="Fotos del producto">
            {images.map((url, index) => (
              <button
                key={url}
                type="button"
                className={`thumbnail${index === currentIndex ? ' thumbnail--active' : ''}`}
                style={{ animationDelay: `${Math.min(index, 6) * 30}ms` }}
                onClick={() => onSelect(index)}
                aria-label={`Ver foto ${index + 1} de ${images.length}`}
                aria-current={index === currentIndex}
              >
                <img
                  src={failed.has(url) ? PRODUCT_IMAGE_PLACEHOLDER : getThumbnailUrl(url)}
                  alt=""
                  width={80}
                  height={107}
                  loading="lazy"
                  decoding="async"
                  onError={() => markFailed(url)}
                />
              </button>
            ))}
          </div>

          <div className="gallery__indicators">
            {images.map((url, index) => (
              <button
                key={url}
                type="button"
                className={`indicator${index === currentIndex ? ' indicator--active' : ''}`}
                onClick={() => onSelect(index)}
                aria-label={`Ir a la foto ${index + 1}`}
                aria-current={index === currentIndex}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default ProductGallery;

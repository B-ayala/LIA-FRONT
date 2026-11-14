import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Product } from '../../../types/product';
import { getGalleryImages, getImageForSelection, getColorOptions } from '../../../utils/imagesByColor';
import { findColorOption } from '../../../utils/colorSelection';
import { runWhenIdle } from '../../../utils/runWhenIdle';
import { preloadGalleryImage } from './galleryImage';

const IDLE_PRELOAD_DELAY_MS = 1500;
// Al pasar el mouse solo se precargan las primeras fotos: el resto se pide cuando el color se elige.
const HOVER_PRELOAD_LIMIT = 2;

/**
 * Galería del detalle según el color elegido. El índice vuelve a 0 al cambiar de color
 * (estado ajustado en render, sin effect) y se acota por si la lista se acorta.
 */
export const useProductGallery = (product: Product, selectedColor: string | undefined) => {
  const activeColor = findColorOption(product.variants, selectedColor);
  const images = useMemo(
    () => getGalleryImages(product, activeColor),
    [product, activeColor],
  );

  const [index, setIndex] = useState(0);
  const [indexColor, setIndexColor] = useState(activeColor);
  if (indexColor !== activeColor) {
    setIndexColor(activeColor);
    setIndex(0);
  }
  const currentIndex = Math.min(index, Math.max(images.length - 1, 0));

  const goPrevious = useCallback(
    () => setIndex((prev) => (Math.min(prev, images.length - 1) <= 0 ? images.length - 1 : Math.min(prev, images.length - 1) - 1)),
    [images.length],
  );
  const goNext = useCallback(
    () => setIndex((prev) => (Math.min(prev, images.length - 1) >= images.length - 1 ? 0 : Math.min(prev, images.length - 1) + 1)),
    [images.length],
  );

  const preloadColor = useCallback(
    (color: string) => getGalleryImages(product, findColorOption(product.variants, color))
      .slice(0, HOVER_PRELOAD_LIMIT)
      .forEach(preloadGalleryImage),
    [product],
  );

  // Las fotos principales de cada color se piden en reposo, después del primer render.
  useEffect(() => {
    const colors = getColorOptions(product.variants);
    if (colors.length < 2) return;
    return runWhenIdle(() => {
      colors.forEach((color) => preloadGalleryImage(getImageForSelection(product, color)));
    }, IDLE_PRELOAD_DELAY_MS);
  }, [product]);

  return { images, currentIndex, setIndex, goPrevious, goNext, preloadColor };
};

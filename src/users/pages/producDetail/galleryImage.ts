import { buildCloudinaryUrl } from '../../../utils/cloudinary';

const SRCSET_WIDTHS = [600, 800, 1200] as const;
const DEFAULT_WIDTH = 800;
export const GALLERY_SIZES = '(min-width: 1024px) 600px, 100vw';

const widthUrl = (url: string, width: number): string => buildCloudinaryUrl(url, { width, crop: 'limit' });

/** Atributos de la imagen principal; los usa tanto el <img> como la precarga para que el navegador elija el mismo candidato. */
export const getGalleryImageAttrs = (url: string) => ({
  src: widthUrl(url, DEFAULT_WIDTH),
  srcSet: SRCSET_WIDTHS.map((width) => `${widthUrl(url, width)} ${width}w`).join(', '),
  sizes: GALLERY_SIZES,
});

export const getThumbnailUrl = (url: string): string => buildCloudinaryUrl(url, { width: 160, crop: 'limit' });
export const getZoomUrl = (url: string): string => widthUrl(url, 1600);

const preloaded = new Set<string>();

/** Pide la foto al navegador sin mostrarla; queda en caché para el cambio de color. */
export const preloadGalleryImage = (url: string): void => {
  if (!url || preloaded.has(url) || typeof Image === 'undefined') return;
  preloaded.add(url);
  const { src, srcSet, sizes } = getGalleryImageAttrs(url);
  const image = new Image();
  image.sizes = sizes;
  image.srcset = srcSet;
  image.src = src;
};

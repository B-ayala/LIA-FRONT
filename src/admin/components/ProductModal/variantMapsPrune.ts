import { isAnalyzableUrl } from '../../../utils/imageColors';
import { pruneColorsByOption, pruneImagesByOption } from '../../../utils/imagesByColor';

interface VariantWithMaps {
  name: string;
  colorsByOption?: Record<string, string[]>;
  imagesByOption?: Record<string, string[]>;
}

/**
 * Mantiene coherentes los mapas que dependen de los colores: `colorsByOption` (en el talle) y
 * `imagesByOption` (en Color) solo conservan colores y fotos que siguen existiendo. Las fotos que no
 * son de Cloudinary quedan afuera: el backend rechaza el guardado si se asocian a un color.
 */
export const pruneVariantMaps = <T extends VariantWithMaps>(
  variants: T[],
  colorOptions: string[],
  images: string[],
): T[] =>
  variants.map((variant) => {
    if (variant.name.trim().toLowerCase() === 'color') {
      return { ...variant, imagesByOption: pruneImagesByOption(variant.imagesByOption, colorOptions, images, isAnalyzableUrl) };
    }
    return { ...variant, colorsByOption: pruneColorsByOption(variant.colorsByOption, colorOptions) };
  });

import type { CartItem } from '../store/cartStore';
import type { Product } from '../types/product';
import type { SavedCartLine } from '../services/cartService';

export const toSavedLines = (items: CartItem[]): SavedCartLine[] =>
  items.map((item) => ({
    productId: String(item.product.id),
    quantity: item.quantity,
    unitVariants: item.unitVariants,
  }));

/** Huella para comparar dos carritos sin depender del orden de las líneas. */
export const linesKey = (lines: SavedCartLine[]): string =>
  JSON.stringify([...lines].sort((a, b) => a.productId.localeCompare(b.productId)));

/**
 * Primer encuentro entre el carrito del navegador y el de la cuenta: se conserva todo.
 * Si un producto está en los dos, gana el del navegador (es lo último que tocó la persona).
 */
export const mergeLines = (local: SavedCartLine[], saved: SavedCartLine[]): SavedCartLine[] => {
  const localIds = new Set(local.map((line) => line.productId));
  return [...local, ...saved.filter((line) => !localIds.has(line.productId))];
};

/** Los productos que ya no se venden (sin dato fresco) se descartan. */
export const buildCartItems = (lines: SavedCartLine[], products: Product[]): CartItem[] => {
  const byId = new Map(products.map((product) => [String(product.id), product]));
  return lines.flatMap((line) => {
    const product = byId.get(line.productId);
    return product ? [{ product, quantity: line.quantity, unitVariants: line.unitVariants }] : [];
  });
};

import { apiFetch, API_BASE_URL } from '../utils/apiFetch';
import type { UnitVariants } from '../store/cartStore';

/** Línea del carrito guardado en la cuenta: sin precio ni nombre (se leen frescos del catálogo). */
export interface SavedCartLine {
  productId: string;
  quantity: number;
  unitVariants: UnitVariants[];
}

const CART_URL = `${API_BASE_URL}/cart`;

const isSavedCartLine = (value: unknown): value is SavedCartLine => {
  const line = value as Partial<SavedCartLine> | null;
  return typeof line?.productId === 'string'
    && Number.isInteger(line.quantity)
    && Array.isArray(line.unitVariants);
};

export const fetchSavedCart = async (): Promise<SavedCartLine[]> => {
  const res = await apiFetch(CART_URL);
  const data = await res.json().catch(() => null) as { items?: unknown } | null;
  if (!res.ok || !Array.isArray(data?.items)) {
    throw new Error('No pudimos recuperar el carrito guardado.');
  }
  return data.items.filter(isSavedCartLine);
};

/** `keepalive` permite que el guardado termine aunque la pestaña se esté cerrando. */
export const saveCart = async (items: SavedCartLine[], options: { keepalive?: boolean } = {}): Promise<void> => {
  const res = await apiFetch(CART_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
    keepalive: options.keepalive,
  });
  if (!res.ok) throw new Error('No pudimos guardar el carrito.');
};

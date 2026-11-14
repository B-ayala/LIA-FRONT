import { useEffect, useMemo, useState } from 'react';
import type { Purchase } from '../../../../services/orderService';
import { fetchActiveProductsByIds } from '../../../../services/productService';
import type { Product } from '../../../../types/product';

const NO_PRODUCTS: ReadonlyMap<string, Product> = new Map();

/**
 * Productos ACTUALES de las compras, en una sola consulta (sin un fetch por compra) y solo cuando cambia
 * el conjunto de ids (no en cada refresco de 20 s). Si falla o el producto ya no está activo, la compra
 * cae a su foto guardada.
 */
export const usePurchaseProducts = (purchases: Purchase[]): ReadonlyMap<string, Product> => {
  const idsKey = useMemo(() => {
    const ids = new Set<string>();
    for (const purchase of purchases) {
      if (purchase.product_id !== null && String(purchase.product_id).trim()) ids.add(String(purchase.product_id));
    }
    return [...ids].sort().join(',');
  }, [purchases]);

  const [loaded, setLoaded] = useState<{ key: string; products: ReadonlyMap<string, Product> }>({ key: '', products: NO_PRODUCTS });

  useEffect(() => {
    if (!idsKey) return;
    let cancelled = false;
    fetchActiveProductsByIds(idsKey.split(','))
      .then((products) => {
        if (!cancelled) setLoaded({ key: idsKey, products: new Map(products.map((product) => [String(product.id), product])) });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: idsKey, products: NO_PRODUCTS });
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  return loaded.key === idsKey ? loaded.products : NO_PRODUCTS;
};

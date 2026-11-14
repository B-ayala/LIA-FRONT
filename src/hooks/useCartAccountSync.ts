import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { fetchSavedCart, saveCart, type SavedCartLine } from '../services/cartService';
import { fetchActiveProductsByIds } from '../services/productService';
import { buildCartItems, linesKey, mergeLines, toSavedLines } from '../utils/cartSync';

/** Marca de qué cuenta es dueña del carrito de este navegador (ya está guardado en el servidor). */
const CART_OWNER_KEY = 'lia:cart-owner';
const SAVE_DEBOUNCE_MS = 800;

const readOwner = (): string | null => {
  try {
    return localStorage.getItem(CART_OWNER_KEY);
  } catch {
    return null;
  }
};

const writeOwner = (userId: string | null): void => {
  try {
    if (userId) localStorage.setItem(CART_OWNER_KEY, userId);
    else localStorage.removeItem(CART_OWNER_KEY);
  } catch {
    // Storage bloqueado: sin marca, el próximo ingreso une los carritos en vez de reemplazar.
  }
};

const currentLines = (): SavedCartLine[] => toSavedLines(useCartStore.getState().items);

/** Al salir de la cuenta, su carrito no queda en el navegador: vuelve al iniciar sesión. */
const releaseOwnedCart = (): void => {
  if (!readOwner()) return;
  useCartStore.getState().clearCart();
  writeOwner(null);
};

const startAccountSync = (userId: string): (() => void) => {
  let disposed = false;
  let applyingRemote = false;
  let localVersion = 0;
  // null = todavía no se leyó el carrito de la cuenta: no se guarda nada hasta entonces.
  let syncedKey: string | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const flush = (keepalive = false): void => {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    const lines = currentLines();
    const key = linesKey(lines);
    if (syncedKey === null || key === syncedKey) return;
    const previousKey = syncedKey;
    syncedKey = key;
    saveCart(lines, { keepalive }).catch(() => {
      // Falló el guardado: el próximo cambio (o volver a la pestaña) lo reintenta.
      if (syncedKey === key) syncedKey = previousKey;
    });
  };

  const applyRemote = (lines: SavedCartLine[], saved: SavedCartLine[], products: Parameters<typeof buildCartItems>[1]): void => {
    applyingRemote = true;
    useCartStore.getState().replaceItems(buildCartItems(lines, products));
    applyingRemote = false;
    writeOwner(userId);
    syncedKey = linesKey(saved);
    flush();
  };

  const pull = async (): Promise<void> => {
    const versionAtStart = localVersion;
    const saved = await fetchSavedCart();
    // La primera vez en este navegador se unen los dos carritos; después manda la cuenta.
    const lines = readOwner() === userId ? saved : mergeLines(currentLines(), saved);
    const products = await fetchActiveProductsByIds(lines.map((line) => line.productId));
    if (disposed) return;
    if (versionAtStart !== localVersion) {
      // El carrito cambió mientras se leía: lo leído ya es viejo.
      if (syncedKey === null) await pull();
      return;
    }
    applyRemote(lines, saved, products);
  };

  // Sin backend o sin la tabla, el carrito sigue funcionando solo en este navegador.
  const safePull = (): void => { pull().catch(() => undefined); };

  const unsubscribe = useCartStore.subscribe((state, previous) => {
    if (state.items === previous.items || applyingRemote) return;
    localVersion += 1;
    if (syncedKey === null) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, SAVE_DEBOUNCE_MS);
  });

  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') flush(true);
    else if (saveTimer === undefined) safePull();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  safePull();

  return () => {
    disposed = true;
    clearTimeout(saveTimer);
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
};

/**
 * Carrito compartido entre dispositivos para quien inició sesión: se lee de la cuenta al
 * entrar y al volver a la pestaña, y se guarda en cada cambio. Sin sesión (o como admin,
 * que no compra) el carrito sigue viviendo solo en el navegador.
 */
export const useCartAccountSync = (): void => {
  const authInitialized = useAuthStore((state) => state.authInitialized);
  const shopperId = useAuthStore((state) => (state.currentUser && !state.isAuthenticated ? state.currentUser.id : null));

  useEffect(() => {
    if (!authInitialized) return undefined;
    if (!shopperId) {
      releaseOwnedCart();
      return undefined;
    }
    return startAccountSync(shopperId);
  }, [authInitialized, shopperId]);
};

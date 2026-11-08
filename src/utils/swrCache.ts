/**
 * Caché en memoria con "stale-while-revalidate": una entrada fresca se sirve sin red; una vencida
 * se puede mostrar al instante mientras se revalida. Solo memoria del módulo (se pierde al recargar).
 * Lógica pura con reloj inyectable para poder testearla sin navegador.
 *
 * Distinta de `createCachedFetcher` (un único valor, sin clave): acá hay varias claves, LRU y
 * entradas vencidas que siguen siendo legibles.
 */

export interface SwrLookup<T> {
  value: T;
  /** `true` = dentro del TTL y sin invalidar: no hace falta ir a la red. */
  fresh: boolean;
}

export interface SwrCacheOptions {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}

export interface SwrCache<T> {
  /** Lee una entrada (fresca o vencida) y la marca como la más reciente del LRU. */
  peek: (key: string) => SwrLookup<T> | null;
  /**
   * Guarda un valor. Con `generation` (la de `currentGeneration()` al empezar la request) se ignora si
   * hubo una invalidación mientras tanto: una respuesta anterior no puede quedar como fresca.
   */
  set: (key: string, value: T, generation?: number) => void;
  /** Generación actual: se captura al iniciar una request que se guarda por fuera de `fetchShared`. */
  currentGeneration: () => number;
  /**
   * Pide el valor con una sola promesa compartida por clave. Solo se guardan los resultados
   * exitosos; si falla, nada se escribe y la entrada previa (si hay) queda intacta.
   * `force` ignora el pedido en vuelo y arranca otro.
   */
  fetchShared: (key: string, fetcher: () => Promise<T>, force?: boolean) => Promise<T>;
  /** Marca todo como vencido (se sigue pudiendo mostrar, pero obliga a revalidar). */
  invalidate: () => void;
  size: () => number;
}

interface Entry<T> {
  value: T;
  storedAt: number;
  generation: number;
}

export function createSwrCache<T>({ ttlMs, maxEntries, now = Date.now }: SwrCacheOptions): SwrCache<T> {
  const entries = new Map<string, Entry<T>>();
  const inFlight = new Map<string, Promise<T>>();
  // Sube con cada invalidación: una respuesta que salió antes no puede reescribir la caché como "fresca".
  let generation = 0;

  const isFresh = (entry: Entry<T>) =>
    entry.generation >= generation && now() - entry.storedAt < ttlMs;

  const set = (key: string, value: T, writtenAt: number = generation) => {
    if (writtenAt < generation) return;
    entries.delete(key);
    entries.set(key, { value, storedAt: now(), generation: writtenAt });
    while (entries.size > maxEntries) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
  };

  const peek = (key: string): SwrLookup<T> | null => {
    const entry = entries.get(key);
    if (!entry) return null;
    entries.delete(key);
    entries.set(key, entry);
    return { value: entry.value, fresh: isFresh(entry) };
  };

  const fetchShared = (key: string, fetcher: () => Promise<T>, force = false): Promise<T> => {
    const existing = inFlight.get(key);
    if (existing && !force) return existing;
    const startedAt = generation;
    const promise: Promise<T> = fetcher()
      .then((value) => {
        set(key, value, startedAt);
        return value;
      })
      .finally(() => {
        if (inFlight.get(key) === promise) inFlight.delete(key);
      });
    inFlight.set(key, promise);
    return promise;
  };

  const invalidate = () => {
    generation += 1;
    inFlight.clear();
  };

  return {
    peek,
    set: (key, value, writtenAt) => set(key, value, writtenAt),
    currentGeneration: () => generation,
    fetchShared,
    invalidate,
    size: () => entries.size,
  };
}

import { supabase } from '../../../config/supabaseClient';
import { getPageRange } from '../../../utils/serverPagination';

export type PaymentStatus = 'pendiente' | 'pagado' | 'expirado' | 'cancelado';
/** `en_proceso` es solo de UI: una venta MP pendiente que el backend todavía retiene. */
export type DisplayStatus = PaymentStatus | 'en_proceso';
export type ReviewReason = 'amount_mismatch' | 'duplicate_payment' | 'refunded' | 'charged_back';

export interface Sale {
  id: string;
  /** null = venta anterior a la numeración; ausente si la columna aún no existe en la base. */
  order_number?: number | null;
  buyer_name: string | null;
  buyer_email: string | null;
  product_id: number | null;
  product_name: string;
  product_image: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  units_config: Record<string, string>[] | null;
  payment_method: string;
  payment_status: PaymentStatus;
  shipping_method: string | null;
  oversold: boolean;
  review_reason: ReviewReason | null;
  created_at: string;
}

export type SortKey = 'buyer_name' | 'product_name' | 'created_at' | 'quantity' | 'total_price' | 'payment_method' | 'shipping_method' | 'payment_status';
export interface SortConfig { key: SortKey; direction: 'asc' | 'desc' }

export interface SalesFilters {
  search: string;
  paymentStatus: string;
  paymentMethod: string;
  stock: string;
  sort: SortConfig | null;
}

export interface SalesSummary {
  total: number;
  pending: number;
  paid: number;
  outOfStock: number;
}

export interface SalesPageResult {
  rows: Sale[];
  totalCount: number;
}

// Filtros, orden, búsqueda y paginación corren en el servidor (.range + count exact).
// `review_reason` requiere la migración del backend: si falta, la query falla y la vista
// muestra el error con "Reintentar" (nunca una tabla vacía).
const SALES_COLUMNS_BASE = 'id, buyer_name, buyer_email, product_id, product_name, product_image, quantity, unit_price, total_price, units_config, payment_method, payment_status, shipping_method, oversold, review_reason, created_at';
const ORDER_NUMBER_COLUMN = 'order_number';
// Si el script SQL de `order_number` todavía no corrió, Ventas sigue funcionando sin esa columna.
let orderNumberColumnAvailable = true;
const salesColumns = (): string =>
  orderNumberColumnAvailable ? `${SALES_COLUMNS_BASE}, ${ORDER_NUMBER_COLUMN}` : SALES_COLUMNS_BASE;
const LOW_STOCK_THRESHOLD = 5;
const DEFAULT_SORT: SortConfig = { key: 'created_at', direction: 'desc' };
/** Postgres "undefined_column": falta aplicar una migración (p. ej. `review_reason`). */
export const MISSING_COLUMN_CODE = '42703';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
// MP: el cliente tiene 15 min para pagar, pero el backend retiene la reserva hasta 24 h
// mientras Mercado Pago pueda acreditar (pago en efectivo, revisión, etc.).
const MP_PAYMENT_WINDOW_MS = 15 * MINUTE_MS;
const MP_HOLD_MS = 24 * HOUR_MS;
const TRANSFER_EXPIRY_MS = 5 * HOUR_MS;

/** Estado a mostrar: anticipa lo que hará el sweep del backend sin esperar a que corra. */
export const getEffectiveStatus = (sale: Sale, now: number = Date.now()): DisplayStatus => {
  if (sale.payment_status !== 'pendiente') return sale.payment_status;
  const elapsed = now - new Date(sale.created_at).getTime();
  if (sale.payment_method === 'mp') {
    if (elapsed > MP_HOLD_MS) return 'expirado';
    return elapsed > MP_PAYMENT_WINDOW_MS ? 'en_proceso' : 'pendiente';
  }
  if (sale.payment_method === 'transfer' && elapsed > TRANSFER_EXPIRY_MS) return 'expirado';
  return 'pendiente';
};

interface FilterableQuery<Q> {
  eq: (column: string, value: string) => Q;
  or: (filters: string) => Q;
  lt: (column: string, value: string) => Q;
  gte: (column: string, value: string) => Q;
}

const cutoff = (now: number, ms: number): string => new Date(now - ms).toISOString();

/** Traduce el estado "efectivo" a condiciones de servidor, espejando getEffectiveStatus. */
export const applyPaymentStatusFilter = <Q extends FilterableQuery<Q>>(query: Q, status: string, now: number = Date.now()): Q => {
  const mpWindow = cutoff(now, MP_PAYMENT_WINDOW_MS);
  const mpHold = cutoff(now, MP_HOLD_MS);
  const transfer = cutoff(now, TRANSFER_EXPIRY_MS);

  if (status === 'pendiente') {
    return query.eq('payment_status', 'pendiente').or(
      `payment_method.not.in.(mp,transfer),and(payment_method.eq.mp,created_at.gte.${mpWindow}),and(payment_method.eq.transfer,created_at.gte.${transfer})`,
    );
  }
  if (status === 'en_proceso') {
    return query.eq('payment_status', 'pendiente').eq('payment_method', 'mp').lt('created_at', mpWindow).gte('created_at', mpHold);
  }
  if (status === 'expirado') {
    return query.or(
      `payment_status.eq.expirado,and(payment_status.eq.pendiente,payment_method.eq.mp,created_at.lt.${mpHold}),and(payment_status.eq.pendiente,payment_method.eq.transfer,created_at.lt.${transfer})`,
    );
  }
  return query.eq('payment_status', status);
};

type StockKind = 'out_of_stock' | 'low_stock';

// El stock vive en `productos`: se filtra con un join interno por la FK ventas_product_id_fkey
// (antes se pasaban hasta 500 ids en .in() y con más productos el filtro quedaba incompleto).
const STOCK_JOIN = 'productos!inner(stock)';

const applyStockFilter = <Q extends { lte: (column: string, value: number) => Q; gt: (column: string, value: number) => Q }>(
  query: Q,
  kind: StockKind,
): Q => (kind === 'out_of_stock'
  ? query.lte('productos.stock', 0)
  : query.gt('productos.stock', 0).lte('productos.stock', LOW_STOCK_THRESHOLD));

const baseCountQuery = (withStock = false) =>
  supabase.from('ventas').select(withStock ? `id, ${STOCK_JOIN}` : 'id', { count: 'exact', head: true });

const countSales = async (
  build: (q: ReturnType<typeof baseCountQuery>) => ReturnType<typeof baseCountQuery>,
  withStock = false,
): Promise<number> => {
  const { count, error } = await build(baseCountQuery(withStock));
  if (error) throw error;
  return count ?? 0;
};

export const fetchSalesSummary = async (): Promise<SalesSummary> => {
  const [total, pending, paid, outOfStock] = await Promise.all([
    countSales((q) => q),
    countSales((q) => applyPaymentStatusFilter(q, 'pendiente')),
    countSales((q) => q.eq('payment_status', 'pagado')),
    countSales((q) => applyStockFilter(q, 'out_of_stock'), true),
  ]);
  return { total, pending, paid, outOfStock };
};

export const fetchSalesPage = async (filters: SalesFilters, page: number): Promise<SalesPageResult> => {
  const stockKind: StockKind | null =
    filters.stock === 'out_of_stock' || filters.stock === 'low_stock' ? filters.stock : null;

  const buildQuery = () => {
    const columns = stockKind ? `${salesColumns()}, ${STOCK_JOIN}` : salesColumns();
    let query = supabase.from('ventas').select(columns, { count: 'exact' });

    if (filters.paymentStatus) query = applyPaymentStatusFilter(query, filters.paymentStatus);
    if (filters.paymentMethod) query = query.eq('payment_method', filters.paymentMethod);
    if (stockKind) query = applyStockFilter(query, stockKind);
    if (filters.search) {
      const term = `%${filters.search}%`;
      query = query.or(`product_name.ilike.${term},buyer_name.ilike.${term},buyer_email.ilike.${term}`);
    }

    const sort = filters.sort ?? DEFAULT_SORT;
    // id como desempate: con valores repetidos, range() podría duplicar u omitir filas entre páginas.
    return query
      .order(sort.key, { ascending: sort.direction === 'asc', nullsFirst: false })
      .order('id', { ascending: true });
  };

  const { from, to } = getPageRange(page);
  let result = await buildQuery().range(from, to);
  const missingOrderNumber = result.error?.code === MISSING_COLUMN_CODE
    && result.error.message.includes(ORDER_NUMBER_COLUMN);
  if (missingOrderNumber && orderNumberColumnAvailable) {
    orderNumberColumnAvailable = false;
    result = await buildQuery().range(from, to);
  }
  if (result.error) throw result.error;

  return { rows: (result.data ?? []) as unknown as Sale[], totalCount: result.count ?? 0 };
};

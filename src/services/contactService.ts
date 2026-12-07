import { apiFetch, API_BASE_URL } from '../utils/apiFetch';
import { timeoutSignal } from '../utils/withTimeout';

const CONTACT_URL = `${API_BASE_URL}/contact`;
const REQUEST_TIMEOUT_MS = 15_000;
const HTTP_TOO_MANY_REQUESTS = 429;

export const CONTACT_SUBJECT_LABEL: Record<string, string> = {
  consulta: 'Consulta sobre producto',
  envio: 'Estado de envío',
  devolucion: 'Cambio o devolución',
  otro: 'Otro',
};

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  captchaToken?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string | null;
}

export interface ContactMessagesPage {
  rows: ContactMessage[];
  total: number;
}

const RATE_LIMIT_MESSAGE = 'Enviaste varios mensajes seguidos. Esperá unos minutos y volvé a intentar.';
const SEND_ERROR_MESSAGE = 'No pudimos enviar tu mensaje. Intentá de nuevo en unos segundos.';

const readMessage = async (res: Response, fallback: string): Promise<string> => {
  const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
  return typeof body?.message === 'string' && body.message !== '' ? body.message : fallback;
};

/**
 * Envía el formulario de contacto por el backend (validación, captcha, límite por IP y mail de
 * aviso a la tienda). Público: no necesita sesión.
 */
export const sendContactMessage = async (payload: ContactPayload): Promise<void> => {
  const res = await fetch(CONTACT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: timeoutSignal(REQUEST_TIMEOUT_MS),
  });
  if (res.status === HTTP_TOO_MANY_REQUESTS) throw new Error(RATE_LIMIT_MESSAGE);
  if (!res.ok) throw new Error(await readMessage(res, SEND_ERROR_MESSAGE));
};

/** Mensajes recibidos, más nuevos primero (solo admin). */
export const getContactMessages = async (
  query: { limit: number; offset: number },
  signal?: AbortSignal,
): Promise<ContactMessagesPage> => {
  const params = new URLSearchParams({ limit: String(query.limit), offset: String(query.offset) });
  const res = await apiFetch(`${CONTACT_URL}?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(await readMessage(res, 'No pudimos cargar los mensajes.'));
  const body = (await res.json().catch(() => null)) as { data?: ContactMessage[]; total?: number } | null;
  const rows = body?.data ?? [];
  return { rows, total: typeof body?.total === 'number' ? body.total : rows.length };
};

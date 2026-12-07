/**
 * SEO del lado del servidor (funciones de Vercel). La tienda es una SPA: los crawlers de
 * redes (WhatsApp, Facebook, X…) no ejecutan JS, así que ni el sitemap ni las meta de cada
 * producto existían para ellos. Lectura pública con la anon key: misma RLS que el catálogo.
 */

export const BASE_URL = 'https://liaa.com.ar';
const SITE_NAME = 'LIA by Damiana Bella';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.jpg`;
const DESCRIPTION_MAX = 160;
const PRODUCT_ID_PATTERN = /^\d{1,18}$/;
const REQUEST_TIMEOUT_MS = 5000;

export const STATIC_PATHS = ['/', '/products', '/contact', '/about', '/terminos', '/privacidad', '/cambios-y-devoluciones', '/arrepentimiento'];

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

export const isValidProductId = (value) => typeof value === 'string' && PRODUCT_ID_PATTERN.test(value);

const supabaseConfig = () => ({
  url: (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, ''),
  key: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
});

/** GET a la API REST de Supabase; null si no hay configuración o falla (nunca lanza). */
export const fetchRest = async (pathAndQuery, fetchImpl = fetch) => {
  const { url, key } = supabaseConfig();
  if (!url || !key) return null;
  try {
    const response = await fetchImpl(`${url}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

const ACTIVE_FILTER = 'or=(status.is.null,status.eq.active)';

export const fetchActiveProductIds = (fetchImpl) =>
  fetchRest(`productos?select=id,updated_at&${ACTIVE_FILTER}&order=id.asc`, fetchImpl);

export const fetchActiveProduct = async (id, fetchImpl) => {
  const rows = await fetchRest(
    `productos?select=id,name,description,image_url,images,price&id=eq.${id}&${ACTIVE_FILTER}&limit=1`,
    fetchImpl,
  );
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
};

const toIsoDate = (value) => {
  // new Date(null) es 1970: sin fecha no se informa lastmod.
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

export const buildSitemapXml = (products) => {
  const urls = [
    ...STATIC_PATHS.map((path) => ({ loc: `${BASE_URL}${path}`, lastmod: null })),
    ...(products ?? []).map((product) => ({
      loc: `${BASE_URL}/product/${encodeURIComponent(String(product.id))}`,
      lastmod: toIsoDate(product.updated_at),
    })),
  ];
  const body = urls
    .map(({ loc, lastmod }) => `  <url><loc>${escapeHtml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
};

const firstImage = (product) => {
  const images = Array.isArray(product.images) ? product.images.filter((src) => typeof src === 'string' && src) : [];
  const candidate = images[0] || product.image_url;
  return typeof candidate === 'string' && /^https:\/\//.test(candidate) ? candidate : DEFAULT_OG_IMAGE;
};

const shortDescription = (product) => {
  const text = String(product.description ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return `Comprá ${product.name} en ${SITE_NAME}.`;
  return text.length > DESCRIPTION_MAX ? `${text.slice(0, DESCRIPTION_MAX - 1)}…` : text;
};

/** HTML mínimo con las meta Open Graph del producto (solo lo ven los crawlers). */
export const buildProductMetaHtml = (product) => {
  const url = `${BASE_URL}/product/${encodeURIComponent(String(product.id))}`;
  const title = `${product.name} | ${SITE_NAME}`;
  const description = shortDescription(product);
  const image = firstImage(product);
  const meta = [
    ['description', description, 'name'],
    ['og:title', title], ['og:description', description], ['og:url', url], ['og:image', image],
    ['og:type', 'product'], ['og:site_name', SITE_NAME],
    ['twitter:card', 'summary_large_image', 'name'], ['twitter:title', title, 'name'],
    ['twitter:description', description, 'name'], ['twitter:image', image, 'name'],
  ].map(([key, value, attr = 'property']) => `<meta ${attr}="${escapeHtml(key)}" content="${escapeHtml(value)}">`);
  return [
    '<!DOCTYPE html>',
    '<html lang="es-AR"><head><meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="canonical" href="${escapeHtml(url)}">`,
    ...meta,
    '</head><body>',
    `<h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(description)}</p>`,
    `<p><a href="${escapeHtml(url)}">Ver el producto en ${escapeHtml(SITE_NAME)}</a></p>`,
    '</body></html>',
  ].join('\n');
};

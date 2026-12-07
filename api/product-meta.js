import { buildProductMetaHtml, fetchActiveProduct, isValidProductId } from './_lib/seo.js';

const NOT_FOUND_HTML = '<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Producto no disponible</title></head><body><p>Producto no disponible.</p></body></html>';

/**
 * GET /product/:id para crawlers de redes y buscadores (rewrite por user-agent en vercel.json).
 * Las personas reciben la SPA normal; esto solo arma las meta para compartir el link.
 */
export default async function handler(req, res) {
  const id = String(req.query?.id ?? '');
  const product = isValidProductId(id) ? await fetchActiveProduct(id) : null;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!product) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    res.status(404).send(NOT_FOUND_HTML);
    return;
  }
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  res.status(200).send(buildProductMetaHtml(product));
}

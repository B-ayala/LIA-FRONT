import { buildSitemapXml, fetchActiveProductIds } from './_lib/seo.js';

// Una hora en la CDN: un producto nuevo aparece en el sitemap a lo sumo una hora después.
const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

/** GET /sitemap.xml (rewrite en vercel.json): páginas públicas + productos activos. */
export default async function handler(_req, res) {
  const products = await fetchActiveProductIds();
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  // Sin catálogo (Supabase caído) igual sale el sitemap con las páginas fijas, pero sin caché larga.
  res.setHeader('Cache-Control', products ? CDN_CACHE : 'public, s-maxage=60');
  res.status(200).send(buildSitemapXml(products));
}

/**
 * N-019 (auditoría 2026-12-05): funciones de Vercel que arman el sitemap y las meta Open Graph
 * de cada producto para crawlers (no ejecutan JS). Pruebas de unidad, sin navegador ni red.
 */

import { test, expect } from '@playwright/test';
// @ts-expect-error - módulo JS de las funciones de Vercel (sin tipos)
import { buildProductMetaHtml, buildSitemapXml, escapeHtml, isValidProductId, STATIC_PATHS } from '../api/_lib/seo.js';

test.describe('SEO del lado del servidor (N-019)', () => {
  test('el sitemap lista las páginas públicas y los productos activos con su fecha', () => {
    const xml: string = buildSitemapXml([{ id: 7, updated_at: '2026-12-01T10:00:00Z' }, { id: 9, updated_at: null }]);
    expect(xml).toContain('<loc>https://liaa.com.ar/product/7</loc><lastmod>2026-12-01</lastmod>');
    expect(xml).toContain('<loc>https://liaa.com.ar/product/9</loc></url>');
    for (const path of STATIC_PATHS as string[]) expect(xml).toContain(`<loc>https://liaa.com.ar${path}</loc>`);
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/checkout');
  });

  test('sin catálogo (Supabase caído) igual sale el sitemap con las páginas fijas', () => {
    expect(buildSitemapXml(null)).toContain('<loc>https://liaa.com.ar/products</loc>');
  });

  test('las meta del producto escapan el texto cargado por el admin (sin inyección de HTML)', () => {
    const html: string = buildProductMetaHtml({
      id: 5, name: 'Remera "Lia" <script>alert(1)</script>', description: 'Algodón & lino', images: ['https://res.cloudinary.com/x/a.jpg'],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<meta property="og:image" content="https://res.cloudinary.com/x/a.jpg">');
    expect(html).toContain('<meta property="og:url" content="https://liaa.com.ar/product/5">');
    expect(html).toContain('Algodón &amp; lino');
  });

  test('una imagen que no es https usa la imagen por defecto', () => {
    const html: string = buildProductMetaHtml({ id: 1, name: 'X', images: ['javascript:alert(1)'], image_url: null });
    expect(html).toContain('content="https://liaa.com.ar/og-image.jpg"');
    expect(html).not.toContain('javascript:');
  });

  test('solo ids numéricos llegan a la consulta', () => {
    expect(isValidProductId('123')).toBe(true);
    expect(isValidProductId('1;drop')).toBe(false);
    expect(isValidProductId('1&select=*')).toBe(false);
    expect(escapeHtml(`'"<>&`)).toBe('&#39;&quot;&lt;&gt;&amp;');
  });
});

import type { Page } from '@playwright/test';

// Misma clave que src/components/common/BrandSplash/brandSplashSession.ts.
const SPLASH_SEEN_KEY = 'lia:brand-splash-seen';

/**
 * La pantalla de marca se muestra una vez por sesión (mínimo 2,2 s) y tapa la página: los clics y
 * `elementFromPoint` le pegan a ella. Las specs que no prueban el splash lo marcan como ya visto.
 */
export const skipBrandSplash = (page: Page) =>
  page.addInitScript((key) => sessionStorage.setItem(key, '1'), SPLASH_SEEN_KEY);

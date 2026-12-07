import { test, expect, type Page } from '@playwright/test';
import { announcer, chip, pickChip, revealChip, DESKTOP, MOBILE, openCatalog, urlParams, waitForCards } from './helpers/catalogUi';

// Teclado, árbol de accesibilidad, responsive, CLS y reduced-motion con endpoint simulado.
// El árbol de accesibilidad de Playwright NO equivale a NVDA / VoiceOver / TalkBack: no hay lector real en estas pruebas.
// Requiere Vite en http://localhost:5173.

const URL_WITH_FILTERS = '/products?category=Remeras&size=M&color=Negro';
const MIN_TARGET_PX = 44;
const TAB_PROBE_LIMIT = 14;
// Los chips activos ofrecen 44 px de alto con un pseudo-elemento (inset -6px) y 32 px visibles.
const ACTIVE_CHIP_VISIBLE_PX = 32;
// Disparadores de los desplegables de desktop con un filtro activo en cada uno (URL_WITH_FILTERS).
const TALLE_TRIGGER = /^Talle/;
const COLOR_LABEL = 'Color, 1 seleccionado';

const focusedLabel = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return 'BODY';
    return (el.getAttribute('aria-label') || el.textContent || el.tagName).trim();
  });

const focusRingOf = (page: Page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.activeElement as HTMLElement);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });

const tabThrough = async (page: Page, count: number, key = 'Tab') => {
  const labels: string[] = [];
  for (let i = 0; i < count; i += 1) {
    await page.keyboard.press(key);
    labels.push(await focusedLabel(page));
  }
  return labels;
};

test.describe('teclado en desktop', () => {
  test.use({ viewport: DESKTOP });

  test('orden lógico del foco, foco visible en cada control y sin trampas', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari no pasa por botones con Tab salvo que se active "acceso total al teclado".');
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    // Desktop: "Talle" y "Color" son desplegables; cerrados, sus chips no reciben foco.
    await page.getByRole('button', { name: TALLE_TRIGGER }).focus();
    expect(await tabThrough(page, 1)).toEqual([COLOR_LABEL]);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('catalog-sort');
    expect(await tabThrough(page, 3)).toEqual(['Quitar filtro Talle M', 'Quitar filtro Negro', 'Limpiar todo']);

    // Abiertos con Enter, el foco recorre sus chips en orden y el anillo de foco se ve en cada control.
    await page.getByRole('button', { name: TALLE_TRIGGER }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: TALLE_TRIGGER })).toHaveAttribute('aria-expanded', 'true');
    const forward: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      forward.push(await focusedLabel(page));
      expect((await focusRingOf(page)).style).toBe('solid');
      expect((await focusRingOf(page)).width).toBeGreaterThanOrEqual(2);
    }
    expect(forward).toEqual(['S', 'M', 'L', COLOR_LABEL]);
    await page.keyboard.press('Enter');
    expect(await tabThrough(page, 3)).toEqual(['Blanco', 'Rojo', 'Negro']);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('catalog-sort');
    expect(await tabThrough(page, 3)).toEqual(['Quitar filtro Talle M', 'Quitar filtro Negro', 'Limpiar todo']);
    await page.keyboard.press('Tab');
    expect(await focusedLabel(page)).toContain('Leer más');
    const backward = await tabThrough(page, 3, 'Shift+Tab');
    expect(backward).toEqual(['Limpiar todo', 'Quitar filtro Negro', 'Quitar filtro Talle M']);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('catalog-sort');
    expect(await tabThrough(page, 7, 'Shift+Tab')).toEqual(['Negro', 'Rojo', 'Blanco', COLOR_LABEL, 'L', 'M', 'S']);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: TALLE_TRIGGER })).toHaveAttribute('aria-expanded', 'false');
  });

  test('Espacio y Enter alternan chips y quitan filtros activos; el orden se cambia con flechas', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari no pasa por botones con Tab salvo que se active "acceso total al teclado".');
    await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await (await revealChip(page, 'S')).focus();
    await page.keyboard.press('Space');
    await expect(chip(page, 'S')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => urlParams(page).getAll('size')).toEqual(['S', 'M']);
    await page.getByRole('button', { name: 'Quitar filtro Talle S' }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => urlParams(page).getAll('size')).toEqual(['M']);
    await expect(page.getByRole('button', { name: 'Quitar filtro Talle S' })).toHaveCount(0);
    await page.keyboard.press('Tab');
    const afterRemoval = await focusedLabel(page);
    expect(afterRemoval).not.toBe('BODY');
    await page.getByLabel('Ordenar por').focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByLabel('Ordenar por')).toHaveValue('price_asc');
    await expect.poll(() => urlParams(page).get('sort')).toBe('price_asc');
  });
});

test.describe('teclado en el bottom sheet', () => {
  test.use({ viewport: MOBILE });

  test('abre con Enter, atrapa el foco, Escape cierra y el foco vuelve a "Filtrar"', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari no pasa por botones con Tab salvo que se active "acceso total al teclado".');
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    await page.getByLabel('Ordenar por').focus();
    await page.keyboard.press('Tab');
    expect(await focusedLabel(page)).toContain('Filtrar');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: /Filtrar/ });
    await expect(dialog).toBeVisible();
    const visited = new Set<string>();
    for (let i = 0; i < TAB_PROBE_LIMIT; i += 1) {
      await page.keyboard.press('Tab');
      visited.add(await focusedLabel(page));
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    }
    expect([...visited]).toEqual(expect.arrayContaining(['Cerrar filtros', 'S', 'M', 'L', 'Blanco', 'Rojo', 'Negro', 'Limpiar filtros']));
    expect([...visited].some((label) => label.startsWith('Ver productos'))).toBe(true);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => focusedLabel(page)).toContain('Filtrar');
    expect((await focusRingOf(page)).style).toBe('solid');
  });

  test('"Cerrar filtros" y "Ver productos" también devuelven el foco a "Filtrar"', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari no pasa por botones con Tab salvo que se active "acceso total al teclado".');
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    for (const closer of ['Cerrar filtros', /Ver productos/]) {
      await page.getByRole('button', { name: /^Filtrar/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: closer }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect.poll(() => focusedLabel(page)).toContain('Filtrar');
    }
  });

  test('Espacio alterna un chip dentro del sheet y el sheet sigue abierto', async ({ page }) => {
    await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'L', exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(dialog.getByRole('button', { name: 'L', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Filtrar (1)' })).toBeVisible();
  });
});

test.describe('árbol de accesibilidad (NO equivale a un lector de pantalla real)', () => {
  test('desktop: roles, nombres, aria-pressed y región en vivo', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    await expect(page.getByRole('region', { name: 'Ordenar y filtrar productos' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Talle, 1 seleccionado' })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: 'Color, 1 seleccionado' })).toHaveAttribute('aria-expanded', 'false');
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'S')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Quitar filtro Talle M' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quitar filtro Negro' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Limpiar todo' })).toBeVisible();
    const live = announcer(page);
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toHaveText('15 productos encontrados.');
    await expect(page.locator('.catalog-chip__check, .catalog-chip__swatch').first()).toHaveAttribute('aria-hidden', 'true');
    await page.getByRole('button', { name: 'Talle, 1 seleccionado' }).click();
    await expect(page.getByRole('group', { name: 'Talle' })).toBeVisible();
    expect(await page.locator('.catalog-toolbar').ariaSnapshot()).toContain('button "M" [pressed]');
    await page.getByRole('button', { name: 'Color, 1 seleccionado' }).click();
    await expect(page.getByRole('group', { name: 'Color' })).toBeVisible();
    expect(await page.locator('.catalog-toolbar').ariaSnapshot()).toContain('button "Negro" [pressed]');
  });

  test('mobile: el sheet es un diálogo modal con título, y el fondo queda oculto al lector', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    await expect(page.getByRole('button', { name: /^Filtrar/ })).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(page.getByRole('button', { name: /^Filtrar/ })).toHaveAttribute('aria-expanded', 'false');
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Filtrar (2)' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'M', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: /Ver productos/ })).toBeVisible();
    expect(await page.evaluate(() => document.getElementById('root')?.getAttribute('aria-hidden'))).toBe('true');
  });

  test('anuncio en vivo: vacío mientras carga y con el resultado al terminar', async ({ page }) => {
    const mock = await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await page.setViewportSize(DESKTOP);
    mock.setDelay(600);
    await pickChip(page, 'Negro');
    await expect(announcer(page)).toHaveText('');
    await expect(announcer(page)).toHaveText('15 productos encontrados.');
  });
});

const WIDTHS = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];
const TABLET_MIN = 768;

const measureControls = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((nodes) => nodes
    .map((node) => {
      const rect = node.getBoundingClientRect();
      const label = node.getAttribute('aria-label') || node.textContent?.trim() || node.tagName;
      // Fuera de pantalla u ocultos (carrito cerrado, desplegable cerrado) no se pueden tocar: no cuentan.
      return { label, width: rect.width, height: rect.height, visible: node.checkVisibility({ visibilityProperty: true }) };
    })
    .filter((item) => item.visible && item.width > 0)
    .map(({ label, width, height }) => ({ label, width, height })));

test.describe('responsive', () => {
  for (const viewport of WIDTHS) {
    test(`${viewport.width}x${viewport.height}: sin scroll horizontal y objetivos táctiles >= 44 px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openCatalog(page, URL_WITH_FILTERS);
      await waitForCards(page);
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);

      const controls = await measureControls(page, '.catalog-toolbar button:not(.active-chip), .catalog-toolbar select');
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) {
        expect(control.height, `alto de "${control.label}"`).toBeGreaterThanOrEqual(MIN_TARGET_PX - 1);
        expect(control.width, `ancho de "${control.label}"`).toBeGreaterThanOrEqual(MIN_TARGET_PX - 1);
      }
      const removers = await measureControls(page, '.active-chip');
      expect(removers).toHaveLength(2);
      for (const remover of removers) {
        expect(remover.height, `alto visible de "${remover.label}"`).toBeGreaterThanOrEqual(ACTIVE_CHIP_VISIBLE_PX - 2);
        expect(remover.width).toBeGreaterThanOrEqual(MIN_TARGET_PX);
      }
      const hit = await page.locator('.active-chip').first().evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const reaches = (y: number) => document.elementFromPoint(centerX, y)?.closest('button') === el;
        return { top: reaches(rect.top - 5.5), bottom: reaches(rect.bottom + 5.5) };
      });
      expect(hit).toEqual({ top: true, bottom: true });
    });
  }

  test('bottom sheet: botones >= 44 px y sin solapes en 320x568', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(500);
    const controls = await measureControls(page, '[role=dialog] button');
    expect(controls.length).toBeGreaterThanOrEqual(9);
    for (const control of controls) {
      expect(control.height, `alto de "${control.label}"`).toBeGreaterThanOrEqual(MIN_TARGET_PX - 1);
      expect(control.width, `ancho de "${control.label}"`).toBeGreaterThanOrEqual(MIN_TARGET_PX - 1);
    }
    const [footer, body, header] = await Promise.all([
      page.locator('.catalog-drawer__footer').boundingBox(),
      page.locator('.catalog-drawer__body').boundingBox(),
      page.locator('.catalog-drawer__header').boundingBox(),
    ]);
    expect(header!.y + header!.height).toBeLessThanOrEqual(body!.y + 1);
    expect(body!.y + body!.height).toBeLessThanOrEqual(footer!.y + 1);
    expect(footer!.y + footer!.height).toBeLessThanOrEqual(568 + 1);
  });

  test('bottom sheet en pantalla muy baja (568x320): el cuerpo hace scroll interno y el pie sigue visible', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openCatalog(page, '/products');
    await waitForCards(page);
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(500);
    const layout = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('.catalog-drawer__body')!;
      const footer = document.querySelector<HTMLElement>('.catalog-drawer__footer')!.getBoundingClientRect();
      const paper = document.querySelector<HTMLElement>('.catalog-drawer__paper')!.getBoundingClientRect();
      return {
        scrolls: body.scrollHeight > body.clientHeight,
        footerBottom: footer.bottom,
        paperHeight: paper.height,
        innerHeight: window.innerHeight,
      };
    });
    expect(layout.scrolls).toBe(true);
    expect(layout.paperHeight).toBeLessThanOrEqual(layout.innerHeight * 0.85 + 1);
    expect(layout.footerBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
    await page.getByRole('dialog').getByRole('button', { name: /Ver productos/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test(`desktop (>= ${TABLET_MIN} px): los filtros van en línea y no hay botón "Filtrar"`, async ({ page }) => {
    await page.setViewportSize({ width: TABLET_MIN, height: 1024 });
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    await expect(page.getByRole('button', { name: /^Filtrar/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: TALLE_TRIGGER })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Color/ })).toBeVisible();
  });
});

const trackLayoutShifts = (page: Page) =>
  page.addInitScript(() => {
    const shifts: number[] = [];
    (window as unknown as { __shifts: number[] }).__shifts = shifts;
    // Se cuentan también los shifts con input reciente (la spec los excluye del CLS oficial) para no subestimar.
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) shifts.push((entry as unknown as { value: number }).value);
    }).observe({ type: 'layout-shift', buffered: true });
  });

const shiftTotal = async (page: Page) => {
  await page.waitForTimeout(700);
  const total = await page.evaluate(() => (window as unknown as { __shifts: number[] }).__shifts.reduce((a, b) => a + b, 0));
  await page.evaluate(() => { (window as unknown as { __shifts: number[] }).__shifts.length = 0; });
  return total;
};

const CLS_BUDGET = 0.1;

test.describe('CLS (PerformanceObserver layout-shift)', () => {
  test('desktop: cambiar filtros y orden no mueve el layout por encima del presupuesto', async ({ page }) => {
    await trackLayoutShifts(page);
    await page.setViewportSize(DESKTOP);
    await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await shiftTotal(page);
    await pickChip(page, 'M');
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
    await pickChip(page, 'Negro');
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
    await page.getByLabel('Ordenar por').selectOption('price_asc');
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
    // El desplegable de "Color" quedó abierto encima de los filtros activos: se cierra como lo haría el usuario.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Limpiar todo' }).click();
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
  });

  test('mobile: abrir, tocar un chip y cerrar el bottom sheet no mueve la página', async ({ page }) => {
    await trackLayoutShifts(page);
    await page.setViewportSize(MOBILE);
    await openCatalog(page, '/products?category=Remeras');
    await waitForCards(page);
    await shiftTotal(page);
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
    await page.getByRole('dialog').getByRole('button', { name: 'M', exact: true }).click();
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await shiftTotal(page)).toBeLessThan(CLS_BUDGET);
  });
});

test.describe('prefers-reduced-motion', () => {
  const computed = (page: Page, selector: string) =>
    page.locator(selector).first().evaluate((el) => {
      const style = getComputedStyle(el);
      return { animation: style.animationName, transition: style.transitionDuration };
    });

  test('sin reducir movimiento los chips y el contador animan; con reducir, no', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await openCatalog(page, URL_WITH_FILTERS);
    await waitForCards(page);
    const normalCount = await computed(page, '.catalog-btn__count');
    expect(normalCount.animation).toBe('catalog-count-pop');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedCount = await computed(page, '.catalog-btn__count');
    expect(reducedCount.animation).toBe('none');
    await page.getByRole('button', { name: /^Filtrar/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const reducedChip = await computed(page, '.catalog-chip');
    expect(parseFloat(reducedChip.transition)).toBe(0);
    const paperTop = await page.waitForTimeout(150).then(() =>
      page.locator('.catalog-drawer__paper').evaluate((el) => ({ top: el.getBoundingClientRect().top, innerHeight: window.innerHeight, height: el.getBoundingClientRect().height })));
    expect(Math.round(paperTop.top + paperTop.height)).toBe(paperTop.innerHeight);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    await expect(dialog).toHaveCount(0);
  });
});

import { test, expect } from '@playwright/test';
import { activeChips, chip, DESKTOP, urlParams } from './helpers/catalogUi';
import { installCatalogMock } from './helpers/catalogMock';

// Carrera de toques rápidos (TC-CATF-32) con endpoint simulado. Requiere Vite en http://localhost:5173.

test.describe('carreras de filtros (TC-CATF-32)', () => {
  test.use({ viewport: DESKTOP });

  test('talle y color tocados sin pausa quedan aplicados los dos', async ({ page }) => {
    await installCatalogMock(page);
    await page.goto('/products?category=Remeras');
    const size = chip(page, 'M');
    const color = chip(page, 'Negro');
    await expect(size).toBeVisible();
    await size.click();
    await color.click();
    await expect(activeChips(page)).toContainText('Talle M');
    await expect(activeChips(page)).toContainText('Negro');
    expect(urlParams(page).getAll('size')).toEqual(['M']);
    expect(urlParams(page).getAll('color')).toEqual(['Negro']);
  });

  test('dos toques en el mismo turno de eventos (sin render entre medio) también se conservan', async ({ page }) => {
    await installCatalogMock(page);
    await page.goto('/products?category=Remeras');
    await expect(chip(page, 'M')).toBeVisible();
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll<HTMLButtonElement>('.catalog-chip')];
      buttons.find((b) => b.textContent?.trim() === 'M')?.click();
      buttons.find((b) => b.textContent?.trim() === 'Negro')?.click();
    });
    await expect(activeChips(page)).toContainText('Talle M');
    await expect(activeChips(page)).toContainText('Negro');
  });

  test('doble click rápido en el mismo chip lo activa y desactiva (queda sin filtro)', async ({ page }) => {
    const mock = await installCatalogMock(page);
    await page.goto('/products?category=Remeras');
    await expect(chip(page, 'M')).toBeVisible();
    await chip(page, 'M').dblclick();
    await expect(chip(page, 'M')).toHaveAttribute('aria-pressed', 'false');
    expect(urlParams(page).getAll('size')).toEqual([]);
    await expect(activeChips(page)).toHaveCount(0);
    await expect(page.getByText(/productos? encontrados?\.|Mostrando/)).toBeAttached();
    expect(mock.requests.length).toBeLessThanOrEqual(3);
  });
});

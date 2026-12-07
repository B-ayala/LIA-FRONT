import { expect, type Page } from '@playwright/test';

/** En pantallas angostas el menú lateral del panel arranca cerrado: se abre con el botón ☰. */
export const openAdminNavIfCollapsed = async (page: Page) => {
  const toggle = page.getByRole('button', { name: 'Abrir menú del panel' });
  await expect(page.locator('.admin-sidebar')).toBeAttached();
  if (await toggle.isVisible()) {
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Cerrar menú del panel' })).toHaveAttribute('aria-expanded', 'true');
  }
};

import { defineConfig, devices } from '@playwright/test';

const CATALOG_SPECS = /catalog-filters-.*\.spec\.ts/;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'] },
    },
    // Emulación (motor + viewport + user agent), NO dispositivos reales. Solo corren las specs del catálogo.
    { name: 'webkit', testMatch: CATALOG_SPECS, use: { ...devices['Desktop Safari'] } },
    { name: 'iphone-se', testMatch: CATALOG_SPECS, use: { ...devices['iPhone SE'] } },
    { name: 'pixel-7', testMatch: CATALOG_SPECS, use: { ...devices['Pixel 7'] } },
    { name: 'galaxy-s24', testMatch: CATALOG_SPECS, use: { ...devices['Galaxy S24'] } },
  ],
});

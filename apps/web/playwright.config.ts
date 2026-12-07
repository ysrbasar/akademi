import { defineConfig, devices } from '@playwright/test';

/**
 * Uçtan uca testler çalışan API (4000) ve web (3000) sunucularına karşı koşar.
 * Yerelde: `pnpm --filter @odak/api start` ve `pnpm --filter @odak/web start`, ardından `pnpm test:e2e`.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'masaustu', use: { ...devices['Desktop Chrome'] }, grepInvert: /@mobil/ },
    { name: 'mobil', use: { ...devices['Pixel 7'] }, grep: /@mobil/ },
  ],
});

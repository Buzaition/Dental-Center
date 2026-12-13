import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: false,
  use: {
    baseURL: 'http://127.0.0.1:4317',
    launchOptions: process.env.DENTAL_TEST_CHROMIUM ? { executablePath: process.env.DENTAL_TEST_CHROMIUM } : undefined,
    trace: 'retain-on-failure',
  },
});

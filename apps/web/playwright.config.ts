import { defineConfig, devices } from '@playwright/test';

/** Uses the built website and API like a visitor. e2e/start.ts starts both. */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/start.ts',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
    // Every step with a picture. Open it with: npx playwright show-trace <file>
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'], testMatch: 'public-pages.spec.ts' },
  ],
});

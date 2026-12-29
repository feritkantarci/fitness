import { defineConfig } from '@playwright/test';

const useSystemChrome = process.platform === 'darwin' && !process.env.PLAYWRIGHT_SKIP_SYSTEM_CHROME;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    ...(useSystemChrome ? { channel: 'chrome' } : {}),
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run start -- --port 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

import { defineConfig } from '@playwright/test';

/** Uses the Edge that is already installed, so no browser is downloaded. Set CHANNEL=chrome for Chrome. */
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:4319',
    channel: process.env.CHANNEL ?? 'msedge',
    viewport: { width: 1440, height: 900 },
    // The game follows the browser's language, so the tests say which one they read.
    locale: 'en-US',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run preview -- --port 4319 --strictPort',
    url: 'http://localhost:4319',
    reuseExistingServer: false,
  },
});

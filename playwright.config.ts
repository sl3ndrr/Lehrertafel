
import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: origin + '/Lehrertafel/',
    timezoneId: 'Europe/Berlin',
    viewport: { width: 1024, height: 768 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: origin + '/Lehrertafel/',
    timeout: 15_000,
  },
});

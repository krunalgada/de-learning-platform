import { defineConfig, devices } from '@playwright/test';

// Port is 4321 by default; set E2E_PORT to use another (e.g. when a dev server already holds 4321).
const port = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false, // fail loudly rather than silently test a stale dev server
    timeout: 300_000,
  },
});

import { defineConfig, devices } from '@playwright/test'

/**
 * The end-to-end tests, against the dev servers, which are started if they aren't running.
 * `npm run test:e2e` runs them in Chromium; `npm run test:e2e:all-browsers` adds Firefox and
 * WebKit, for a check before a release. CI doesn't run them: they need the database and the Clerk
 * keys. See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  /* Signs the e2e collector up with Clerk and gives them a profile; see the file for details. */
  globalSetup: './e2e/global.setup.ts',
  /* Progress in the terminal; `npx playwright show-report` opens the full report afterwards. */
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    /* The browser shows, so you can watch the tests. */
    headless: false,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: [
    { command: 'npm run dev', port: 5173, reuseExistingServer: true },
    {
      /* The API, which needs the database running: `docker compose up -d --wait`. */
      command: 'npm run dev:backend',
      cwd: '../..',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: true,
    },
  ],
})

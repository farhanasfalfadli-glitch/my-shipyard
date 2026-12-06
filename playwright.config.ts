import { defineConfig, devices } from '@playwright/test';

const PORT = '4173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Checklist rilis §7.5 (lintas browser): `ALL_BROWSERS=1 npm run e2e`.
    ...(process.env['ALL_BROWSERS']
      ? [
          // Uji fps memakai flag GPU khusus Chromium.
          { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /performance/ },
          { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /performance/ },
          {
            name: 'edge',
            use: { ...devices['Desktop Edge'], channel: 'msedge' },
            testIgnore: /performance/,
          },
        ]
      : []),
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});

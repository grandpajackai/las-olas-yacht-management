import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const baseURL = `http://127.0.0.1:${port}/las-olas-yacht-management/`;

export default defineConfig({
  testDir: 'tests',
  testMatch: ['e2e.spec.mjs', 'walkthrough.spec.mjs'],
  timeout: 120000,
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  use: { baseURL },
  webServer: {
    command: `mkdir -p .serve && ln -sfn "$(pwd)/docs" .serve/las-olas-yacht-management && python3 -m http.server ${port} --bind 127.0.0.1 --directory .serve`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 20000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        userAgent: devices['iPhone 13'].userAgent,
      },
    },
  ],
});

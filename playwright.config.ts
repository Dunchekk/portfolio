import { defineConfig, devices } from '@playwright/test';
if (!process.env.DATABASE_URL?.includes('portfolio_test_'))
  throw new Error('Run npm run test:e2e with TEST_DATABASE_URL, not playwright directly.');
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://127.0.0.1:3100', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start -- --port 3100',
    url: 'http://127.0.0.1:3100/admin/login',
    reuseExistingServer: false,
    timeout: 60000,
  },
});

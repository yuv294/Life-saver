import { defineConfig } from '@playwright/test'

// Runs against the production build (npm run build first) and a mock API with fixed data.
export default defineConfig({
  testDir: './e2e',
  workers: 1, // the mock API keeps one shared task list
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://localhost:3000', viewport: { width: 1350, height: 940 }, trace: 'retain-on-failure' },
  webServer: [
    { command: 'node e2e/mock-api.mjs', url: 'http://localhost:8000/health', reuseExistingServer: !process.env.CI },
    { command: 'npx next start -p 3000', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI },
  ],
})

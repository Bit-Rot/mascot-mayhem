import { defineConfig, devices } from '@playwright/test';

const externalUrl = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalUrl ?? 'http://127.0.0.1:4186/mascot-mayhem/';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'touch', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: externalUrl ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4186 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});

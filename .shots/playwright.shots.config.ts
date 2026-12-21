import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './shots',
  fullyParallel: false,
  workers: 1,
  timeout: 900_000,
  globalTimeout: 2_400_000,
  reporter: 'list',
  use: { navigationTimeout: 30_000, actionTimeout: 8_000, baseURL: 'http://127.0.0.1:5173', timezoneId: 'Asia/Jakarta', locale: 'en-US' },
  projects: [
    { name: 'desktop-light', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, colorScheme: 'light' } },
    { name: 'desktop-dark', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, colorScheme: 'dark' } },
    { name: 'tablet-light', use: { ...devices['Desktop Chrome'], viewport: { width: 900, height: 1100 }, colorScheme: 'light' } },
    { name: 'mobile-light', use: { ...devices['Pixel 7'], colorScheme: 'light' } },
    { name: 'mobile-dark', use: { ...devices['Pixel 7'], colorScheme: 'dark' } },
  ],
  webServer: { command: 'npm run dev -- --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
})

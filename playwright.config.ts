import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // GitHub Actions의 Ubuntu에도 Chrome이 있어서 브라우저를 따로 내려받지 않는다.
  use: { channel: 'chrome', trace: 'retain-on-failure' },
})

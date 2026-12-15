
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: 'modalidades.spec.ts',
  reporter: 'list',
  use: { baseURL: process.env.MODALIDADES_E2E_URL ?? 'http://localhost:3001' },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
})

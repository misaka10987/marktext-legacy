import { defineConfig } from '@playwright/test'

export default defineConfig({
  timeout: 30000,
  workers: 1,
  use: {
    headless: false,
    viewport: { width: 1280, height: 720 }
  }
})

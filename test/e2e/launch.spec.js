import { expect, test } from '@playwright/test'
import { launchElectron } from './helpers.js'

test.describe('Check Launch MarkText', async () => {
  let app = null
  let page = null

  test.beforeAll(async () => {
    const { app: electronApp, page: firstPage } = await launchElectron()
    app = electronApp
    page = firstPage
  })

  test.afterAll(async () => {
    await app.close()
  })

  test('Empty MarkText', async () => {
    await expect(page.locator('[contenteditable=true]').first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!window.Prism?.languages.yaml)).toBe(true)
    const title = await page.title()
    expect(/^MarkText|Untitled-1 - MarkText$/.test(title)).toBeTruthy()
  })
})

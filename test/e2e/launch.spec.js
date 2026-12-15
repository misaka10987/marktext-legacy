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

  test('Switching themes updates the editor background and restores light mode', async () => {
    const editor = page.locator('.editor-with-tabs')
    const themes = {
      dark: 'rgb(40, 40, 40)',
      graphite: 'rgb(247, 247, 247)',
      'material-dark': 'rgb(52, 57, 63)',
      'one-dark': 'rgb(40, 44, 52)',
      ulysses: 'rgb(243, 243, 243)',
      light: 'rgb(255, 255, 255)'
    }
    for (const [theme, color] of Object.entries(themes)) {
      await app.evaluate(({ BrowserWindow }, theme) => {
        BrowserWindow.getAllWindows()[0].webContents.send('mt::user-preference', { theme })
      }, theme)
      await expect(editor).toHaveCSS('background-color', color)
    }
  })
})

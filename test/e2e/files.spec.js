import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { launchElectron } from './helpers.js'

test('Open a Markdown file and save edits through the File menu', async () => {
  const pathname = test.info().outputPath('sample.md')
  await writeFile(pathname, 'initial text\n')
  const { app, page } = await launchElectron()
  try {
    await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
      const win = BrowserWindow.getAllWindows()[0]
      ipcMain.emit('app-open-file-by-id', win.id, file)
    }, pathname)
    const editor = page.locator('[contenteditable=true]').filter({ hasText: 'initial text' }).first()
    await editor.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' updated')
    await expect(editor).toContainText('updated')
    await app.evaluate(({ BrowserWindow, Menu }) => {
      const win = BrowserWindow.getAllWindows()[0]
      const file = Menu.getApplicationMenu().items.find(item => item.label.replace('&', '') === 'File')
      const save = file.submenu.items.find(item => item.label === 'Save')
      save.click(save, win)
    })
    await expect.poll(() => readFile(pathname, 'utf8')).toContain('updated')
  } finally {
    await app.close()
  }
})

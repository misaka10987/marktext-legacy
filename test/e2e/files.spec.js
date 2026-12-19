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

test('Tab shortcuts restore unsaved edits in the correct document', async () => {
  const { app, page } = await launchElectron()
  try {
    const editor = page.locator('[contenteditable=true]').first()
    for (const name of ['first', 'second']) {
      const pathname = test.info().outputPath(name + '.md')
      await writeFile(pathname, name + '\n')
      await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
        ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, file)
      }, pathname)
      await expect(editor).toContainText(name)
      if (name === 'first') {
        await editor.click()
        await page.keyboard.press('End')
        await page.keyboard.insertText(' edited')
        await expect(editor).toContainText('edited')
      }
    }
    await page.keyboard.press('Control+1')
    await expect(editor).toContainText('first edited')
    await page.keyboard.press('Control+2')
    await expect(editor).toContainText('second')
    await expect(editor).not.toContainText('edited')
    await page.keyboard.press('Control+1')
    await expect(editor).toContainText('first edited')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s')
    await expect.poll(() => readFile(test.info().outputPath('first.md'), 'utf8')).toContain('edited')
  } finally {
    await app.close()
  }
})

test('Source mode and preview preserve changes in both directions', async () => {
  const { app, page } = await launchElectron()
  try {
    const file = test.info().outputPath('sync.md')
    await writeFile(file, 'preview')
    await app.evaluate(({ BrowserWindow, ipcMain }, pathname) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, file)
    const preview = page.locator('[contenteditable=true]').first()
    await expect(preview).toContainText('preview')
    await preview.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' change')
    const toggle = process.platform === 'darwin' ? 'Meta+Alt+s' : 'Control+e'
    await page.keyboard.press(toggle)
    const source = page.locator('.source-code .CodeMirror-code')
    await expect(source).toContainText('preview change')
    await source.locator('.CodeMirror-line').first().click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' from source')
    await expect(source).toContainText('from source')
    const changed = await source.locator('.CodeMirror-line').first().innerText()
    await page.keyboard.press(toggle)
    await expect(source).toHaveCount(0)
    await expect(preview).toContainText(changed)
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s')
    await expect.poll(() => readFile(file, 'utf8')).toContain(changed)
  } finally {
    await app.close()
  }
})

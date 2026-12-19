import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { launchElectron } from './helpers.js'

// Playwright's CDP key events bypass Electron's before-input-event shortcuts.
const shortcut = (app, keyCode, modifiers = ['control']) =>
  app.evaluate(({ BrowserWindow }, { keyCode, modifiers }) => {
    const win = BrowserWindow.getAllWindows()[0]
    win.focus()
    for (const type of ['keyDown', 'keyUp']) {
      win.webContents.sendInputEvent({ type, keyCode, modifiers })
    }
  }, { keyCode, modifiers })

const saveShortcut = app => shortcut(app, 'S', [process.platform === 'darwin' ? 'meta' : 'control'])

const withEditor = async run => {
  const { app, page } = await launchElectron()
  try {
    await run(app, page)
  } catch (error) {
    // Avoid a save prompt for the temporary file masking the original assertion.
    if (!page.isClosed()) {
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(win => { win.destroy() }))
    }
    throw error
  } finally {
    await app.close()
  }
}

test('Open a Markdown file and save edits through the File menu', async () => {
  const pathname = test.info().outputPath('sample.md')
  await writeFile(pathname, 'initial text\n')
  await withEditor(async (app, page) => {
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
  })
})

test('Tab shortcuts restore unsaved edits in the correct document', async () => {
  await withEditor(async (app, page) => {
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
    await shortcut(app, '1')
    await expect(editor).toContainText('first edited')
    await shortcut(app, '2')
    await expect(editor).toContainText('second')
    await expect(editor).not.toContainText('edited')
    await shortcut(app, '1')
    await expect(editor).toContainText('first edited')
    await saveShortcut(app)
    await expect.poll(() => readFile(test.info().outputPath('first.md'), 'utf8')).toContain('edited')
  })
})

test('Source mode and preview preserve changes in both directions', async () => {
  await withEditor(async (app, page) => {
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
    const toggle = () => process.platform === 'darwin' ? shortcut(app, 'S', ['meta', 'alt']) : shortcut(app, 'E')
    await toggle()
    const source = page.locator('.source-code .CodeMirror-code')
    await expect(source).toContainText('preview change')
    await source.locator('.CodeMirror-line').first().click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' from source')
    await expect(source).toContainText('from source')
    const changed = await source.locator('.CodeMirror-line').first().innerText()
    await toggle()
    await expect(source).toHaveCount(0)
    await expect(preview).toContainText(changed)
    await saveShortcut(app)
    await expect.poll(() => readFile(file, 'utf8')).toContain(changed)
  })
})

test('Word count stays inside the editor when the sidebar collapses', async () => {
  test.skip(process.platform === 'darwin', 'macOS uses the right toolbar')
  await withEditor(async (app, page) => {
    await app.evaluate(({ BrowserWindow }) => {
      const { webContents } = BrowserWindow.getAllWindows()[0]
      webContents.send('mt::user-preference', { titleBarStyle: 'custom' })
      webContents.send('mt::set-view-layout', { showSideBar: true })
    })
    const counter = page.locator('.left-toolbar .word-count')
    const sidebar = page.locator('.side-bar')
    await expect(counter).toBeVisible()
    await expect(sidebar).toBeVisible()
    const files = sidebar.locator('.left-column li').first()
    for (const expanded of [true, false]) {
      if (await sidebar.locator('.right-column').isVisible() !== expanded) await files.click()
      await expect(sidebar.locator('.right-column')).toBeVisible({ visible: expanded })
      const bounds = await sidebar.boundingBox()
      expect((await counter.boundingBox()).x).toBeGreaterThanOrEqual(bounds.x + bounds.width)
    }
  })
})

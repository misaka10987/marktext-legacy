import { EventEmitter } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { writeFile as output } from '../../../src/main/filesystem'
import { loadMarkdownFile, writeMarkdownFile } from '../../../src/main/filesystem/markdown'
import Watcher from '../../../src/main/filesystem/watcher'
import parseArgs from '../../../src/main/cli/parser'

vi.mock('electron', () => ({ app: {} }))
vi.mock('electron-log', () => ({ default: { error: vi.fn() } }))
vi.mock('ced', () => ({ default: () => 'ASCII' }))
const watch = vi.hoisted(() => vi.fn())
vi.mock('chokidar', () => ({ watch }))

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'marktext-files-'))
})
afterEach(async () => {
  vi.useRealTimers()
  await rm(dir, { recursive: true, force: true })
})

it('preserves BOM and CRLF across a Markdown round trip', async () => {
  const name = path.join(dir, 'a.md')
  const text = '\uFEFF中文\r\nline\r\n'
  await writeFile(name, text)
  const doc = await loadMarkdownFile(name, 'lf', false)
  expect(doc).toMatchObject({ markdown: '中文\nline\n', lineEnding: 'crlf', trimTrailingNewline: 1 })
  await writeMarkdownFile(path.join(dir, 'copy'), doc.markdown, doc)
  expect(await readFile(path.join(dir, 'copy.md'), 'utf8')).toBe(text)
})

it('propagates missing files and write failures', async () => {
  const name = path.join(dir, 'missing.md')
  await expect(loadMarkdownFile(name, 'lf')).rejects.toMatchObject({ code: 'ENOENT' })
  await expect(output('', 'text')).rejects.toThrow('without path')
  await expect(output(dir, 'text')).rejects.toThrow()
})

it('cancels pending file events and rename timers when removing a watcher', async () => {
  vi.useFakeTimers()
  const backend = Object.assign(new EventEmitter(), { close: vi.fn(async () => {}), add: vi.fn(), unwatch: vi.fn() })
  watch.mockReturnValue(backend)
  const win = { id: 1, webContents: { send: vi.fn() }, isDestroyed: () => false }
  const prefs = { getItem: () => false, getPreferredEol: () => 'lf' as const, getAll: vi.fn() }
  const watcher = new Watcher(prefs)
  const name = path.join(dir, 'a.md')
  for (const byWindow of [false, true]) {
    backend.removeAllListeners()
    const close = watcher.watch(win, name, 'file')
    backend.emit('raw', 'rename')
    backend.emit('change', name)
    if (byWindow) watcher.unwatchByWindowId(1)
    else watcher.unwatch(win, name, 'file')
    close()
    expect(vi.getTimerCount()).toBe(0)
    await Promise.resolve()
  }
  expect(backend.close).toHaveBeenCalledTimes(2)
  expect(prefs.getAll).not.toHaveBeenCalled()
  expect(win.webContents.send).not.toHaveBeenCalled()
})

it('parses CLI aliases, counted verbosity and strict unknown flags', () => {
  expect(parseArgs(['-n', '-vv', 'note.md'])).toMatchObject({ '--new-window': true, '--verbose': 2, _: ['note.md'] })
  expect(() => parseArgs(['--invalid'], false)).toThrow()
})

import { beforeEach, expect, expectTypeOf, it, vi } from 'vitest'
import { invoke, listen, send } from '@/ipc'
import KeybindingConfigurator from '@/prefComponents/keybindings/KeybindingConfigurator'
import { on, registerKeybindings } from '../../../src/main/ipc'
import type { Keybindings } from 'common/ipc'
import defaults from '../../../static/preference.json'

vi.mock('@/util', () => ({ isOsx: false }))
const ipc = vi.hoisted(() => {
  type Callback = (event: object, ...args: unknown[]) => unknown
  const requests = new Map<string, Callback>()
  const events = new Map<string, Callback>()
  const replies = new Map<string, Callback>()
  const sender = { send: (key: string, ...args: unknown[]) => replies.get(key)?.({}, ...args) }
  return {
    ipcMain: {
      handle: (key: string, fn: Callback) => requests.set(key, fn),
      on: (key: string, fn: Callback) => events.set(key, fn)
    },
    ipcRenderer: {
      invoke: async (key: string, ...args: unknown[]) => requests.get(key)?.({ sender }, ...args),
      send: (key: string, ...args: unknown[]) => events.get(key)?.({ sender }, ...args),
      on: (key: string, fn: Callback) => replies.set(key, fn)
    }
  }
})
vi.mock('electron', () => ipc)

const keys = new Map([['file.save', 'Ctrl+S']])
const save = vi.fn<(bindings: Keybindings) => Promise<boolean>>()
beforeEach(() => {
  save.mockReset().mockResolvedValue(true)
  registerKeybindings({
    keys,
    getDefaultKeybindings: () => keys,
    getUserKeybindings: () => new Map(),
    setUserKeybindings: save,
    openConfigInFileManager: vi.fn()
  })
})

it('keeps maps for settings and sends a plain object to the command center', async () => {
  const settings = await invoke('mt::keybinding-get-pref-keybindings')
  expect(settings).toEqual({ defaultKeybindings: keys, userKeybindings: new Map() })
  const receive = vi.fn()
  listen('mt::keybindings-response', receive)
  send('mt::request-keybindings')
  expect(receive).toHaveBeenCalledWith({ 'file.save': 'Ctrl+S' })
})

it('keeps unsaved changes after a write failure and allows retry and unbinding', async () => {
  const config = new KeybindingConfigurator(keys, new Map())
  config.change('file.save', 'Ctrl+Alt+S')
  save.mockResolvedValueOnce(false)
  expect(await config.save()).toBe(false)
  expect(config.isDirty).toBe(true)
  expect(await config.save()).toBe(true)
  expect(config.isDirty).toBe(false)
  expect(save).toHaveBeenCalledWith(new Map([['file.save', 'Ctrl+Alt+S']]))
  config.unbind('file.save')
  expect(await config.save()).toBe(true)
  expect(save).toHaveBeenLastCalledWith(new Map([['file.save', '']]))
})

it('rejects malformed requests before calling the store', async () => {
  const channel = 'mt::keybinding-save-user-keybindings'
  for (const input of [{}, null, new Map([['file.save', 1]]), new Map([['unknown', '']]), new Map([['file.save', 'bad-key']])]) {
    expect(await ipc.ipcRenderer.invoke(channel, input)).toBe(false)
  }
  await expect(ipc.ipcRenderer.invoke(channel)).rejects.toThrow(TypeError)
  expect(save).not.toHaveBeenCalled()
})

it('checks the whole preference patch before dispatch', () => {
  const update = vi.fn()
  const channel = 'mt::set-user-preference'
  on(channel, update)
  send(channel, defaults)
  send(channel, { autoSave: true, searchExclusions: ['*.tmp'] })
  for (const patch of [{ autoSave: 1 }, { spellcheckerLanguage: 1 }, { unknown: true }, { autoSaveDelay: 0 }, { searchExclusions: [1] }, null]) {
    ipc.ipcRenderer.send(channel, patch)
  }
  expect(update).toHaveBeenCalledTimes(2)
})

it('checks paths, cursor positions and window IDs', () => {
  const open = vi.fn()
  on('mt::open-file', open)
  on('mt::open-file-by-window-id', open)
  const anchor = { line: 0, ch: 1 }
  send('mt::open-file', 'a.md', { cursor: { anchor, focus: anchor, isCollapsed: true } })
  send('mt::open-file', 'b.md', {})
  send('mt::open-file-by-window-id', 1, 'a.md')
  ipc.ipcRenderer.send('mt::open-file', '', {})
  ipc.ipcRenderer.send('mt::open-file', 'a.md', { cursor: {} })
  ipc.ipcRenderer.send('mt::open-file-by-window-id', '1', 'a.md')
  expect(open).toHaveBeenCalledTimes(3)
})

it('checks IPC contracts at compile time', () => {
  expectTypeOf(invoke<'mt::keybinding-save-user-keybindings'>).returns.toEqualTypeOf<Promise<boolean>>()
  // Compile these calls without sending invalid messages.
  const invalidCalls = () => {
    // @ts-expect-error Settings use a Map, not a serialized record.
    invoke('mt::keybinding-save-user-keybindings', { 'file.save': '' })
    // @ts-expect-error One-way events cannot be invoked.
    invoke('mt::ask-for-user-preference')
    // @ts-expect-error Wrong preference value type.
    send('mt::set-user-preference', { autoSave: 1 })
    // @ts-expect-error Window IDs are numbers.
    send('mt::open-file-by-window-id', '1', 'a.md')
    // @ts-expect-error Main handlers receive a path before options.
    on('mt::open-file', (_event, path: number) => path)
  }
  expectTypeOf(invalidCalls).returns.toBeVoid()
})

it('validates every document before dispatching a save or close request', () => {
  const receive = vi.fn()
  const doc = {
    id: 'mt-1',
    pathname: '',
    markdown: '',
    options: { encoding: { encoding: 'utf8' }, lineEnding: 'lf' as const, adjustLineEndingOnSave: false }
  }
  on('mt::response-file-save', receive)
  on('mt::close-window-confirm', receive)
  send('mt::response-file-save', doc)
  send('mt::close-window-confirm', [doc])
  ipc.ipcRenderer.send('mt::response-file-save', { ...doc, markdown: null })
  ipc.ipcRenderer.send('mt::close-window-confirm', [doc, { ...doc, options: {} }])
  expect(receive).toHaveBeenCalledTimes(2)
})

it('requires both paths for rename and only the source for move', () => {
  const receive = vi.fn()
  on('mt::rename', receive)
  on('mt::response-file-move-to', receive)
  const source = { id: 'mt-1', pathname: 'before.md' }
  send('mt::rename', { ...source, newPathname: 'after.md' })
  send('mt::response-file-move-to', source)
  ipc.ipcRenderer.send('mt::rename', source)
  ipc.ipcRenderer.send('mt::response-file-move-to', { ...source, pathname: '' })
  expect(receive).toHaveBeenCalledTimes(2)
})

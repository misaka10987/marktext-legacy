import { afterEach, expect, it, vi } from 'vitest'
import { useRendererSave } from '../../../src/main/keyboard/waylandSave'
import { handleSaveShortcut } from '@/util/saveShortcut'

afterEach(() => vi.unstubAllEnvs())

it('routes only the Wayland Ctrl+S binding to the renderer', () => {
  const route = accelerator => useRendererSave({ getAccelerator: () => accelerator })
  vi.stubEnv('XDG_SESSION_TYPE', 'wayland')
  expect(route('Ctrl+S')).toBe(process.platform === 'linux')
  expect(route('Ctrl+Shift+S')).toBe(false)
  expect(route(null)).toBe(false)
  vi.stubEnv('XDG_SESSION_TYPE', 'x11')
  expect(route('Ctrl+S')).toBe(false)
})

it('saves once and leaves subsequent IME keys untouched', () => {
  const save = vi.fn()
  const press = options => {
    const event = new KeyboardEvent('keydown', { cancelable: true, ctrlKey: true, key: 's', ...options })
    handleSaveShortcut(event, save)
    return event.defaultPrevented
  }
  expect(press({})).toBe(true)
  expect(press({ repeat: true })).toBe(true)
  expect(press({ key: 'Process', ctrlKey: false, keyCode: 229 })).toBe(false)
  expect(press({ key: '，', ctrlKey: false })).toBe(false)
  expect(press({ isComposing: true })).toBe(false)
  expect(press({ shiftKey: true })).toBe(false)
  expect(save).toHaveBeenCalledTimes(1)
})

vi.mock('electron', () => ({}))
vi.mock('electron-log', () => ({ default: {} }))
vi.mock('../../../src/main/keyboard/index.js', () => ({}))
vi.mock('@hfelix/electron-localshortcut', () => ({}))
vi.mock('common/filesystem', () => ({}))

it('excludes display-only accelerators from before-input-event handlers', async () => {
  const { parseMenu } = await import('../../../src/main/keyboard/shortcutHandler')
  const click = vi.fn()
  const shortcuts = parseMenu([{
 submenu: [
    { accelerator: 'Ctrl+S', registerAccelerator: false, click },
    { accelerator: 'Ctrl+Shift+S', click }
  ]
}])
  expect(shortcuts.map(item => item.accelerator)).toEqual(['Ctrl+Shift+S'])
})

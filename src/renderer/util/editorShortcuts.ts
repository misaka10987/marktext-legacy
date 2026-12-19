// Use the same accelerator parser and keyboard layout normalization as
// electron-localshortcut's main-process handler, including shifted symbols.
import { isCompositionEvent } from '@hfelix/electron-localshortcut'
import { normalizeKeyboardEvent, isValidKeyBinding, setKeyboardLayout } from '@hfelix/electron-localshortcut/src/atom-keymap'
import { toKeyEvent } from '@hfelix/electron-localshortcut/src/convert-accelerator'
import matches from '@hfelix/electron-localshortcut/src/match-accelerator'

import type { KeyboardInfo } from 'common/ipc'
export const registerEditorShortcuts = (ipc: Electron.IpcRenderer, target: Window) => {
  let bindings: ReturnType<typeof toKeyEvent>[] = []
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || isCompositionEvent(event) || event.keyCode === 229 ||
        event.key === 'Process' || event.getModifierState('AltGraph')) return

    const key = normalizeKeyboardEvent(event)
    if (!isValidKeyBinding(key)) return
    const index = bindings.findIndex(binding => matches(binding, key))
    if (index < 0) return

    // Run before editor handlers (e.g. Tab) and prevent native editing twice.
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat) ipc.send('mt::editor-shortcut', index)
  }

  ipc.on('mt::editor-shortcuts', (_, accelerators: string[], { layout, keymap }: KeyboardInfo) => {
    setKeyboardLayout(layout, keymap)
    bindings = accelerators.map(accelerator => toKeyEvent(accelerator))
    target.addEventListener('keydown', onKeyDown, true)
  })
}

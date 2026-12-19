import type { BrowserWindow, MenuItem, MenuItemConstructorOptions } from 'electron'
import type { Keybindings as BindingMap } from 'common/ipc'
import { shell, Menu } from 'electron'
import fs from 'fs'
import fsPromises from 'fs/promises'
import path from 'path'
import log from 'electron-log'
import { electronLocalshortcut, isValidElectronAccelerator } from '@hfelix/electron-localshortcut'
import { isFile2 } from 'common/filesystem'
import { isEqualAccelerator } from 'common/keybinding'
import { isLinux, isOsx } from '../config'
import { getKeyboardInfo, keyboardLayoutMonitor } from '../keyboard'
import keybindingsDarwin from './keybindingsDarwin'
import keybindingsLinux from './keybindingsLinux'
import keybindingsWindows from './keybindingsWindows'

export const useRendererShortcuts = () => isLinux && process.env.XDG_SESSION_TYPE === 'wayland'

export interface Shortcut {
  accelerator?: string
  id?: string | null
  click: (item: MenuItem | null, win: BrowserWindow, event?: Electron.KeyboardEvent) => void
}

export type MenuTemplate = Omit<MenuItemConstructorOptions, 'click' | 'submenu'> & {
  click?(item: MenuItem | null, win: BrowserWindow | undefined, event?: Electron.KeyboardEvent): void
  submenu?: MenuTemplate[]
}

class Keybindings {
  readonly configPath: string
  keys: BindingMap
  userKeybindings: BindingMap

  /**
   * @param {string} userDataPath The user data path.
   */
  constructor (userDataPath: string) {
    this.configPath = path.join(userDataPath, 'keybindings.json')

    this.userKeybindings = new Map()
    this.keys = this.getDefaultKeybindings()
    this._prepareKeyMapper()

    // Load user-defined keybindings
    this._loadLocalKeybindings()
  }

  getAccelerator (id: string) {
    return this.keys.get(id) || undefined
  }

  registerKeyHandlers (win: BrowserWindow, acceleratorMap: Shortcut[]) {
    // Cancelling before-input-event on Wayland can swallow subsequent fcitx5
    // punctuation commits. Let Chromium deliver keydown to the editor first.
    if (useRendererShortcuts()) {
      const contents = win.webContents
      const shortcuts = acceleratorMap.filter(item => item.accelerator)
      const sendShortcuts = () => {
        contents.send('mt::editor-shortcuts', shortcuts.map(item => item.accelerator), getKeyboardInfo())
      }
      contents.on('did-finish-load', sendShortcuts)
      keyboardLayoutMonitor.addListener(sendShortcuts)
      contents.once('destroyed', () => keyboardLayoutMonitor.removeListener(sendShortcuts))
      contents.ipc.on('mt::editor-shortcut', (event, index) => {
        if (event.senderFrame !== contents.mainFrame || !Number.isInteger(index) || !shortcuts[index]) return
        callMenuCallback(shortcuts[index], win)
      })
      return
    }

    for (const item of acceleratorMap) {
      let { accelerator } = item
      if (accelerator == null || accelerator === '') {
        continue
      }

      // Regisiter shortcuts on the BrowserWindow instead of using Chromium's native menu.
      // This makes it possible to receive key down events before Chromium/Electron and we
      // can handle reserved Chromium shortcuts. Afterwards prevent the default action of
      // the event so the native menu is not triggered.
      electronLocalshortcut.register(win, accelerator, () => {
        callMenuCallback(item, win)
        return true // prevent default action
      })
    }
  }

  openConfigInFileManager () {
    const { configPath } = this
    if (!isFile2(configPath)) {
      fs.writeFileSync(configPath, '{\n\n\n}\n', 'utf-8')
    }
    shell.openPath(configPath)
      .catch(err => console.error(err))
  }

  getDefaultKeybindings () {
    if (isOsx) {
      return keybindingsDarwin
    } else if (isLinux) {
      return keybindingsLinux
    }
    return keybindingsWindows
  }

  /**
   * Returns all user key bindings.
   *
   * @returns {Map<String, String>} User key bindings.
   */
  getUserKeybindings () {
    return this.userKeybindings
  }

  /**
   * Sets and saves the given user key bindings on disk.
   *
   * @param {Map<String, String>} userKeybindings New user key bindings.
   * @returns {Promise<Boolean>}
   */
  async setUserKeybindings (userKeybindings: BindingMap) {
    this.userKeybindings = new Map(userKeybindings)
    return this._saveUserKeybindings()
  }

  // --- private --------------------------------

  _prepareKeyMapper () {
    // Update the key mapper to prevent problems on non-US keyboards.
    const { layout, keymap } = getKeyboardInfo()
    electronLocalshortcut.setKeyboardLayout(layout, keymap)

    // Notify key mapper when the keyboard layout was changed.
    keyboardLayoutMonitor.addListener(({ layout, keymap }) => {
      if (global.MARKTEXT_DEBUG && process.env.MARKTEXT_DEBUG_KEYBOARD) {
        console.log('[DEBUG] Keyboard layout changed:\n', layout)
      }
      electronLocalshortcut.setKeyboardLayout(layout, keymap)
    })
  }

  async _saveUserKeybindings () {
    const { configPath, userKeybindings } = this
    try {
      const userKeybindingJson = JSON.stringify(Object.fromEntries(userKeybindings), null, 2)
      await fsPromises.writeFile(configPath, userKeybindingJson, 'utf8')
      return true
    } catch (_) {
      return false
    }
  }

  _loadLocalKeybindings () {
    if (global.MARKTEXT_SAFE_MODE || !isFile2(this.configPath)) {
      return
    }

    const rawUserKeybindings = this._loadUserKeybindingsFromDisk()
    if (!rawUserKeybindings) {
      log.warn('Invalid keybinding configuration: failed to load or parse file.')
      return
    }

    // keybindings.json example:
    // {
    //   "file.save": "CmdOrCtrl+S",
    //   "file.save-as": "CmdOrCtrl+Shift+S"
    // }

    const userAccelerators: BindingMap = new Map()
    for (const key in rawUserKeybindings) {
      if (this.keys.has(key)) {
        const value = rawUserKeybindings[key]
        if (typeof value === 'string') {
          if (value.length === 0) {
            // Unset key
            userAccelerators.set(key, '')
          } else if (isValidElectronAccelerator(value)) {
            userAccelerators.set(key, value)
          } else {
            console.error(`[WARNING] "${value}" is not a valid accelerator.`)
          }
        }
      }
    }

    // Check for duplicate user shortcuts
    for (const [keyA, valueA] of userAccelerators) {
      for (const [keyB, valueB] of userAccelerators) {
        if (valueA !== '' && keyA !== keyB && isEqualAccelerator(valueA, valueB)) {
          const err = `Invalid keybindings.json configuration: Duplicate value for "${keyA}" and "${keyB}"!`
          console.log(err)
          log.error(err)
          return
        }
      }
    }

    if (userAccelerators.size === 0) {
      return
    }

    // Deep clone shortcuts
    const accelerators = new Map(this.keys)

    // Check for duplicate shortcuts
    for (const [userKey, userValue] of userAccelerators) {
      for (const [key, value] of accelerators) {
        // This is a workaround to unset key bindings that the user used in `keybindings.json` before
        // proper settings. Keep this for now, but add the ID to the users key binding that we show the
        // right bindings in settings.
        if (isEqualAccelerator(value, userValue)) {
          // Unset default key
          accelerators.set(key, '')

          // This entry is actually unset because the user used the accelerator.
          if (userAccelerators.get(key) == null) {
            userAccelerators.set(key, '')
          }

          // A accelerator should only exist once in the default map.
          break
        }
      }
      accelerators.set(userKey, userValue)
    }

    // Update key bindings
    this.keys = accelerators

    // Save user keybindings for settings
    this.userKeybindings = userAccelerators
  }

  _loadUserKeybindingsFromDisk (): Record<string, unknown> | null {
    try {
      const obj = JSON.parse(fs.readFileSync(this.configPath, 'utf8'))
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        return null
      }
      return obj
    } catch (_) {
      return null
    }
  }
}

export const parseMenu = (menuTemplate: MenuTemplate | MenuTemplate[]): Shortcut[] | null => {
  const items: Shortcut[] = []
  if (Array.isArray(menuTemplate)) {
    for (const item of menuTemplate) {
      const subitems = parseMenu(item)
      if (subitems) items.push(...subitems)
    }
    return items.length ? items : null
  }
  const { submenu, accelerator, click, id, visible } = menuTemplate
  if (submenu) {
    const subitems = parseMenu(submenu)
    if (subitems) items.push(...subitems)
  } else if ((visible === undefined || visible) && accelerator && click) {
    if (useRendererShortcuts()) menuTemplate.registerAccelerator = false
    items.push({
      accelerator,
      click,
      id // may be null
    })
  }
  return items.length === 0 ? null : items
}

const callMenuCallback = (menuInfo: Shortcut, win: BrowserWindow) => {
  const { click, id } = menuInfo
  if (click) {
    let menuItem = null
    if (id) {
      const menus = Menu.getApplicationMenu()
      menuItem = menus?.getMenuItemById(id) ?? null
    }

    // Allow all shortcuts/menus without id and only enabled menus with id (GH#980).
    if (!menuItem || menuItem.enabled !== false) {
      click(menuItem, win)
    }
  } else {
    console.error('ERROR: callback function is not defined.')
  }
}

export default Keybindings

import type Accessor from '../app/accessor'
import path from 'path'
import { pathToFileURL } from 'url'
import EventEmitter from 'events'
import { isLinux } from '../config'

/**
 * A MarkText window.
 * @typedef {BaseWindow} IApplicationWindow
 * @property {number | null} id Identifier (= browserWindow.id) or null during initialization.
 * @property {Electron.BrowserWindow} browserWindow The browse window.
 * @property {WindowLifecycle} lifecycle The window lifecycle state.
 * @property {WindowType} type The window type.
 */

// Window type marktext support.
export const WindowType = {
  BASE: 'base', // You shold never create a `BASE` window.
  EDITOR: 'editor',
  SETTINGS: 'settings'
} as const

export const WindowLifecycle = {
  NONE: 0,
  LOADING: 1,
  READY: 2,
  QUITTED: 3
} as const

abstract class BaseWindow extends EventEmitter {
  protected readonly _accessor: Accessor
  abstract readonly type: typeof WindowType.EDITOR | typeof WindowType.SETTINGS
  id: number | null
  browserWindow: Electron.BrowserWindow | null
  lifecycle: typeof WindowLifecycle[keyof typeof WindowLifecycle]

  /**
   * @param {Accessor} accessor The application accessor for application instances.
   */
  constructor (accessor: Accessor) {
    super()

    this._accessor = accessor
    this.id = null
    this.browserWindow = null
    this.lifecycle = WindowLifecycle.NONE
  }

  bringToFront () {
    const { browserWindow: win } = this
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    if (!win.isVisible()) win.show()
    if (isLinux) {
      win.focus()
    } else {
      win.moveTop()
    }
  }

  reload () {
    this.browserWindow?.reload()
  }

  destroy () {
    this.lifecycle = WindowLifecycle.QUITTED
    this.emit('window-closed')

    this.removeAllListeners()
    if (this.browserWindow) {
      if (!this.browserWindow.isDestroyed()) this.browserWindow.destroy()
      this.browserWindow = null
    }
    this.id = null
  }

  // --- private ---------------------------------

  _buildUrlWithSettings (windowId: number, env: Accessor['env'], userPreference: Accessor['preferences']) {
    // NOTE: Only send absolutely necessary values. Full settings are delay loaded.
    const { type } = this
    const { debug, paths } = env
    const {
      codeFontFamily,
      codeFontSize,
      hideScrollbar,
      theme,
      titleBarStyle
    } = userPreference.getAll()

    const url = pathToFileURL(path.join(__dirname, 'index.html'))
    url.searchParams.set('udp', paths.userDataPath)
    url.searchParams.set('debug', debug ? '1' : '0')
    url.searchParams.set('wid', String(windowId))
    url.searchParams.set('type', type)

    // Settings
    url.searchParams.set('cff', codeFontFamily)
    url.searchParams.set('cfs', String(codeFontSize))
    url.searchParams.set('hsb', hideScrollbar ? '1' : '0')
    url.searchParams.set('theme', theme)
    url.searchParams.set('tbs', titleBarStyle)

    return url
  }

  _buildUrlString (windowId: number, env: Accessor['env'], userPreference: Accessor['preferences']) {
    return this._buildUrlWithSettings(windowId, env, userPreference).toString()
  }

  _getPreferredBackgroundColor (theme: string) {
    // Hardcode the theme background color and show the window direct for the fastet window ready time.
    // Later with custom themes we need the background color (e.g. from meta information) and wait
    // that the window is loaded and then pass theme data to the renderer.
    switch (theme) {
      case 'dark':
        return '#282828'
      case 'material-dark':
        return '#34393f'
      case 'ulysses':
        return '#f3f3f3'
      case 'graphite':
        return '#f7f7f7'
      case 'one-dark':
        return '#282c34'
      default:
        return '#ffffff'
    }
  }
}

export default BaseWindow

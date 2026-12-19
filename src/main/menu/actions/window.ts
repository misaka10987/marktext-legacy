import { local } from '../../events'
import { Menu } from 'electron'
import { isOsx } from '../../config'

export const minimizeWindow = (win: Electron.BrowserWindow | undefined) => {
  if (win && !win.isDestroyed()) {
    if (isOsx) {
      Menu.sendActionToFirstResponder('performMiniaturize:')
    } else {
      win.minimize()
    }
  }
}

export const toggleAlwaysOnTop = (win: Electron.BrowserWindow | undefined) => {
  if (win && !win.isDestroyed()) {
    local.emit('window-toggle-always-on-top', win)
  }
}

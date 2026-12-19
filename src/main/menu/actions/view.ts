import { getMenuItemById } from '../../menu'

const typewriterModeMenuItemId = 'typewriterModeMenuItem'
const focusModeMenuItemId = 'focusModeMenuItem'

export const showCommandPalette = (win: Electron.BrowserWindow | undefined) => {
  win?.webContents.send('mt::show-command-palette')
}

export const typeMode = (win: Electron.BrowserWindow | undefined, type: string, item: Electron.MenuItem) => {
  if (!win) {
    return
  }
  const { checked } = item
  win.webContents.send('mt::editor-change-view', { type, checked })

  if (type === 'sourceCode') {
    const typewriterModeMenuItem = getMenuItemById(typewriterModeMenuItemId)
    const focusModeMenuItem = getMenuItemById(focusModeMenuItemId)
    if (typewriterModeMenuItem) typewriterModeMenuItem.enabled = !checked
    if (focusModeMenuItem) focusModeMenuItem.enabled = !checked
  }
}

export const layout = (item: Electron.MenuItem | null, win: Electron.BrowserWindow | undefined, type: string, value?: string) => {
  if (win && win.webContents) {
    win.webContents.send('mt::set-view-layout', { [type]: value || item?.checked })
  }
}

export const showTabBar = (win: Electron.BrowserWindow | undefined) => {
  const tabBarMenuItem = getMenuItemById('tabBarMenuItem')
  if (tabBarMenuItem && !tabBarMenuItem.checked && tabBarMenuItem.click) {
    tabBarMenuItem.click(tabBarMenuItem, win)
  }
}

// --- IPC events -------------------------------------------------------------

// NOTE: Don't use static `getMenuItemById` here, instead request the menu by
//       window id from `AppMenu` manager.

/**
 *
 * @param {*} applicationMenu The application menu instance.
 * @param {*} changes Array of changed view settings (e.g. [ {showSideBar: true} ]).
 */
export const viewLayoutChanged = (applicationMenu: Electron.Menu, changes: Record<string, boolean>) => {
  const changeMenuByName = (id: string, value: boolean) => {
    const menuItem = applicationMenu.getMenuItemById(id)
    if (menuItem) menuItem.checked = value
  }

  for (const key in changes) {
    const value = changes[key]
    switch (key) {
      case 'showSideBar':
        changeMenuByName('sideBarMenuItem', value)
        break
      case 'showTabBar':
        changeMenuByName('tabBarMenuItem', value)
        break
      case 'sourceCode':
        changeMenuByName('sourceCodeModeMenuItem', value)
        break
      case 'typewriter':
        changeMenuByName(typewriterModeMenuItemId, value)
        break
      case 'focus':
        changeMenuByName(focusModeMenuItemId, value)
        break
    }
  }
}

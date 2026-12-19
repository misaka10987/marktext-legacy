import { ipcMain, type BrowserWindow } from 'electron'
import type { EventEmitter } from 'node:events'
import type { Preferences, UserData } from 'common/ipc'

// Main-process emitters pass the payload directly, without an IpcMainEvent.
interface LocalEvents {
  'set-user-preference': [Partial<Preferences>]
  'broadcast-preferences-changed': [Partial<Preferences>]
  'broadcast-user-data-changed': [Partial<UserData>]
  'set-image-folder-path': [string]
  'menu-add-recently-used': [string]
  'menu-clear-recently-used': []
  'screen-capture': [BrowserWindow]
  'app-create-editor-window': []
  'app-create-settings-window': []
  'app-open-file-by-id': [number, string]
  'app-open-files-by-id': [number, string[]]
  'app-open-markdown-by-id': [number, string]
  'app-open-directory-by-id': [number, string, boolean?]
  'watcher-unwatch-all-by-id': [number]
  'watcher-watch-file': [BrowserWindow, string]
  'watcher-watch-directory': [BrowserWindow, string]
  'watcher-unwatch-file': [BrowserWindow, string]
  'watcher-unwatch-directory': [BrowserWindow, string]
  'window-add-file-path': [number, string]
  'window-change-file-path': [number, string, string]
  'window-file-saved': [number, string]
  'window-close-by-id': [number]
  'window-reload-by-id': [number]
  'window-toggle-always-on-top': [BrowserWindow]
}

const emitter: EventEmitter = ipcMain
export const local = {
  on<K extends keyof LocalEvents> (channel: K, listener: (...args: LocalEvents[K]) => void) {
    emitter.on(channel, listener)
  },
  emit<K extends keyof LocalEvents> (channel: K, ...args: LocalEvents[K]) {
    return emitter.emit(channel, ...args)
  }
}

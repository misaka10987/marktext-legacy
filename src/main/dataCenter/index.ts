import { local } from '../events'
import type AppPaths from '../app/paths'
import type { UserData } from 'common/ipc'
import { notify } from '../ipc'
import fs from 'fs'
import path from 'path'
import EventEmitter from 'events'
import { BrowserWindow, ipcMain, dialog } from 'electron'
import keytar from 'keytar'
import schema from './schema.json'
import Store from 'electron-store'
import log from 'electron-log'
import { ensureDirSync } from 'common/filesystem'
import { IMAGE_EXTENSIONS } from 'common/filesystem/paths'

const DATA_CENTER_NAME = 'dataCenter'

type StoredData = Omit<UserData, 'githubToken'>
type ImageKey = 'webImages' | 'cloudImages'

class DataCenter extends EventEmitter {
  readonly dataCenterPath: string
  readonly userDataPath: string
  readonly serviceName: string
  readonly encryptKeys: string[]
  readonly hasDataCenterFile: boolean
  readonly store: Store<StoredData>

  constructor (paths: AppPaths) {
    super()

    const { dataCenterPath, userDataPath } = paths
    this.dataCenterPath = dataCenterPath
    this.userDataPath = userDataPath
    this.serviceName = 'marktext'
    this.encryptKeys = ['githubToken']
    this.hasDataCenterFile = fs.existsSync(path.join(this.dataCenterPath, `./${DATA_CENTER_NAME}.json`))
    this.store = new Store<StoredData>({
      schema,
      name: DATA_CENTER_NAME
    })

    this.init()
  }

  init () {
    const defaultData: StoredData = {
      imageFolderPath: path.join(this.userDataPath, 'images'),
      screenshotFolderPath: path.join(this.userDataPath, 'screenshot'),
      webImages: [],
      cloudImages: [],
      currentUploader: 'none',
      imageBed: {
        github: {
          owner: '',
          repo: '',
          branch: ''
        }
      }
    }

    if (!this.hasDataCenterFile) {
      this.store.set(defaultData)
      ensureDirSync(this.store.get('screenshotFolderPath'))
    } else {
      const existing = this.store.store
      if (Object.keys(defaultData).some(key => !Object.hasOwn(existing, key))) {
        this.store.set({ ...defaultData, ...existing })
        if (!existing.screenshotFolderPath) ensureDirSync(defaultData.screenshotFolderPath)
      }
    }
    this._listenForIpcMain()
  }

  async getAll () {
    const { serviceName, encryptKeys } = this
    const data = this.store.store
    try {
      const encryptData = await Promise.all(encryptKeys.map(key => {
        return keytar.getPassword(serviceName, key)
      }))
      const encryptObj = Object.fromEntries(encryptKeys.map((key, i) => [key, encryptData[i]]))

      return Object.assign(data, encryptObj)
    } catch (err) {
      log.error('Failed to decrypt secure keys:', err)
      return data
    }
  }

  addImage (key: ImageKey, url: string) {
    const items = this.store.get(key)
    let item = items.find(item => item.url === url)
    if (item) {
      item.timeStamp = Date.now()
    } else {
      item = {
        url,
        timeStamp: Date.now()
      }
      items.push(item)
    }

    ipcMain.emit('broadcast-web-image-added', { type: key, item })
    return this.store.set(key, items)
  }

  removeImage (type: ImageKey, url: string) {
    const items = this.store.get(type)
    const index = items.findIndex(entry => entry.url === url)
    const item = items[index]
    if (index === -1) return
    items.splice(index, 1)
    ipcMain.emit('broadcast-web-image-removed', { type, item })
    return this.store.set(type, items)
  }

  /**
   *
   * @param {string} key
   * return a promise
   */
  getItem<K extends keyof StoredData>(key: K): Promise<StoredData[K]>
  getItem(key: 'githubToken'): Promise<string | null>
  getItem (key: keyof UserData) {
    const { serviceName } = this
    if (key === 'githubToken') {
      return keytar.getPassword(serviceName, key)
    } else {
      const value = this.store.get(key)
      return Promise.resolve(value)
    }
  }

  async setItem (key: keyof UserData, value: UserData[keyof UserData]) {
    const { serviceName } = this
    if (key === 'screenshotFolderPath' && typeof value === 'string') {
      ensureDirSync(value)
    }
    local.emit('broadcast-user-data-changed', { [key]: value })
    if (key === 'githubToken') {
      if (typeof value !== 'string') return
      try {
        return await keytar.setPassword(serviceName, key, value)
      } catch (err) {
        log.error('Keytar error:', err)
      }
    } else {
      if (value !== null) return this.store.set(key, value)
    }
  }

  /**
   * Change multiple setting entries.
   *
   * @param {Object.<string, *>} settings A settings object or subset object with key/value entries.
   */
  setItems (settings: Partial<UserData>) {
    if (!settings) {
      log.error('Cannot change settings without entires: object is undefined or null.')
      return
    }

    for (const key of Object.keys(settings) as (keyof UserData)[]) {
      const value = settings[key]
      if (value !== undefined) this.setItem(key, value).catch(log.error)
    }
  }

  _listenForIpcMain () {
    // local main events
    local.on('set-image-folder-path', newPath => {
      this.setItem('imageFolderPath', newPath)
    })

    // events from renderer process
    ipcMain.on('mt::ask-for-user-data', async e => {
      const win = BrowserWindow.fromWebContents(e.sender)
      const userData = await this.getAll()
      if (win && !win.isDestroyed()) notify(win.webContents, 'mt::user-preference', userData)
    })

    ipcMain.on('mt::ask-for-modify-image-folder-path', async (e, imagePath) => {
      if (!imagePath) {
        const win = BrowserWindow.fromWebContents(e.sender)
        if (!win) return
        const { filePaths } = await dialog.showOpenDialog(win, {
          properties: ['openDirectory', 'createDirectory']
        })
        if (filePaths && filePaths[0]) {
          imagePath = filePaths[0]
        }
      }
      if (imagePath) {
        this.setItem('imageFolderPath', imagePath)
      }
    })

    ipcMain.on('mt::set-user-data', (e, userData) => {
      this.setItems(userData)
    })

    // TODO: Replace sync. call.
    ipcMain.on('mt::ask-for-image-path', async e => {
      const win = BrowserWindow.fromWebContents(e.sender)
      if (!win) {
        e.returnValue = ''
        return
      }
      const { filePaths } = await dialog.showOpenDialog(win, {
        properties: ['openFile'],
        filters: [{
          name: 'Images',
          extensions: [...IMAGE_EXTENSIONS]
        }]
      })

      if (filePaths && filePaths[0]) {
        e.returnValue = filePaths[0]
      } else {
        e.returnValue = ''
      }
    })
  }
}

export default DataCenter

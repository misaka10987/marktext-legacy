import { ipcMain, type IpcMainEvent, type WebContents } from 'electron'
import Ajv from 'ajv'
import { isValidElectronAccelerator } from '@hfelix/electron-localshortcut'
import type { KeyboardInfo, Keybindings, MainEvents, OpenOptions, Preferences, RendererEvents, Requests, SaveDocument } from 'common/ipc'
import schema from './preferences/schema.json'

type Handler<K extends keyof Requests> = (...args: Parameters<Requests[K]>) =>
  ReturnType<Requests[K]> | Promise<ReturnType<Requests[K]>>

function handle<K extends keyof Requests> (channel: K, count: Parameters<Requests[K]>['length'], handler: Handler<K>) {
  ipcMain.handle(channel, (_event, ...args: Parameters<Requests[K]>) => {
    if (args.length !== count) throw new TypeError('Invalid IPC argument count')
    return handler(...args)
  })
}

export function notify<K extends keyof RendererEvents> (target: WebContents, channel: K, ...args: RendererEvents[K]) {
  target.send(channel, ...args)
}

interface ShortcutStore {
  keys: Keybindings
  getDefaultKeybindings(): Keybindings
  getUserKeybindings(): Keybindings
  setUserKeybindings(bindings: Keybindings): Promise<boolean>
  openConfigInFileManager(): void
}

function validBindings (value: unknown, defaults: Keybindings): value is Keybindings {
  if (!(value instanceof Map)) return false
  for (const [id, accelerator] of value) {
    if (!defaults.has(id) || typeof accelerator !== 'string' ||
      (accelerator !== '' && !isValidElectronAccelerator(accelerator))) return false
  }
  return true
}

export function registerKeybindings (store: ShortcutStore) {
  handle('mt::keybinding-get-pref-keybindings', 0, () => ({
    defaultKeybindings: store.getDefaultKeybindings(),
    userKeybindings: store.getUserKeybindings()
  }))
  handle('mt::keybinding-save-user-keybindings', 1, bindings => {
    if (!validBindings(bindings, store.getDefaultKeybindings())) return false
    return store.setUserKeybindings(bindings)
  })
  on('mt::request-keybindings', event => {
    notify(event.sender, 'mt::keybindings-response', Object.fromEntries(store.keys))
  })
  on('mt::open-keybindings-config', () => store.openConfigInFileManager())
}

export function registerKeyboard (getInfo: () => KeyboardInfo, dump: () => void) {
  handle('mt::keybinding-get-keyboard-info', 0, () => getInfo())
  on('mt::keybinding-debug-dump-keyboard-info', dump)
}

const validPreferences = new Ajv().compile<Partial<Preferences>>({
  type: 'object', properties: schema, additionalProperties: false
})

function isRecord (value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
}

function validIndex (value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function validPosition (value: unknown) {
  return isRecord(value) && validIndex(value.line) && validIndex(value.ch)
}

function validOptions (value: unknown): value is OpenOptions {
  if (!isRecord(value) || Object.keys(value).some(key => key !== 'cursor')) return false
  const { cursor } = value
  return cursor === undefined || (isRecord(cursor) && typeof cursor.isCollapsed === 'boolean' &&
    validPosition(cursor.anchor) && validPosition(cursor.focus))
}

const validPath = (value: unknown) => typeof value === 'string' && value.length > 0 && !value.includes('\0')
function validDocument (value: unknown): value is SaveDocument {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.markdown !== 'string') return false
  const { pathname, filename, defaultPath, options } = value
  if (pathname != null && pathname !== '' && !validPath(pathname)) return false
  if (filename !== undefined && typeof filename !== 'string') return false
  if (defaultPath != null && typeof defaultPath !== 'string') return false
  if (!isRecord(options) || !isRecord(options.encoding)) return false
  const { encoding, isBom } = options.encoding
  return typeof encoding === 'string' && (isBom === undefined || typeof isBom === 'boolean') &&
    (options.lineEnding === 'lf' || options.lineEnding === 'crlf') &&
    typeof options.adjustLineEndingOnSave === 'boolean' &&
    (options.trimTrailingNewline === undefined || Number.isInteger(options.trimTrailingNewline))
}

const singleDocument = (args: unknown[]) => args.length === 1 && validDocument(args[0])
const documents = (args: unknown[]) => args.length === 1 && Array.isArray(args[0]) && args[0].every(validDocument)
const fileTarget = (args: unknown[]) => args.length === 1 && isRecord(args[0]) &&
  typeof args[0].id === 'string' && validPath(args[0].pathname)

const noArgs = (args: unknown[]) => args.length === 0
const validators: { [K in keyof MainEvents]: (args: unknown[]) => boolean } = {
  'mt::response-file-save': singleDocument,
  'mt::response-file-save-as': singleDocument,
  'mt::save-tabs': documents,
  'mt::save-and-close-tabs': documents,
  'mt::close-window-confirm': documents,
  'mt::response-file-move-to': fileTarget,
  'mt::rename': args => fileTarget(args) && isRecord(args[0]) && validPath(args[0].newPathname),
  'mt::request-keybindings': noArgs,
  'mt::open-keybindings-config': noArgs,
  'mt::keybinding-debug-dump-keyboard-info': noArgs,
  'mt::ask-for-user-preference': noArgs,
  'mt::cmd-toggle-autosave': noArgs,
  'mt::set-user-preference': args => args.length === 1 && isRecord(args[0]) && validPreferences(args[0]),
  'mt::open-file': args => args.length === 2 && validPath(args[0]) && validOptions(args[1]),
  'mt::open-file-by-window-id': args => args.length === 2 && validIndex(args[0]) && validPath(args[1])
}

function validEvent<K extends keyof MainEvents> (channel: K, args: unknown[]): args is MainEvents[K] {
  return validators[channel](args)
}

export function on<K extends keyof MainEvents> (channel: K, listener: (event: IpcMainEvent, ...args: MainEvents[K]) => void) {
  ipcMain.on(channel, (event, ...args: unknown[]) => {
    if (validEvent(channel, args)) listener(event, ...args)
  })
}

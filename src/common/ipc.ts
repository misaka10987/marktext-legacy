import type { MarkdownOptions } from './markdown'
import type { IKeyboardLayoutInfo, IKeyboardMapping } from 'native-keymap'
import type defaults from '../../static/preference.json'

export type Keybindings = Map<string, string>
export interface KeyboardInfo {
  layout: IKeyboardLayoutInfo
  keymap: IKeyboardMapping
}

// invoke rejects on handler errors. A failed write or invalid map resolves to false.
export interface Requests {
  'mt::keybinding-get-keyboard-info': () => KeyboardInfo
  'mt::keybinding-get-pref-keybindings': () => {
    defaultKeybindings: Keybindings
    userKeybindings: Keybindings
  }
  'mt::keybinding-save-user-keybindings': (bindings: Keybindings) => boolean
}

export type Preferences = Omit<typeof defaults, 'searchExclusions'> & { searchExclusions: string[] }
interface Position {
  line: number
  ch: number
}
export interface OpenOptions {
  cursor?: { isCollapsed: boolean, anchor: Position, focus: Position }
}

export interface SaveDocument {
  id: string
  filename?: string
  pathname?: string | null
  defaultPath?: string | null
  markdown: string
  options: MarkdownOptions
}

// send/on events have no acknowledgement. Malformed renderer messages are ignored.
export interface MainEvents {
  'mt::response-file-save': [SaveDocument]
  'mt::response-file-save-as': [SaveDocument]
  'mt::save-tabs': [SaveDocument[]]
  'mt::save-and-close-tabs': [SaveDocument[]]
  'mt::close-window-confirm': [SaveDocument[]]
  'mt::response-file-move-to': [{ id: string, pathname: string }]
  'mt::rename': [{ id: string, pathname: string, newPathname: string }]
  'mt::request-keybindings': []
  'mt::open-keybindings-config': []
  'mt::keybinding-debug-dump-keyboard-info': []
  'mt::ask-for-user-preference': []
  'mt::set-user-preference': [settings: Partial<Preferences>]
  'mt::cmd-toggle-autosave': []
  'mt::open-file': [path: string, options: OpenOptions]
  'mt::open-file-by-window-id': [windowId: number, path: string]
}

// The data center also broadcasts updates on the preference channel.
export interface ImageHistoryEntry {
  url: string
  timeStamp: number
}

export type UserData = {
  imageFolderPath: string
  screenshotFolderPath: string
  webImages: ImageHistoryEntry[]
  cloudImages: ImageHistoryEntry[]
  currentUploader: string
  imageBed: Record<string, unknown>
  githubToken: string | null
}

export interface RendererEvents {
  'mt::keybindings-response': [bindings: Record<string, string>]
  'mt::user-preference': [update: Partial<Preferences & UserData>]
}

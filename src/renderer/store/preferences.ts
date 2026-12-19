import type { ActionContext } from 'vuex'
import { listen, send } from '@/ipc'
import { ipcRenderer } from 'electron'
import bus from '../bus'

import type { Preferences, UserData } from 'common/ipc'

type Mode = 'focus' | 'typewriter' | 'sourceCode'
type Setting<T> = { [K in keyof T]: { type: K, value: T[K] } }[keyof T]

// user preference
const state = {
  autoSave: false,
  autoSaveDelay: 5000,
  titleBarStyle: 'custom',
  openFilesInNewWindow: false,
  openFolderInNewWindow: false,
  zoom: 1.0,
  hideScrollbar: false,
  wordWrapInToc: false,
  fileSortBy: 'created',
  startUpAction: 'lastState',
  defaultDirectoryToOpen: '',
  language: 'en',

  editorFontFamily: 'Open Sans',
  fontSize: 16,
  lineHeight: 1.6,
  codeFontSize: 14,
  codeFontFamily: 'DejaVu Sans Mono',
  codeBlockLineNumbers: true,
  trimUnnecessaryCodeBlockEmptyLines: true,
  editorLineWidth: '',

  autoPairBracket: true,
  autoPairMarkdownSyntax: true,
  autoPairQuote: true,
  endOfLine: 'default',
  defaultEncoding: 'utf8',
  autoGuessEncoding: true,
  trimTrailingNewline: 2,
  textDirection: 'ltr',
  hideQuickInsertHint: false,
  imageInsertAction: 'folder',
  imagePreferRelativeDirectory: false,
  imageRelativeDirectoryName: 'assets',
  hideLinkPopup: false,
  autoCheck: false,

  preferLooseListItem: true,
  bulletListMarker: '-',
  orderListDelimiter: '.',
  preferHeadingStyle: 'atx',
  tabSize: 4,
  listIndentation: 1,
  frontmatterType: '-',
  superSubScript: false,
  footnote: false,
  isHtmlEnabled: true,
  isGitlabCompatibilityEnabled: false,
  sequenceTheme: 'hand',

  theme: 'light',
  autoSwitchTheme: 2,

  spellcheckerEnabled: false,
  spellcheckerIsHunspell: false, // macOS/Windows 10 only
  spellcheckerNoUnderline: false,
  spellcheckerAutoDetectLanguage: false,
  spellcheckerLanguage: 'en-US',

  // Default values that are overwritten with the entries below.
  sideBarVisibility: false,
  tabBarVisibility: false,
  sourceCodeModeEnabled: false,

  searchExclusions: [] as string[],
  searchMaxFileSize: '',
  searchIncludeHidden: false,
  searchNoIgnore: false,
  searchFollowSymlinks: true,

  watcherUsePolling: false,

  // --------------------------------------------------------------------------

  // Edit modes of the current window (not part of persistent settings)
  typewriter: false, // typewriter mode
  focus: false, // focus mode
  sourceCode: false, // source code mode

  // user configration
  imageFolderPath: '',
  webImages: [] as UserData['webImages'],
  cloudImages: [] as UserData['cloudImages'],
  currentUploader: 'none',
  githubToken: '' as string | null,
  imageBed: {
    github: {
      owner: '',
      repo: '',
      branch: ''
    }
  },
  cliScript: ''
}

type State = typeof state
const getters = {}

const mutations = {
  SET_USER_PREFERENCE (state: State, preference: Partial<Preferences & UserData>) {
    Object.entries(preference).forEach(([key, value]) => {
      if (value !== undefined && Object.hasOwn(state, key)) {
        Object.assign(state, { [key]: value })
      }
    })
  },
  SET_MODE (state: State, { type, checked }: { type: Mode, checked: boolean }) {
    state[type] = checked
  },
  TOGGLE_VIEW_MODE (state: State, entryName: Mode) {
    state[entryName] = !state[entryName]
  }
}

const actions = {
  ASK_FOR_USER_PREFERENCE ({ commit, state, rootState }: ActionContext<State, unknown>) {
    send('mt::ask-for-user-preference')
    ipcRenderer.send('mt::ask-for-user-data')

    listen('mt::user-preference', preferences => {
      commit('SET_USER_PREFERENCE', preferences)
    })
  },

  SET_SINGLE_PREFERENCE ({ commit }: ActionContext<State, unknown>, { type, value }: Setting<Preferences>) {
    // save to electron-store
    send('mt::set-user-preference', { [type]: value })
  },

  SET_USER_DATA ({ commit }: ActionContext<State, unknown>, { type, value }: Setting<UserData & { cliScript: string }>) {
    ipcRenderer.send('mt::set-user-data', { [type]: value })
  },

  SET_IMAGE_FOLDER_PATH ({ commit }: ActionContext<State, unknown>, value?: string) {
    ipcRenderer.send('mt::ask-for-modify-image-folder-path', value)
  },

  SELECT_DEFAULT_DIRECTORY_TO_OPEN ({ commit }: ActionContext<State, unknown>) {
    ipcRenderer.send('mt::select-default-directory-to-open')
  },

  // Toggle a view option and notify main process to toggle menu item.
  LISTEN_TOGGLE_VIEW ({ commit, state }: ActionContext<State, unknown>) {
    bus.$on('view:toggle-view-entry', (entryName: Mode) => {
      commit('TOGGLE_VIEW_MODE', entryName)
      const item = { [entryName]: state[entryName] }
      const { windowId } = global.marktext.env
      ipcRenderer.send('mt::view-layout-changed', windowId, item)
    })
  }
}

const preferences = { state, getters, mutations, actions }

export default preferences

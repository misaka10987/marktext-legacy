import Vue from 'vue'
import Vuex, { type ActionContext } from 'vuex'
import { ipcRenderer } from 'electron'

import listenForMain from './listenForMain'
import project from './project'
import editor from './editor'
import layout from './layout'
import preferences from './preferences'
import autoUpdates from './autoUpdates'
import notification from './notification'
import tweet from './tweet'
import commandCenter from './commandCenter'

Vue.use(Vuex)

// global states
const state = {
  platform: process.platform, // platform of system `darwin` | `win32` | `linux`
  appVersion: process.versions.MARKTEXT_VERSION_STRING, // MarkText version string
  windowActive: true, // whether current window is active or focused
  init: false // whether MarkText is initialized
}

type State = typeof state
export type RootState = State & {
  editor: typeof editor.state
  layout: typeof layout.state
  preferences: typeof preferences.state
  project: typeof project.state
  commandCenter: typeof commandCenter.state
}

const getters = {}

const mutations = {
  SET_WIN_STATUS (state: State, status: boolean) {
    state.windowActive = status
  },
  SET_INITIALIZED (state: State) {
    state.init = true
  }
}

const actions = {
  LINTEN_WIN_STATUS ({ commit }: ActionContext<State, RootState>) {
    ipcRenderer.on('mt::window-active-status', (e, { status }: { status: boolean }) => {
      commit('SET_WIN_STATUS', status)
    })
  },

  SEND_INITIALIZED ({ commit }: ActionContext<State, RootState>) {
    commit('SET_INITIALIZED')
  }
}

const store = new Vuex.Store<RootState>({
  // Vuex installs module state during construction.
  state: state as RootState,
  getters,
  mutations,
  actions,
  modules: {
    // have no states
    listenForMain,
    autoUpdates,
    notification,
    tweet,
    // have states
    project,
    preferences,
    editor,
    layout,
    commandCenter
  }
})

export default store

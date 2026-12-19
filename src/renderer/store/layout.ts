import type { ActionContext } from 'vuex'
import { ipcRenderer } from 'electron'
import bus from '../bus'

type Entry = 'showSideBar' | 'showTabBar'
const width = localStorage.getItem('side-bar-width')
const sideBarWidth = typeof Number(width) === 'number' ? Math.max(Number(width), 220) : 280

// messages from main process, and do not change the state
const state = {
  rightColumn: 'files',
  showSideBar: false,
  showTabBar: false,
  sideBarWidth
}

type State = typeof state
const getters = {}

const mutations = {
  SET_LAYOUT (state: State, layout: Partial<State>) {
    if (layout.showSideBar !== undefined) {
      const { windowId } = global.marktext.env
      ipcRenderer.send('mt::update-sidebar-menu', windowId, !!layout.showSideBar)
    }
    Object.assign(state, layout)
  },
  TOGGLE_LAYOUT_ENTRY (state: State, entryName: Entry) {
    state[entryName] = !state[entryName]
  },
  SET_SIDE_BAR_WIDTH (state: State, width: number) {
    // TODO: Add side bar to session (GH#732).
    localStorage.setItem('side-bar-width', String(Math.max(Number(width), 220)))
    state.sideBarWidth = width
  }
}

const actions = {
  LISTEN_FOR_LAYOUT ({ state, commit }: ActionContext<State, unknown>) {
    ipcRenderer.on('mt::set-view-layout', (e, layout) => {
      if (layout.rightColumn) {
        commit('SET_LAYOUT', {
          ...layout,
          rightColumn: layout.rightColumn === state.rightColumn ? '' : layout.rightColumn,
          showSideBar: true
        })
      } else {
        commit('SET_LAYOUT', layout)
      }
    })

    bus.$on('view:toggle-view-layout-entry', (entryName: Entry) => {
      commit('TOGGLE_LAYOUT_ENTRY', entryName)
      const item = { [entryName]: state[entryName] }
      const { windowId } = global.marktext.env
      ipcRenderer.send('mt::view-layout-changed', windowId, item)
    })
  },
  LISTEN_FOR_REQUEST_LAYOUT ({ dispatch }: ActionContext<State, unknown>) {
    ipcRenderer.on('mt::request-for-view-layout', () => {
      dispatch('SET_LAYOUT_MENU_ITEM')
    })
  },
  SET_LAYOUT_MENU_ITEM ({ state }: ActionContext<State, unknown>) {
    const { windowId } = global.marktext.env
    const { showTabBar, showSideBar } = state
    ipcRenderer.send('mt::view-layout-changed', windowId, { showTabBar, showSideBar })
  },
  CHANGE_SIDE_BAR_WIDTH ({ commit }: ActionContext<State, unknown>, width: number) {
    commit('SET_SIDE_BAR_WIDTH', width)
  }
}

export default { state, getters, mutations, actions }

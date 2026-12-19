import type { ActionContext } from 'vuex'
import { ipcRenderer } from 'electron'
import notice from '../services/notification'

const state = {}

type State = typeof state
const getters = {}

const mutations = {}

// mt::UPDATE_DOWNLOADED
const actions = {
  LISTEN_FOR_UPDATE ({ commit }: ActionContext<State, unknown>) {
    ipcRenderer.on('mt::UPDATE_ERROR', (e, message: string) => {
      notice.notify({
        title: 'Update',
        type: 'error',
        time: 10000,
        message
      })
    })
    ipcRenderer.on('mt::UPDATE_NOT_AVAILABLE', (e, message: string) => {
      notice.notify({
        title: 'Update not Available',
        type: 'primary',
        message
      })
    })
    ipcRenderer.on('mt::UPDATE_DOWNLOADED', (e, message: string) => {
      notice.notify({
        title: 'Update Downloaded',
        type: 'info',
        message
      })
    })
    ipcRenderer.on('mt::UPDATE_AVAILABLE', (e, message: string) => {
      notice.notify({
        title: 'Update Available',
        type: 'primary',
        message,
        showConfirm: true
      })
        .then(() => {
          const needUpdate = true
          ipcRenderer.send('mt::NEED_UPDATE', { needUpdate })
        })
        .catch(() => {
          const needUpdate = false
          ipcRenderer.send('mt::NEED_UPDATE', { needUpdate })
        })
    })
  }
}

export default { state, getters, mutations, actions }

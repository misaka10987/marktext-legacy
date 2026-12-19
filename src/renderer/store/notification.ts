import type { ActionContext } from 'vuex'
import { ipcRenderer, shell } from 'electron'
import notice, { type NoticeOptions } from '../services/notification'

const state = {}

type State = typeof state
const getters = {}

const mutations = {}

const actions = {
  LISTEN_FOR_NOTIFICATION ({ commit }: ActionContext<State, unknown>) {
    const DEFAULT_OPTS: NoticeOptions = {
      title: 'Infomation',
      type: 'primary',
      time: 10000,
      message: 'You should never see this message'
    }

    ipcRenderer.on('mt::show-notification', (e, opts: NoticeOptions) => {
      const options = Object.assign({}, DEFAULT_OPTS, opts)

      notice.notify(options)
    })

    ipcRenderer.on('mt::pandoc-not-exists', async (e, opts: NoticeOptions) => {
      const options = Object.assign({}, DEFAULT_OPTS, opts)
      options.showConfirm = true
      await notice.notify(options)
      shell.openExternal('http://pandoc.org')
    })
  }
}

export default { state, getters, mutations, actions }

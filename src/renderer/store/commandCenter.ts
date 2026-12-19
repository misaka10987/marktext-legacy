import type { ActionContext } from 'vuex'
import { listen } from '@/ipc'
import { ipcRenderer } from 'electron'
import log from 'electron-log/node'
import bus from '../bus'
import staticCommands, { RootCommand } from '../commands'

export interface Command {
  id: string
  description: string
  shortcut?: string[]
  title?: string
  value?: unknown
  execute?: () => void
  run?: () => Promise<void>
  unload?: () => void
  subcommands?: Command[]
  subcommandSelectedIndex?: number
  placeholder?: string
  search?: (query: string) => Promise<Command[]>
  executeSubcommand?: (id: string, value: unknown) => void
}

const state: { rootCommand: Command & { subcommands: Command[] } } = {
  rootCommand: new RootCommand(staticCommands)
}

type State = typeof state
const getters = {}

const mutations = {
  REGISTER_COMMAND (state: State, command: Command) {
    state.rootCommand.subcommands.push(command)
  },
  SORT_COMMANDS (state: State) {
    state.rootCommand.subcommands.sort((a, b) => a.description.localeCompare(b.description))
  }
}

const actions = {
  LISTEN_COMMAND_CENTER_BUS ({ commit, state }: ActionContext<State, unknown>) {
    // Init stuff
    bus.$on('cmd::sort-commands', () => {
      commit('SORT_COMMANDS')
    })
    listen('mt::keybindings-response', keybindingMap => {
      const { subcommands } = state.rootCommand
      for (const entry of subcommands) {
        const value = keybindingMap[entry.id]
        if (value) {
          entry.shortcut = normalizeAccelerator(value)
        }
      }
    })

    // Register commands that are created at runtime.
    bus.$on('cmd::register-command', (command: Command) => {
      commit('REGISTER_COMMAND', command)
    })

    // Allow other compontents to execute commands with predefined values.
    bus.$on('cmd::execute', (commandId: string) => {
      executeCommand(state, commandId)
    })
    ipcRenderer.on('mt::execute-command-by-id', (e, commandId: string) => {
      executeCommand(state, commandId)
    })
  }
}

const executeCommand = (state: State, commandId: string) => {
  const { subcommands } = state.rootCommand
  const command = subcommands.find(c => c.id === commandId)
  if (!command) {
    const errorMsg = `Cannot execute command "${commandId}" because it's missing.`
    log.error(errorMsg)
    throw new Error(errorMsg)
  }
  command.execute?.()
}

const normalizeAccelerator = (acc: string) => {
  try {
    return acc
      .replace(/cmdorctrl|cmd/i, 'Cmd')
      .replace(/ctrl/i, 'Ctrl')
      .split('+')
  } catch (_) {
    return [acc]
  }
}

export default { state, getters, mutations, actions }

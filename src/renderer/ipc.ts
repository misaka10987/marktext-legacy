import { ipcRenderer } from 'electron'
import type { MainEvents, RendererEvents, Requests } from 'common/ipc'

export function invoke<K extends keyof Requests> (channel: K, ...args: Parameters<Requests[K]>): Promise<ReturnType<Requests[K]>> {
  return ipcRenderer.invoke(channel, ...args)
}

export function send<K extends keyof MainEvents> (channel: K, ...args: MainEvents[K]) {
  ipcRenderer.send(channel, ...args)
}

export function listen<K extends keyof RendererEvents> (channel: K, listener: (...args: RendererEvents[K]) => void) {
  ipcRenderer.on(channel, (_event, ...args: RendererEvents[K]) => listener(...args))
}

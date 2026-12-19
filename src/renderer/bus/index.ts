import Vue from 'vue'
import type { Command } from '../store/commandCenter'
import type { DocumentState } from '../store/help'

type LoadedFile = Pick<DocumentState, 'id' | 'markdown' | 'cursor'>

interface Events {
  'file-loaded': [Omit<LoadedFile, 'cursor'> & Partial<Pick<LoadedFile, 'cursor'>>]
  'file-changed': [LoadedFile & { renderCursor: boolean, history: DocumentState['history'] }]
  'view:toggle-view-entry': ['focus' | 'typewriter' | 'sourceCode']
  'view:toggle-view-layout-entry': ['showSideBar' | 'showTabBar']
  'cmd::register-command': [Command]
  'cmd::sort-commands': []
  'cmd::execute': [string]
  'SIDEBAR::new': ['file' | 'directory']
  'SIDEBAR::copy-cut': ['cut' | 'copy']
  'SIDEBAR::show-in-folder': []
  'SIDEBAR::show-new-input': []
  'SIDEBAR::show-rename-input': []
  'SIDEBAR::paste': []
  'SIDEBAR::rename': []
  'SIDEBAR::remove': []
  'show-command-palette': []
  'invalidate-image-cache': []
  'print-service-clearup': []
  'screenshot-captured': []
  aboutDialog: []
  tweetDialog: []
  rename: []
  showExportDialog: [string]
  paragraph: [string]
  format: [string]
}

interface EventBus {
  $emit<K extends keyof Events>(event: K, ...args: Events[K]): void
  $on<K extends keyof Events>(event: K, handler: (...args: Events[K]) => void): void
  $off<K extends keyof Events>(event: K, handler?: (...args: Events[K]) => void): void
}

const bus: EventBus = new Vue()
export default bus

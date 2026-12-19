import type Vue from 'vue'
import type { DocumentState } from '../store/help'
import type { Folder, TreeItem } from '../store/treeCtrl'
import type { RootState } from '../store'
import { send } from '@/ipc'
import { isSamePathSync } from 'common/filesystem/paths'
import bus from '../bus'

export const tabsMixins = {
  methods: {
    selectFile (this: Vue & { currentFile: RootState['editor']['currentFile'] }, file: DocumentState) {
      if (file.id !== this.currentFile.id) {
        this.$store.dispatch('UPDATE_CURRENT_FILE', file)
      }
    },
    removeFileInTab (this: Vue, file: DocumentState) {
      const { isSaved } = file
      if (isSaved) {
        this.$store.dispatch('FORCE_CLOSE_TAB', file)
      } else {
        this.$store.dispatch('CLOSE_UNSAVED_TAB', file)
      }
    }
  }
}

export const loadingPageMixins = {
  methods: {
    hideLoadingPage () {
      const loadingPage = document.querySelector('#loading-page')
      if (loadingPage) {
        loadingPage.remove()
      }
    }
  }
}

export const fileMixins = {
  methods: {
    handleSearchResultClick (
      this: Vue & RootState['editor'] & { searchResult: { filePath: string } },
      searchMatch: { range: [[number, number], [number, number]] }
    ) {
      const { range } = searchMatch
      const { filePath } = this.searchResult

      const openedTab = this.tabs.find(file => isSamePathSync(file.pathname, filePath))
      const cursor = {
        isCollapsed: range[0][0] !== range[1][0],
        anchor: {
          line: range[0][0],
          ch: range[0][1]
        },
        focus: {
          line: range[1][0],
          ch: range[1][1]
        }
      }

      if (openedTab) {
        openedTab.cursor = cursor
        if (this.currentFile !== openedTab) {
          this.$store.dispatch('UPDATE_CURRENT_FILE', openedTab)
        } else {
          const { id, markdown, cursor, history } = this.currentFile
          bus.$emit('file-changed', { id, markdown, cursor, renderCursor: true, history })
        }
      } else {
        send('mt::open-file', filePath, {
          cursor
        })
      }
    },
    handleFileClick (this: Vue & RootState['editor'] & { file: TreeItem }) {
      const { isMarkdown, pathname } = this.file
      if (!isMarkdown) return
      const openedTab = this.tabs.find(file => isSamePathSync(file.pathname, pathname))
      if (openedTab) {
        if (this.currentFile === openedTab) {
          return
        }
        this.$store.dispatch('UPDATE_CURRENT_FILE', openedTab)
      } else {
        send('mt::open-file', pathname, {})
      }
    }
  }
}

export const createFileOrDirectoryMixins = {
  methods: {
    handleInputFocus (this: Vue & { createName: string, folder?: Folder }) {
      this.$nextTick(() => {
        if (this.$refs.input instanceof HTMLElement) {
          this.$refs.input.focus()
          this.createName = ''
          if (this.folder) {
            this.folder.isCollapsed = false
          }
        }
      })
    },
    handleInputEnter (this: Vue & { createName: string }) {
      const { createName } = this
      this.$store.dispatch('CREATE_FILE_DIRECTORY', createName)
    }
  }
}

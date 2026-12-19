<template>
  <div
    class="source-code"
    ref="sourceCode"
  >
  </div>
</template>

<script lang="ts">
import type { DocumentState } from '@/store/help'
import { defineComponent, type PropType } from 'vue'
import type { Editor, Position } from 'codemirror'
import type { Events, ImageAction } from '@/bus'
import codeMirror, { setMode, setCursorAtLastLine, setTextDirection } from '../../codeMirror'
import { wordCount as getWordCount } from 'muya/lib/utils'
import { mapState } from '@/store/mapState'
import { adjustCursor } from '../../util'
import bus from '../../bus'
import { oneDarkThemes, railscastsThemes } from '@/config'

export default defineComponent({
  props: {
    markdown: String,
    cursor: Object as PropType<DocumentState['cursor']>,
    textDirection: {
      type: String,
      required: true
    }
  },

  computed: {
    ...mapState({
      theme: state => state.preferences.theme,
      sourceCode: state => state.preferences.sourceCode,
      currentTab: state => state.editor.currentFile
    })
  },

  data () {
    return {
      contentState: null,
      editor: null as (Editor & { invalidateImageCache?: () => void }) | null,
      commitTimer: null as ReturnType<typeof setTimeout> | null,
      viewDestroyed: false,
      tabId: null as string | null
    }
  },

  watch: {
    textDirection: function (value, oldValue) {
      const { editor } = this
      if (value !== oldValue && editor) {
        setTextDirection(editor, value)
      }
    }
  },

  created () {
    this.$nextTick(() => {
      // TODO: Should we load markdown from the tab or mapped vue property?
      const { id } = this.currentTab
      const { markdown = '', theme, cursor, textDirection } = this
      const container = this.$refs.sourceCode
      const codeMirrorConfig = {
        value: markdown,
        lineNumbers: true,
        autofocus: true,
        lineWrapping: true,
        styleActiveLine: true,
        direction: textDirection,
        // The amount of updates needed when scrolling. Settings this to >Infinity< or use CSS
        // >height: auto< result in bad performance because the whole document is always rendered.
        // Since we are using >height: auto< setting this to >Infinity< to fix #171. The best
        // solution would be to set a fixed height like in #791 but then the scrollbar is not on
        // the right side. Please also see CodeMirror#1104.
        viewportMargin: Infinity,
        theme: 'default',
        lineNumberFormatter (line: number) {
          if (line % 10 === 0 || line === 1) {
            return line
          } else {
            return ''
          }
        }
      }

      // Set theme
      if (railscastsThemes.includes(theme)) {
        codeMirrorConfig.theme = 'railscasts'
      } else if (oneDarkThemes.includes(theme)) {
        codeMirrorConfig.theme = 'one-dark'
      }

      // Init CodeMirror
      const editor = codeMirror(container, codeMirrorConfig)
      this.editor = editor

      bus.$on('file-loaded', this.handleFileChange)
      bus.$on('invalidate-image-cache', this.handleInvalidateImageCache)
      bus.$on('file-changed', this.handleFileChange)
      bus.$on('selectAll', this.handleSelectAll)
      bus.$on('image-action', this.handleImageAction)

      setMode(editor, 'markdown')
      this.listenChange()

      // NOTE: Cursor may be not null but the inner values are.
      if (cursor && cursor.anchor && cursor.focus) {
        const { anchor, focus } = cursor
        editor.setSelection(anchor, focus, { scroll: true }) // Scroll the focus into view.
      } else {
        setCursorAtLastLine(editor)
      }
      this.tabId = id ?? null
    })
  },
  beforeDestroy () {
    // NOTE: Clear timer and manually commit changes. After mode switching and cleanup may follow
    // further key inputs, so ignore all inputs.
    this.viewDestroyed = true
    if (this.commitTimer) clearTimeout(this.commitTimer)

    bus.$off('file-loaded', this.handleFileChange)
    bus.$off('invalidate-image-cache', this.handleInvalidateImageCache)
    bus.$off('file-changed', this.handleFileChange)
    bus.$off('selectAll', this.handleSelectAll)
    bus.$off('image-action', this.handleImageAction)

    const { editor } = this
    if (!editor || !this.tabId) return
    const { cursor, markdown } = this.getMarkdownAndCursor(editor)
    // Flush the pending edit before Muya schedules its asynchronous change event.
    this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { id: this.tabId, markdown, cursor, wordCount: getWordCount(markdown) })
    bus.$emit('file-changed', { id: this.tabId, markdown, cursor, renderCursor: true })
  },
  methods: {
    handleImageAction ({ id, result, alt }: ImageAction) {
      const { editor } = this
      if (!editor) return
      const value = editor.getValue()
      const focus = editor.getCursor('head')
      const anchor = editor.getCursor('anchor')
      const lines = value.split('\n')
      const index = lines.findIndex(line => line.indexOf(id) > 0)

      if (index > -1) {
        const oldLine = lines[index]
        lines[index] = oldLine.replace(new RegExp(`!\\[${id}\\]\\(.*\\)`), `![${alt}](${result})`)
        const newValue = lines.join('\n')
        editor.setValue(newValue)
        const match = /(!\[.*\]\(.*\))/.exec(oldLine)
        if (!match) {
          // User maybe delete `![]()` structure, and the match is null.
          return
        }
        const range = {
          start: match.index,
          end: match.index + match[1].length
        }
        const delta = alt.length + result.length + 5 - match[1].length

        const adjust = (pointer: Position) => {
          if (!pointer) {
            return
          }
          if (pointer.line !== index) {
            return
          }
          if (pointer.ch <= range.start) {
            // do nothing.
          } else if (pointer.ch > range.start && pointer.ch < range.end) {
            pointer.ch = range.start + alt.length + result.length + 5
          } else {
            pointer.ch += delta
          }
        }

        adjust(focus)
        adjust(anchor)
        if (focus && anchor) {
          editor.setSelection(anchor, focus, { scroll: true })
        } else {
          setCursorAtLastLine(editor)
        }
      }
    },
    listenChange () {
      const { editor } = this
      if (!editor) return
      editor.on('cursorActivity', cm => {
        const { cursor, markdown } = this.getMarkdownAndCursor(cm)
        // Attention: the cursor may be `{focus: null, anchor: null}` when press `backspace`
        const wordCount = getWordCount(markdown)
        if (this.commitTimer) clearTimeout(this.commitTimer)
        this.commitTimer = setTimeout(() => {
          // See "beforeDestroy" note
          if (!this.viewDestroyed) {
            if (this.tabId) {
              this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { id: this.tabId, markdown, wordCount, cursor })
            } else {
              // This may occur during tab switching but should not occur otherwise.
              console.warn('LISTEN_FOR_CONTENT_CHANGE: Cannot commit changes because not tab id was set!')
            }
          }
        }, 1000)
      })
    },
    // Another tab was selected - only listen to get changes but don't set history or other things.
    handleFileChange ({ id, markdown, cursor }: Events['file-loaded'][0]) {
      this.prepareTabSwitch()

      const { editor } = this
      if (!editor) return
      if (typeof markdown === 'string') {
        editor.setValue(markdown)
      }
      // Cursor is null when loading a file or creating a new tab in source code mode.
      if (cursor) {
        const { anchor, focus } = cursor
        editor.setSelection(anchor, focus, { scroll: true }) // Scroll the focus into view.
      } else {
        setCursorAtLastLine(editor)
      }
      this.tabId = id ?? null
    },
    // Get markdown and cursor from CodeMirror.
    getMarkdownAndCursor (cm: Editor) {
      let focus: Position | null = cm.getCursor('head')
      let anchor: Position | null = cm.getCursor('anchor')
      const markdown = cm.getValue()
      const convertToMuyaCursor = (cursor: Position) => {
        const line = cm.getLine(cursor.line)
        const preLine = cm.getLine(cursor.line - 1)
        const nextLine = cm.getLine(cursor.line + 1)
        return adjustCursor(cursor, preLine, line, nextLine)
      }

      anchor = convertToMuyaCursor(anchor) // Selection start as Muya cursor
      focus = convertToMuyaCursor(focus) // Selection end as Muya cursor

      // Normalize cursor that `anchor` is always before `focus` because
      // this is the expected behavior in Muya.
      if (anchor && focus && anchor.line > focus.line) {
        const tmpCursor = focus
        focus = anchor
        anchor = tmpCursor
      }
      return { cursor: focus && anchor ? { focus, anchor, isCollapsed: focus.line === anchor.line && focus.ch === anchor.ch } : null, markdown }
    },
    // Commit changes from old tab. Problem: tab was already switched, so commit changes with old tab id.
    prepareTabSwitch () {
      if (this.commitTimer) clearTimeout(this.commitTimer)
      if (this.tabId && this.editor) {
        const { editor } = this
        const { cursor, markdown } = this.getMarkdownAndCursor(editor)
        this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { id: this.tabId, markdown, cursor })
        this.tabId = null // invalidate tab id
      }
    },

    handleSelectAll () {
      if (!this.sourceCode) {
        return
      }

      const { editor } = this
      if (editor && editor.hasFocus()) {
        editor.execCommand('selectAll')
      } else {
        const activeElement = document.activeElement
        if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
          activeElement.select()
        }
      }
    },

    handleInvalidateImageCache () {
      if (this.editor) {
        this.editor.invalidateImageCache?.()
      }
    }
  }
})
</script>

<style>
  .source-code {
    height: calc(100vh - var(--titleBarHeight));
    box-sizing: border-box;
    overflow: auto;
  }
  .source-code .CodeMirror {
    height: auto;
    margin: 50px auto;
    max-width: var(--editorAreaWidth);
    background: transparent;
  }
  .source-code .CodeMirror-gutters {
    border-right: none;
    background-color: transparent;
  }
  .source-code .CodeMirror-activeline-background,
  .source-code .CodeMirror-activeline-gutter {
    background: var(--floatHoverColor);
  }
</style>

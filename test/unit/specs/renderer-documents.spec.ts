import { describe, expect, it } from 'vitest'
import { createDocumentState, getBlankFileState, getOptionsFromState } from '@/store/help'
import { addFile, unlinkDirectory, type Folder } from '@/store/treeCtrl'
import path from 'node:path'

describe('Renderer document state', () => {
  it('keeps undo history, encoding and notifications local to each tab', () => {
    const first = getBlankFileState([])
    const second = getBlankFileState([first], 'utf8', 'crlf')
    first.history.stack.push({ text: 'change' })
    first.encoding.isBom = true
    expect(second.history.stack).toEqual([])
    expect(second.notifications).not.toBe(first.notifications)
    expect(second.filename).toBe('Untitled-2')
    expect(second.id).not.toBe(first.id)
    expect(second.encoding.isBom).toBe(false)
    expect(second.adjustLineEndingOnSave).toBe(true)
  })

  it('preserves file settings and selection when opening a document', () => {
    const cursor = { isCollapsed: true, anchor: { line: 1, ch: 2 }, focus: { line: 1, ch: 2 } }
    const options = {
      lineEnding: 'crlf' as const,
      adjustLineEndingOnSave: true,
      encoding: { encoding: 'utf8', isBom: true },
      trimTrailingNewline: 2
    }
    const file = createDocumentState({
      ...options, filename: 'a.md', pathname: path.resolve('a.md'), markdown: 'ab\ncd', cursor
    })
    expect(file.cursor).toEqual(cursor)
    expect(getOptionsFromState(file)).toEqual(options)
  })

  it('groups and sorts file watcher events without duplicating entries', () => {
    const root: Folder = {
      pathname: path.resolve('project'), name: 'project', folders: [], files: [],
      isDirectory: true, isFile: false, isMarkdown: false
    }
    const folder = path.join(root.pathname, 'notes')
    for (const name of ['b.md', 'a.md', 'a.md']) {
      addFile(root, {
        name, pathname: path.join(folder, name), isDirectory: false, isFile: true, isMarkdown: true
      })
    }
    expect(root.folders[0].files.map(file => file.name)).toEqual(['a.md', 'b.md'])
    unlinkDirectory(root, { pathname: folder })
    expect(root.folders).toEqual([])
  })
})

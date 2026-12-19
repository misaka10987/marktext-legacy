import fs from 'fs'
import path from 'path'
import { filter } from 'fuzzaldrin'
import log from 'electron-log'
import { isDirectory, isFile } from 'common/filesystem'
import { IMAGE_EXTENSIONS } from 'common/filesystem/paths'
import { BLACK_LIST } from '../config'

// TODO(need::refactor): Refactor this file. Just return an array of directories and files without caching and watching?

// TODO: rebuild cache @jocs
interface Suggestion {
  file: string
  type: 'directory' | 'image'
}
const IMAGE_PATH = new Map<string, Suggestion[]>()
const watchers = new Map<string, fs.FSWatcher>()
let generation = 0

export const closeImageWatchers = () => {
  generation++
  for (const watcher of watchers.values()) watcher.close()
  watchers.clear()
  IMAGE_PATH.clear()
}

const filesHandler = (files: string[], directory: string) => {
  const IMAGE_REG = new RegExp('(' + IMAGE_EXTENSIONS.join('|') + ')$', 'i')
  const onlyDirAndImage = files
    .flatMap((file): Suggestion[] => {
      if (BLACK_LIST.includes(file)) return []
      const fullPath = path.join(directory, file)
      let type: Suggestion['type']
      if (isDirectory(fullPath)) {
        type = 'directory'
      } else if (isFile(fullPath) && IMAGE_REG.test(file)) {
        type = 'image'
      } else {
        return []
      }
      return [{ file, type }]
    })

  return onlyDirAndImage
}

const rebuild = (directory: string) => {
  const current = generation
  fs.readdir(directory, (err, files) => {
    if (err) {
      log.error('imagePathAutoComplement::rebuild:', err)
    } else if (current === generation) {
      IMAGE_PATH.set(directory, filesHandler(files, directory))
    }
  })
}

const watchDirectory = (directory: string) => {
  if (watchers.has(directory)) return // Do not duplicate watch the same directory
  const watcher = fs.watch(directory, (eventType, filename) => {
    if (eventType === 'rename') {
      rebuild(directory)
    }
  })
  watchers.set(directory, watcher)
}

export const searchFilesAndDir = async (directory: string, key: string) => {
  let entries = IMAGE_PATH.get(directory)
  if (!entries) {
    const current = generation
    const files = await fs.promises.readdir(directory)
    entries = filesHandler(files, directory)
    if (current === generation) {
      watchDirectory(directory)
      IMAGE_PATH.set(directory, entries)
    }
  }
  return filter(entries, key, { key: 'file' })
}

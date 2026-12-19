import { webUtils } from 'electron'
import { isLinux } from './index'

export const guessClipboardFilePath = (event: ClipboardEvent): string => {
  const file = event.clipboardData?.files[0]
  return !isLinux && file ? webUtils.getPathForFile(file) : ''
}

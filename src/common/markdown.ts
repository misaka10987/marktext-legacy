import type { Encoding } from './encoding'

export type LineEnding = 'lf' | 'crlf'

export interface MarkdownOptions {
  encoding: Encoding
  trimTrailingNewline?: number
  lineEnding: LineEnding
  adjustLineEndingOnSave: boolean
}

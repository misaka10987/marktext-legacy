import type { Encoding } from 'common/encoding'
import ced from 'ced'

const CED_ICONV_ENCODINGS: Readonly<Record<string, string | undefined>> = {
  'BIG5-CP950': 'big5',
  KSC: 'euckr',
  'ISO-2022-KR': 'euckr',
  GB: 'gb2312',
  ISO_2022_CN: 'gb2312',
  JIS: 'shiftjis',
  SJS: 'shiftjis',
  Unicode: 'utf8',

  // Map ASCII to UTF-8
  'ASCII-7-bit': 'utf8',
  ASCII: 'utf8',
  MACINTOSH: 'utf8'
}

// Byte Order Mark's to detect endianness and encoding.
const BOM_ENCODINGS = {
  utf8: [0xEF, 0xBB, 0xBF],
  utf16be: [0xFE, 0xFF],
  utf16le: [0xFF, 0xFE]
}

const checkSequence = (buffer: Buffer, sequence: readonly number[]) => {
  if (buffer.length < sequence.length) {
    return false
  }
  return sequence.every((v, i) => v === buffer[i])
}

export const guessEncoding = (buffer: Buffer, autoGuessEncoding: boolean): Required<Encoding> => {
  // Detect UTF8- and UTF16-BOM encodings.
  for (const [key, value] of Object.entries(BOM_ENCODINGS)) {
    if (checkSequence(buffer, value)) {
      return { encoding: key, isBom: true }
    }
  }

  if (!autoGuessEncoding) {
    return { encoding: 'utf8', isBom: false }
  }

  const detected = ced(buffer)
  const encoding = CED_ICONV_ENCODINGS[detected] ?? detected.toLowerCase().replace(/-_/g, '')
  return { encoding, isBom: false }
}

import { beforeEach, describe, expect, it, vi } from 'vitest'
import ced from 'ced'
import { guessEncoding } from '../../../src/main/filesystem/encoding'

vi.mock('ced', () => ({ default: vi.fn() }))

describe('guessEncoding', () => {
  beforeEach(() => {
    vi.mocked(ced).mockReset()
  })

  it.each([
    { encoding: 'utf8', bytes: [0xEF, 0xBB, 0xBF] },
    { encoding: 'utf16be', bytes: [0xFE, 0xFF] },
    { encoding: 'utf16le', bytes: [0xFF, 0xFE] }
  ])('prioritizes the $encoding BOM over automatic detection', ({ encoding, bytes }) => {
    expect(guessEncoding(Buffer.from([...bytes, 0x41]), true)).toEqual({ encoding, isBom: true })
    expect(ced).not.toHaveBeenCalled()
  })

  it('defaults to UTF-8 for empty input and incomplete BOMs when guessing is disabled', () => {
    for (const buffer of [Buffer.alloc(0), Buffer.from([0xEF, 0xBB])]) {
      expect(guessEncoding(buffer, false)).toEqual({ encoding: 'utf8', isBom: false })
    }
    expect(ced).not.toHaveBeenCalled()
  })

  it.each([
    ['ASCII-7-bit', 'utf8'],
    ['BIG5-CP950', 'big5'],
    ['Unknown', 'unknown']
  ])('converts the detector result %s to %s', (detected, encoding) => {
    const buffer = Buffer.from('hello')
    vi.mocked(ced).mockReturnValueOnce(detected)
    expect(guessEncoding(buffer, true)).toEqual({ encoding, isBom: false })
    expect(ced).toHaveBeenCalledWith(buffer)
  })
})

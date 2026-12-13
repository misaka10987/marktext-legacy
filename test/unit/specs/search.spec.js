import searchCtrl from '../../../src/muya/lib/contentState/searchCtrl'

class State {}
searchCtrl(State)

describe('Editor regular expression search', () => {
  const search = pattern => {
    const state = new State()
    state.blocks = [{ key: 'p', text: 'a1 a2', children: [] }]
    state.searchMatches = {}
    state.setCursorToHighlight = () => {}
    return state.search(pattern, { isRegexp: true })
  }

  it('preserves offsets and capture groups for replacement', () => {
    expect(search('a(\\d)')).to.deep.equal([
      { key: 'p', start: 0, end: 2, match: 'a1', subMatches: ['1'] },
      { key: 'p', start: 3, end: 5, match: 'a2', subMatches: ['2'] }
    ])
  })

  it('advances past zero-width matches', () => {
    expect(search('(?=a)').map(m => m.start)).to.deep.equal([0, 3])
  })
})

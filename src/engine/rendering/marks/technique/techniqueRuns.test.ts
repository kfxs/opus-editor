import { describe, it, expect } from 'vitest'
import { techniqueRuns } from './techniqueRuns'

describe('techniqueRuns', () => {
  it('words stay one run; each SMuFL character is a symbol run of its own', () => {
    const runs = techniqueRuns('sul G pizz.')
    expect(runs.map(r => r.kind)).toEqual(['words', 'symbol', 'words'])
    expect(runs[0]).toEqual({ kind: 'words', text: 'sul G' })
    expect(runs[1].kind === 'symbol' && runs[1].glyph.char).toBe('')
    expect(runs[2]).toEqual({ kind: 'words', text: ' pizz.' })
  })

  it('plain words are ONE run — nothing to split', () => {
    expect(techniqueRuns('con sord.')).toEqual([{ kind: 'words', text: 'con sord.' }])
  })

  it('two symbols side by side are two runs', () => {
    expect(techniqueRuns('').map(r => r.kind)).toEqual(['symbol', 'symbol'])
  })
})

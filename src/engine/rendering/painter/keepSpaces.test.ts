import { describe, it, expect } from 'vitest'
import { keepSpaces } from './keepSpaces'

describe('keepSpaces', () => {
  it('turns every space into a no-break space, and nothing else', () => {
    expect(keepSpaces(' con sord. ')).toBe(' con sord. ')
    expect(keepSpaces('pizz.')).toBe('pizz.')
  })
})

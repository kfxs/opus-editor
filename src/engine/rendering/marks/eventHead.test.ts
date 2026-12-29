/**
 * {@link eventSlotIndex} — which slot a beat-anchored mark (a symbol, a technique) belongs to. The head
 * POINT reads a drawn note and is proved in the browser (`e2e/technique.e2e.ts`).
 */
import { describe, it, expect } from 'vitest'
import type { ChordRest } from '@/types/music'
import { fracCreate as frac } from '@/utils/fraction'
import { eventSlotIndex } from './eventHead'

const slot = (beat: number, voice?: 0 | 1): ChordRest =>
  ({ type: 'rest', id: `r${beat}-${voice ?? 0}`, beat: frac(beat, 1), duration: 'q', ...(voice ? { voice } : {}) }) as ChordRest

describe('eventSlotIndex', () => {
  const slots = [slot(0), slot(0, 1), slot(2)]

  it('takes the slot at its beat IN ITS VOICE', () => {
    expect(eventSlotIndex({ beat: frac(0, 1), voice: 1 }, slots)).toBe(1)
    expect(eventSlotIndex({ beat: frac(0, 1) }, slots)).toBe(0)
  })

  it('…else any slot at its beat (its voice emptied under it), else the first after it', () => {
    expect(eventSlotIndex({ beat: frac(2, 1), voice: 1 }, slots)).toBe(2)
    expect(eventSlotIndex({ beat: frac(1, 1) }, slots)).toBe(2)
  })

  it('-1 when nothing stands at or after the beat', () => {
    expect(eventSlotIndex({ beat: frac(3, 1) }, slots)).toBe(-1)
  })
})

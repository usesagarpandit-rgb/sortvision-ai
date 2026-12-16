import { describe, expect, it } from 'vitest'
import { dropTime, interpolate, phaseAt, phases, totalDuration } from './machine'

describe('virtual sorting sequence', () => {
  it('advances through all phases in order at exact boundaries', () => {
    let elapsed = 0
    for (const phase of phases) {
      expect(phaseAt(elapsed)).toMatchObject({ id: phase.id, progress: 0 })
      expect(phaseAt(elapsed + phase.duration - 1).id).toBe(phase.id)
      elapsed += phase.duration
    }
    expect(phaseAt(elapsed).id).toBe('completed')
    expect(elapsed).toBe(totalDuration)
  })
  it('saves the completed route after drop and before return', () => {
    expect(phaseAt(dropTime - 1).id).toBe('dropping')
    expect(phaseAt(dropTime).id).toBe('returning')
  })
  it('interpolates the arm and conveyor positions deterministically', () => {
    expect(interpolate({ x: 10, y: 20 }, { x: 0, y: 60 }, 0.25)).toEqual({ x: 7.5, y: 30 })
  })
})

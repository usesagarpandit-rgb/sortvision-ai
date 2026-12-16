export const phases = [
  { id: 'entering', label: 'Item entering', duration: 1150 },
  { id: 'scanning', label: 'Scanning image', duration: 1100 },
  { id: 'classified', label: 'Destination assigned', duration: 650 },
  { id: 'picking', label: 'Gripper pickup', duration: 1000 },
  { id: 'moving', label: 'Transferring item', duration: 1300 },
  { id: 'dropping', label: 'Releasing item', duration: 700 },
  { id: 'returning', label: 'Returning to home', duration: 1000 },
] as const

export const totalDuration = phases.reduce((total, phase) => total + phase.duration, 0)
export const dropTime = totalDuration - phases[phases.length - 1].duration

export function phaseAt(elapsed: number) {
  let previous = 0
  for (const phase of phases) {
    if (elapsed < previous + phase.duration) {
      return { id: phase.id, label: phase.label, progress: Math.max(0, (elapsed - previous) / phase.duration) }
    }
    previous += phase.duration
  }
  return { id: 'completed', label: 'Cycle complete', progress: 1 } as const
}

export interface Point { x: number; y: number }
export const interpolate = (start: Point, end: Point, progress: number): Point => ({
  x: start.x + (end.x - start.x) * progress, y: start.y + (end.y - start.y) * progress,
})
export const ease = (value: number) => value * value * (3 - 2 * value)

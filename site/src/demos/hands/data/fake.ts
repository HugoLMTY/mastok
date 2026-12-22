import type { HandsLike, SourceLike } from 'mastok/hands'
import type { SourceStatus } from 'gesture-os/hands'

export type Wall = NonNullable<ReturnType<HandsLike['wall']>>

export const rest = (x: number, y: number): Wall => ({ engaged: true, x, y, pose: 'open', hold: null, drag: null, pinched: false, pinchHold: 0 })

/** A stand-in for `createHands()`: the components only read it. No camera. Change its fields, they follow. */
export function fakeHands() {
  const handlers = new Map<string, Set<(e: never) => unknown>>()
  const wall: { hand: Wall | null; offhand: Wall | null } = { hand: null, offhand: null }
  const finder = { active: false, x: 0.5, y: 0.5, two: false }
  const pose = (role: 'hand' | 'offhand') => {
    const w = wall[role]
    return w && { pose: w.pose, score: 1, since: 0, handedness: role === 'hand' ? ('right' as const) : ('left' as const), x: w.x, y: w.y, size: 0.2, pinch: 1, depth: null }
  }
  const hands: HandsLike = {
    dominant: 'auto',
    finder,
    on(trigger, handler) {
      const set = handlers.get(trigger) ?? new Set()
      handlers.set(trigger, set.add(handler as never))
      return () => void set.delete(handler as never)
    },
    pose,
    poses: () => ({ hand: pose('hand'), offhand: pose('offhand') }),
    wall: (role) => wall[role],
  }
  const press = (x: number, y: number) => handlers.get('hand:pinch')?.forEach((h) => h({ role: 'hand', hand: 'right', x, y } as never))
  return { hands, wall, finder, press }
}

/** A source whose status the demo sets. */
export function fakeSource(first: SourceStatus = 'live', message = '') {
  const listeners = new Set<Parameters<SourceLike['onStatus']>[0]>()
  const source: SourceLike & { status: SourceStatus; error: string } = {
    status: first,
    error: message,
    onStatus: (fn) => (listeners.add(fn), () => void listeners.delete(fn)),
    start: async () => set('live'),
    stop: () => set('off'),
  }
  function set(status: SourceStatus, error = '') {
    source.status = status
    source.error = error
    listeners.forEach((fn) => fn(status, error, ''))
  }
  return { source, set }
}

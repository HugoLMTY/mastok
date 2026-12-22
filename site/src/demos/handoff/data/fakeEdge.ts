import type { AimLike, DropEventLike, HandoffSpatialLike, IncomingLike, TransferMode, TransferResultLike } from 'mastok/handoff'

const ZONE = 110

/**
 * One screen of a spatial handoff, kept in memory: another screen sits behind its right edge. It has the members mastok
 * reads of `handoff.spatial` of gesture-os.
 */
export function createFakeEdge(host: () => HTMLElement | null | undefined, name: () => string) {
  const listeners = new Map<string, Set<(e: never) => void>>()
  const emit = (type: string, value: unknown) => listeners.get(type)?.forEach((fn) => fn(value as never))
  let aim: AimLike | null = null
  let mode: TransferMode = 'move'

  function aimAt(at: { x: number; y: number }): AimLike {
    const width = host()?.clientWidth || 600
    const height = host()?.clientHeight || 320
    const near = width - at.x < ZONE
    return {
      at,
      edge: near ? 'right' : null,
      pos: Math.min(1, Math.max(0, at.y / height)),
      progress: near ? Math.min(1, Math.max(0, 1 - (width - at.x) / ZONE)) : 0,
      target: near ? { device: 'other', peer: 'other', name: name() } : null,
      mode,
      velocity: { x: aim ? Math.max(-1, Math.min(1, (at.x - aim.at.x) / 16)) : 0, y: 0 },
    }
  }
  const publish = (next: AimLike | null) => {
    aim = next
    emit('aim', next)
  }

  const spatial: HandoffSpatialLike = {
    start(at, opts) {
      mode = opts?.mode ?? 'move'
      publish(aimAt(at))
      return true
    },
    move(at, opts) {
      if (!aim) return
      mode = opts?.mode ?? mode
      publish(aimAt(at))
    },
    async end(at) {
      if (!aim) return null
      const last = at ? aimAt(at) : aim
      const result: TransferResultLike | null = last.edge && last.progress >= 0.5 ? { ok: true, id: 'sent', mode } : null
      publish(null)
      emit('drop', { result, aim: last, velocity: last.velocity } satisfies DropEventLike)
      return result
    },
    cancel: () => publish(null),
    neighbours: () => [{ device: 'other', edge: 'right', from: 0.15, to: 0.85, peer: 'other', name: name() }],
    on(type: string, fn: (e: never) => void) {
      const set = listeners.get(type) ?? new Set()
      listeners.set(type, set.add(fn))
      return () => set.delete(fn)
    },
  }

  return {
    spatial,
    /** A card of the other screen comes through the right edge (0 removes it). */
    incoming(progress: number) {
      const card: IncomingLike = { id: 'in', from: { peer: 'other', name: name() }, edge: 'right', pos: 0.5, progress, mode: 'move', kind: 'board', image: null }
      emit('incoming', progress > 0 ? card : null)
    },
  }
}

/** Pointer events of a grip, turned into the drag of the fake screen. */
export function gripHandlers(spatial: HandoffSpatialLike, host: () => HTMLElement | null | undefined) {
  let pointer: number | null = null
  const at = (e: PointerEvent) => {
    const box = host()!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  return {
    pointerdown(e: PointerEvent) {
      pointer = e.pointerId
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      spatial.start(at(e), { mode: e.altKey ? 'copy' : 'move' })
    },
    pointermove(e: PointerEvent) {
      if (e.pointerId === pointer) spatial.move(at(e), { mode: e.altKey ? 'copy' : 'move' })
    },
    pointerup(e: PointerEvent) {
      if (e.pointerId !== pointer) return
      pointer = null
      void spatial.end(at(e))
    },
    pointercancel() {
      pointer = null
      spatial.cancel()
    },
  }
}

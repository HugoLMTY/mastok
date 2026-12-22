/* Small environment reads shared by the spatial pieces: reduced motion, low-power hints, and the shared drag lifecycle. */
import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { AimLike, DropEventLike, HandoffSpatialLike } from './spatial-types'

const REDUCED = '(prefers-reduced-motion: reduce)'

const query = (q: string): MediaQueryList | null => {
  try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(q) : null } catch { return null }
}

/** The person asks for less motion. Read at the moment of use. */
export const prefersReducedMotion = (): boolean => query(REDUCED)?.matches === true

/**
 * `forced` (a prop): true or false decides; undefined follows `prefers-reduced-motion`, live. The only place the spatial
 * pieces read it, so an app (and the playground) can force it.
 */
export function useReducedMotion(forced: () => boolean | undefined): Ref<boolean> {
  const system = ref(prefersReducedMotion())
  const mq = query(REDUCED)
  const onChange = (e: { matches: boolean }) => { system.value = e.matches }
  mq?.addEventListener?.('change', onChange)
  onScopeDispose(() => mq?.removeEventListener?.('change', onChange))
  const out = ref(forced() ?? system.value)
  watch([system, forced], () => { out.value = forced() ?? system.value })
  return out
}

/** Hints that the device is better spared an SVG filter: few cores, a coarse pointer, a data saver. */
export function lowPowerHint(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4) return true
  if (nav.connection?.saveData === true) return true
  return query('(pointer: coarse)')?.matches === true
}

/** The `distort` setting of the pieces. */
export type DistortMode = 'auto' | 'on' | 'off'

/** Whether to distort: never under reduced motion; `on` ignores the low-power hints; `auto` obeys them. */
export function shouldDistort(mode: DistortMode | boolean | undefined, reduced: boolean): boolean {
  if (reduced || mode === 'off' || mode === false) return false
  if (mode === 'on' || mode === true) return true
  return !lowPowerHint()
}

export interface DragEnd {
  /** `sent`: the view left through the edge. `back`: released elsewhere, refused, failed, cancelled. */
  kind: 'sent' | 'back'
  aim: AimLike | null
  drop: DropEventLike | null
}

/**
 * The drag lifecycle of a spatial controller, one reading for every piece. `aim` fires on each move, `end` once per
 * drag. The controller emits `aim: null` THEN `drop` in the same tick on a release, and only `aim: null` on a cancel, so
 * an `aim: null` not followed by a `drop` before the microtask queue empties is a cancel.
 */
export function watchSpatialDrag(spatial: HandoffSpatialLike, h: { aim?(aim: AimLike): void; end?(e: DragEnd): void }): () => void {
  let last: AimLike | null = null
  let open = false
  let token = 0
  const finish = (e: DragEnd) => {
    if (!open) return
    open = false
    h.end?.(e)
  }
  const offAim = spatial.on('aim', (aim) => {
    if (aim) {
      if (!open) { open = true; token++ }
      last = aim
      h.aim?.(aim)
      return
    }
    if (!open) return
    const mine = token
    queueMicrotask(() => { if (open && token === mine) finish({ kind: 'back', aim: last, drop: null }) })
  })
  const offDrop = spatial.on('drop', (e) => {
    if (!open) return
    finish({ kind: e.result?.ok === true ? 'sent' : 'back', aim: e.aim ?? last, drop: e })
  })
  return () => { offAim(); offDrop(); open = false }
}

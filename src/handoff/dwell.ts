import { getCurrentScope, onScopeDispose, reactive, toValue, type MaybeRefOrGetter } from 'vue'

export interface DwellOptions {
  /** ms the pointer must stay on an element for it to be chosen (default 700). `0` or `false`: dwell is off (click only). */
  holdMs?: MaybeRefOrGetter<number | false | null | undefined>
  /** Called once when a hold completes (the element id). */
  onHold: (id: string) => void
  /**
   * Under reduced motion the delay stays (it is a safety delay) and only the animation is simplified: `progress` moves
   * in quarters instead of continuously. Default: false.
   */
  reduced?: MaybeRefOrGetter<boolean | undefined>
}

export interface Dwell {
  /** The element being held now (null: none). */
  readonly id: string | null
  /** 0..1, how far the hold of `id` is (0 when none). It is only for drawing: completion does not depend on it. */
  readonly progress: number
  /** The delay in ms now (0: dwell is off). */
  readonly holdMs: number
  /** The pointer came on an element: starts its hold (nothing when off, when it is already held, or when it already fired in this entry). */
  enter(id: string): void
  /** The pointer left an element: cancels its hold and lets it fire again on the next entry. */
  leave(id: string): void
  /** Cancels the hold in progress (the element is not marked as left: use `leave` for that). */
  cancel(): void
  /** Cancels and forgets everything (every element can fire again). */
  reset(): void
  dispose(): void
}

const DEFAULT_MS = 700

/**
 * "Hover and hold": an element is chosen when the pointer stays on it for `holdMs`. The completion is ONE timer (a
 * throttled page, or one where `requestAnimationFrame` never runs, still completes); the progress for drawing is
 * refreshed by `requestAnimationFrame` (a short timer where there is none) and only reads the clock. One choice per
 * entry: after a hold completed, the same element fires again only once the pointer has left it.
 */
export function createDwell(opts: DwellOptions): Dwell {
  const state = reactive({ id: null as string | null, progress: 0 })
  const fired = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | null = null
  let frame: { raf: number | null; timer: ReturnType<typeof setTimeout> | null } = { raf: null, timer: null }
  let began = 0
  let total = 0
  let disposed = false

  const ms = (): number => {
    const v = toValue(opts.holdMs)
    if (v === false || v === null) return 0
    return v === undefined ? DEFAULT_MS : Number.isFinite(v) && v > 0 ? v : 0
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
  const stopFrames = () => {
    if (frame.raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame.raf)
    if (frame.timer !== null) clearTimeout(frame.timer)
    frame = { raf: null, timer: null }
  }
  const stop = () => {
    if (timer !== null) { clearTimeout(timer); timer = null }
    stopFrames()
    state.id = null
    state.progress = 0
  }
  const tick = () => {
    frame = { raf: null, timer: null }
    if (state.id === null) return
    const p = Math.min(1, Math.max(0, (now() - began) / total))
    state.progress = toValue(opts.reduced) ? Math.floor(p * 4) / 4 : p
    if (p < 1) schedule()
  }
  const schedule = () => {
    if (typeof requestAnimationFrame === 'function') frame.raf = requestAnimationFrame(tick)
    else frame.timer = setTimeout(tick, 16)
  }

  return {
    get id() { return state.id },
    get progress() { return state.progress },
    get holdMs() { return ms() },
    enter(id) {
      if (disposed || fired.has(id) || state.id === id) return
      const delay = ms()
      if (delay <= 0) return
      stop()
      state.id = id
      began = now()
      total = delay
      timer = setTimeout(() => {
        timer = null
        stopFrames()
        fired.add(id)
        state.id = null
        state.progress = 0
        opts.onHold(id)
      }, delay)
      schedule()
    },
    leave(id) {
      fired.delete(id)
      if (state.id === id) stop()
    },
    cancel: stop,
    reset() {
      fired.clear()
      stop()
    },
    dispose() {
      disposed = true
      fired.clear()
      stop()
    },
  }
}

/** `createDwell`, disposed with the scope of the calling component. */
export function useDwell(opts: DwellOptions): Dwell {
  const d = createDwell(opts)
  if (getCurrentScope()) onScopeDispose(() => d.dispose())
  return d
}

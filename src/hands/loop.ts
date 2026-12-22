import { onBeforeUnmount, onMounted, watch } from 'vue'
import type { HandFrame } from 'gesture-os/hands'
import type { SourceLike } from './types'

/**
 * Runs `run` once per animation frame after the source delivered a frame (or a status change), never more than once per
 * frame. Without a source (or with one that has no `onFrame`) it polls every animation frame. `run` is where a component reads `hands.pose()` / `hands.wall()`
 * and writes styles directly: a reactive value is only set when it really changed, so nothing re-renders per frame.
 * `onFrame` also receives the frame itself (for the preview's landmarks).
 */
export function useHandsLoop(source: () => SourceLike | undefined, run: () => void, onFrame?: (frame: HandFrame) => void) {
  let raf = 0
  let off: Array<() => void> = []
  const request = (): void => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      run()
      const s = source()
      if (!s || !s.onFrame) request()
    })
  }
  const attach = (): void => {
    off.forEach((f) => f())
    off = []
    const s = source()
    if (s) {
      if (s.onFrame) off.push(s.onFrame((f) => { onFrame?.(f); request() }))
      off.push(s.onStatus(() => request()))
    }
    request()
  }
  onMounted(attach)
  watch(source, attach)
  onBeforeUnmount(() => {
    off.forEach((f) => f())
    off = []
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  })
  return { request }
}

/** True under `prefers-reduced-motion: reduce`. */
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

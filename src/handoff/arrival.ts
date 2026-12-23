/*
 * The entry of a view on the target: when the handoff reports `received`, the view grows from the point where it came
 * through the edge (`via`) back to full size (scale + translate + border radius, 450 ms, ease-out). With no `via` (a chip
 * send): a plain fade and scale from 0.96. Under reduced motion: a fade, nothing travels. Web Animations API; the
 * transform and the opacity run on the compositor, the radius is the one paint-only property.
 */
import { getCurrentScope, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { originOf } from './ripple'
import { prefersReducedMotion } from './motion'
import type { ReceivedEventLike } from './spatial-types'
import type { HandoffLike } from './types'

export interface HandoffArrivalOptions {
  /** ms of the growth (default 450). */
  duration?: number
  /** Forces the reduced-motion version (default: the system setting). */
  reduced?: MaybeRefOrGetter<boolean | undefined>
  /** Called when a view arrives (the ripple of `MHandoffSpatial` starts from here). */
  onArrive?: (e: ReceivedEventLike) => void
}

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** Plays the entry on `el`. Returns the cancel. Exported for apps that draw their own arrival. */
export function playArrival(el: HTMLElement, via: { edge: string; pos: number } | undefined, opts: { duration?: number; reduced?: boolean } = {}): () => void {
  const reduced = opts.reduced ?? prefersReducedMotion()
  const duration = opts.duration ?? 450
  if (typeof el.animate !== 'function') return () => {}
  const previous = { origin: el.style.transformOrigin, radius: el.style.borderRadius, overflow: el.style.overflow }
  const restRadius = (typeof getComputedStyle === 'function' ? getComputedStyle(el).borderRadius : '') || previous.radius || '0px'
  let frames: Keyframe[]
  let ms = duration
  let origin = ''
  if (reduced) {
    frames = [{ opacity: 0 }, { opacity: 1 }]
    ms = Math.min(duration, 200)
  } else if (via && ['left', 'right', 'top', 'bottom'].includes(via.edge)) {
    const [ox, oy] = originOf(via.edge as 'left', via.pos)
    origin = `${ox}% ${oy}%`
    // starts small at the point of passage, a little outside the edge (the host clips it), and grows to full size
    const out = { left: [-4, 0], right: [4, 0], top: [0, -4], bottom: [0, 4] }[via.edge as 'left'] as [number, number]
    frames = [
      { transform: `translate(${out[0]}%, ${out[1]}%) scale(0.12)`, borderRadius: '48px', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: 'translate(0, 0) scale(1)', borderRadius: restRadius, opacity: 1 },
    ]
  } else {
    frames = [{ transform: 'scale(0.96)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]
    ms = Math.min(duration, 280)
  }
  el.classList.add('mh-arriving')
  if (via && !reduced) el.dataset.mhVia = via.edge
  if (origin) el.style.transformOrigin = origin
  if (origin) el.style.overflow = 'hidden'                // the radius only shows if the content is clipped
  let anim: Animation | null = null
  try { anim = el.animate(frames, { duration: ms, easing: EASE_OUT, fill: 'backwards' }) } catch { anim = null }
  let over = false
  const stop = () => {
    if (over) return
    over = true
    clearTimeout(timer)
    try { anim?.cancel() } catch { /* finished */ }
    el.classList.remove('mh-arriving')
    delete el.dataset.mhVia
    el.style.transformOrigin = previous.origin
    el.style.overflow = previous.overflow
  }
  const timer = setTimeout(stop, ms + 40)
  return stop
}

/**
 * Plays the entry of the view in `host` each time the handoff receives one. `host` is the element that holds the view
 * (it is the one scaled). Unsubscribes with the scope.
 */
export function useHandoffArrival(
  handoff: MaybeRefOrGetter<HandoffLike | null | undefined>,
  host: MaybeRefOrGetter<HTMLElement | null | undefined>,
  opts: HandoffArrivalOptions = {},
): () => void {
  let cancel: (() => void) | null = null
  const stopWatch = watch(
    () => toValue(handoff),
    (h, _o, onCleanup) => {
      if (!h) return
      const off = h.on('received', (e) => {
        // a note (`mastok/notes`) is not a view: it enters on its own layer, and the app's view does not move
        if (e.kind === 'note') return
        const el = toValue(host)
        const ev = e as ReceivedEventLike
        opts.onArrive?.(ev)
        if (!el) return
        cancel?.()
        cancel = playArrival(el, ev.via, { duration: opts.duration, reduced: toValue(opts.reduced) })
      })
      onCleanup(off)
    },
    { immediate: true },
  )
  const dispose = () => { stopWatch(); cancel?.(); cancel = null }
  if (getCurrentScope()) onScopeDispose(dispose)
  return dispose
}

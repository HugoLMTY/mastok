/*
 * The sound and the vibration of a handoff: no audio file, a short synthesized chime with the Web Audio API (two soft sine
 * tones gliding up when a view leaves, down when one arrives, about 250 ms, low volume) and `navigator.vibrate` patterns
 * on the devices that have it. Both are best effort: where audio or vibration is missing, blocked or throws, nothing
 * happens and nothing is thrown. The audio context is created on the first user gesture (browsers refuse it before), and
 * a vibration is not even tried before the first user gesture where the browser says so (`navigator.userActivation`).
 * The mode chips of `MHandoffActions` tick too (`armed`, `picked`: vibration only, no sound).
 */
import { watch } from 'vue'
import type { HandoffDrag } from './drag'
import type { AimLike, DropEventLike, HandoffSpatialLike } from './spatial-types'
import { watchSpatialDrag } from './motion'
import type { HandoffLike } from './types'

export interface HandoffFeedbackOptions {
  /** The chime (default true). */
  sound?: boolean
  /** The vibration (default true). */
  vibrate?: boolean
  /** 0..1 (default 0.4: a quiet chime). */
  volume?: number
}

export interface HandoffFeedback {
  /** An edge with a screen behind it just became the aimed one: a tick. */
  aimed(): void
  /** The pointer came onto a mode chip that would change the mode: a very light tick, no sound. */
  armed(): void
  /** The mode changed (a mode chip chosen, or Alt): a tick, no sound. */
  picked(): void
  /** The view left through an edge: two tones gliding up, a short pulse. */
  sent(): void
  /** A view arrived: two tones gliding down, a double pulse. */
  received(): void
  /** The drag ended without sending: a faint tick, no sound. */
  cancelled(): void
  /** Changes the options later (a switch in the app). */
  set(opts: HandoffFeedbackOptions): void
  /** Removes the gesture listeners and closes the audio context. */
  dispose(): void
}

type AudioCtor = new () => AudioContext

const audioCtor = (): AudioCtor | null => {
  const g = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
  return g.AudioContext ?? g.webkitAudioContext ?? null
}

/** The glides: [from Hz, to Hz, start s, length s]. */
const SENT: [number, number, number, number][] = [[520, 700, 0, 0.16], [780, 1040, 0.07, 0.18]]
const RECEIVED: [number, number, number, number][] = [[920, 640, 0, 0.16], [700, 440, 0.07, 0.18]]
const PEAK = 0.22

export function handoffFeedback(opts: HandoffFeedbackOptions = {}): HandoffFeedback {
  let sound = opts.sound ?? true
  let vibrate = opts.vibrate ?? true
  let volume = clamp01(opts.volume ?? 0.4)
  let ctx: AudioContext | null = null
  let disposed = false
  let gestured = false                                    // browsers allow audio only after a user gesture
  const gestures = ['pointerdown', 'touchstart', 'keydown'] as const

  const unlisten = () => {
    if (typeof window === 'undefined') return
    for (const g of gestures) window.removeEventListener(g, onGesture, true)
  }
  const ensure = (): AudioContext | null => {
    if (ctx || disposed || !gestured) return ctx
    const Ctor = audioCtor()
    if (!Ctor) return null
    try { ctx = new Ctor() } catch { ctx = null }
    return ctx
  }
  function onGesture() {
    unlisten()
    gestured = true
    if (!sound) return
    const c = ensure()
    try { void c?.resume?.()?.catch?.(() => {}) } catch { /* a context that cannot resume stays silent */ }
  }
  if (typeof window !== 'undefined') for (const g of gestures) window.addEventListener(g, onGesture, { capture: true, passive: true })

  const tones = (list: [number, number, number, number][]) => {
    if (!sound || disposed || volume <= 0) return
    const c = ensure()
    if (!c) return
    try {
      if (c.state === 'suspended') void c.resume?.()?.catch?.(() => {})
      const t0 = c.currentTime
      for (const [from, to, at, len] of list) {
        const osc = c.createOscillator()
        const gain = c.createGain()
        osc.type = 'sine'
        const start = t0 + at
        osc.frequency.setValueAtTime(from, start)
        osc.frequency.exponentialRampToValueAtTime(to, start + len)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.linearRampToValueAtTime(PEAK * volume, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + len + 0.06)
        osc.connect(gain)
        gain.connect(c.destination)
        osc.start(start)
        osc.stop(start + len + 0.08)
      }
    } catch { /* no sound is better than an error in a drag */ }
  }
  const buzz = (pattern: number | number[]) => {
    if (!vibrate || disposed || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
    // before the first user gesture a browser refuses the vibration and logs a warning: do not ask
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    try { navigator.vibrate(pattern) } catch { /* blocked: ignore */ }
  }

  return {
    aimed: () => buzz(8),
    sent() { tones(SENT); buzz(14) },
    received() { tones(RECEIVED); buzz([16, 40, 16]) },
    cancelled: () => buzz(6),
    armed: () => buzz(5),
    picked: () => buzz(12),
    set(next) {
      if (next.sound !== undefined) sound = next.sound
      if (next.vibrate !== undefined) vibrate = next.vibrate
      if (next.volume !== undefined) volume = clamp01(next.volume)
    },
    dispose() {
      if (disposed) return
      disposed = true
      unlisten()
      try { void ctx?.close?.()?.catch?.(() => {}) } catch { /* already closed */ }
      ctx = null
    },
  }
}

function clamp01(n: number): number {
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0
}

/**
 * Plays the feedback at the right moments of a handoff: a tick when an edge with a screen behind it becomes the aimed
 * one, the "sent" chime when a drop sent the view, a faint tick on any other end of a drag, the "received" chime when
 * a view arrives. `muted()` (true while the pointer is over a chip of the band) holds the aim tick back.
 *
 * With `drag` (the controller of the band): while it is `active`, a very light tick (`armed`) when `drag.overAction`
 * becomes a mode other than `drag.mode` (the pointer came onto a mode chip that would change it), and a tick (`picked`)
 * when `drag.mode` changes. Returns the unsubscribe, which stops those watchers too.
 */
export function bindHandoffFeedback(
  feedback: HandoffFeedback,
  src: { spatial?: HandoffSpatialLike | null; handoff?: HandoffLike | null; drag?: HandoffDrag | null; muted?: () => boolean },
): () => void {
  const offs: (() => void)[] = []
  if (src.spatial) {
    let key: string | null = null
    offs.push(
      watchSpatialDrag(src.spatial, {
        aim(aim: AimLike) {
          const next = aim.edge && aim.target && !src.muted?.() ? `${aim.edge}:${aim.target.peer}` : null
          if (next && next !== key) feedback.aimed()
          key = next
        },
        end(e: { kind: 'sent' | 'back'; drop: DropEventLike | null }) {
          key = null
          if (e.kind === 'sent') feedback.sent()
          else feedback.cancelled()
        },
      }),
    )
  }
  if (src.handoff) offs.push(src.handoff.on('received', () => feedback.received()))
  const drag = src.drag
  if (drag) {
    offs.push(
      watch(() => drag.overAction, (now) => { if (drag.active && now !== null && now !== drag.mode) feedback.armed() }, { flush: 'sync' }),
      watch(() => drag.mode, () => { if (drag.active) feedback.picked() }, { flush: 'sync' }),
    )
  }
  return () => offs.forEach((off) => off())
}

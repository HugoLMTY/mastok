import { getCurrentScope, inject, isRef, onScopeDispose, provide, reactive, shallowRef, toValue, watch, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import type { HandoffLike, LayoutDragEventLike, LayoutLike, TargetLike, TransferMode, TransferResultLike } from './types'

export interface Point {
  x: number
  y: number
}

/** The state of a target's chip while a view goes to it. */
export type TargetState = 'sending' | 'done' | 'failed'

/** What the last send came to: for the notice, and for the chip that failed. */
export interface HandoffOutcome {
  target: string
  name: string
  mode: TransferMode
  result: TransferResultLike
}

export interface HandoffDragOptions {
  /**
   * Which target (id) is under a point. The ONE place that decides it: by default the registered chip boxes
   * (`register`), with `slop` px around each. A later lot (screen edges) replaces or extends it here.
   */
  hit?: (point: Point, boxes: ReadonlyMap<string, HTMLElement>) => string | null
  /** px around a chip that still count as on it (default 6). */
  slop?: number
  /** ms the band stays open after a send that worked, so the chip can say "done" (default 700; 0 closes at once). */
  closeDelay?: number
  /** Escape closes the band while it is open (default true; a window listener, only while open). */
  escape?: boolean
  /**
   * The mode to use for a target, given the one requested (Alt, the switch, a chip's Alt-click). Called wherever the
   * controller decides: a drop on a chip, a chip's click or Enter, a release, and the chip's label.
   * For instance `(t) => (t.kind === 'bridge' ? 'copy' : undefined)`-like rules: return the mode to use. Default: the
   * requested mode.
   */
  modeFor?: (target: TargetLike, requested: TransferMode) => TransferMode
}

export interface HandoffDrag {
  /** The handoff this controller sends with now (null: none yet, or it went away). */
  readonly handoff: HandoffLike | null
  /** The band is open (a drag in progress, or `toggle`). */
  readonly active: boolean
  /** A pointer drag is in progress (not just an open band). */
  readonly dragging: boolean
  /** The pointer, in client px; null when the band was opened without one. */
  readonly point: Point | null
  /** The id of the target under the point, or null. */
  readonly over: string | null
  /** The mode chip (`registerAction`) under the point during a drag, or null; same slop rule as `over`. */
  readonly overAction: TransferMode | null
  /**
   * The point is over a surface that takes the drop itself (`registerSurface`: the pill of `MHandoffBar`, a handle).
   * No screen edge is aimed at from there, even one the surface is docked against.
   */
  readonly onSurface: boolean
  /** What a release sends: `copy` while Alt is held or after `setMode('copy')`. */
  readonly mode: TransferMode
  /** The id of the target a view is on its way to. */
  readonly sending: string | null
  /** Per target: sending, done, failed (cleared when the band closes). */
  readonly states: Readonly<Record<string, TargetState>>
  /** The last send's outcome (kept after the band closes, for the notice). */
  readonly last: HandoffOutcome | null

  /** Opens the band at a pointer position. `mods.alt` means copy. Every input (mouse, touch, a hand later) calls this. */
  start(at: Point, mods?: { alt?: boolean }): void
  move(at: Point, mods?: { alt?: boolean }): void
  /**
   * Releases: sends to the target under the point (`at`, else the last one) in the current mode; none: just closes.
   * Over a mode chip (`registerAction`) it sends nothing: it chooses that chip's mode (`setMode`), the band stays open
   * (no longer dragging) and the result is null.
   */
  end(at?: Point, mods?: { alt?: boolean }): Promise<TransferResultLike | null>
  /** Closes the band and sends nothing; a transfer on its way is cancelled. */
  cancel(): void
  /** The mode a release uses when Alt is not held. It is sticky: closing and reopening the band does not reset it. */
  setMode(mode: TransferMode): void
  /** A mode chip (`copy` or `move`) declares its box (null: it left), beside the target chips. */
  registerAction(mode: TransferMode, el: HTMLElement | null): void
  /** A bar or a handle declares its box (`on` false: it left): the pointer over it is its business, not a screen edge's. */
  registerSurface(el: HTMLElement, on?: boolean): void
  /** A surface (`registerSurface`) is under the point. */
  hitSurface(point: Point): boolean
  /** Opens or closes the band with no drag (a click, a key). */
  toggle(): void
  /** Sends to a target (a chip's click); `mode` overrides the current one for this send. */
  send(target: string, mode?: TransferMode): Promise<TransferResultLike | null>
  /** A chip declares its box (null: it left). */
  register(id: string, el: HTMLElement | null): void
  /** The target under a point, per `opts.hit`. */
  hitTest(point: Point): string | null
  /** The mode chip (`registerAction`) under a point, or null; same slop rule as the target chips. */
  hitAction(point: Point): TransferMode | null
  /** The mode a send to this target uses now: `opts.modeFor` applied to `requested` (default: the current mode). */
  modeOf(target: string, requested?: TransferMode): TransferMode
  /**
   * Switches the handoff the controller talks to (null: none). A drag in progress, or a send on its way, is cancelled
   * (nothing is sent to the old or the new object) and the state goes back to idle. The identity of the controller
   * does not change. `useHandoffDrag` calls it when its source changes.
   */
  setHandoff(handoff: HandoffLike | null | undefined): void
  /** Unsubscribes and closes. `useHandoffDrag` does it with the scope. */
  dispose(): void
}

interface Box { left: number; right: number; top: number; bottom: number; width: number; height: number }
const insideBox = (p: Point, r: Box, slop: number) =>
  r.width > 0 && r.height > 0 && p.x >= r.left - slop && p.x <= r.right + slop && p.y >= r.top - slop && p.y <= r.bottom + slop
/**
 * The part of a chip that shows. In a row that scrolls (a narrow bar with several screens) a chip scrolled out of sight
 * still has a box, which lies under whatever stands beside the row: it must not be what the pointer is over there.
 */
const shownBox = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect()
  const row = el.parentElement
  if (!row || (row.scrollWidth <= row.clientWidth && row.scrollHeight <= row.clientHeight)) return r
  const c = row.getBoundingClientRect()
  const left = Math.max(r.left, c.left), right = Math.min(r.right, c.right), top = Math.max(r.top, c.top), bottom = Math.min(r.bottom, c.bottom)
  return { left, right, top, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

/** The controller every input feeds (a pointer, a touch, later a hand): it holds the state the pieces draw, and sends. */
export function createHandoffDrag(initial: HandoffLike | null | undefined, opts: HandoffDragOptions = {}): HandoffDrag {
  let handoff: HandoffLike | null = initial ?? null
  const shown = shallowRef<HandoffLike | null>(handoff)   // the same, for whatever reads `drag.handoff` reactively
  let epoch = 0                       // one per handoff: a send that was on its way when it changed is dropped
  const slop = opts.slop ?? 6
  const closeDelay = opts.closeDelay ?? 700
  const boxes = new Map<string, HTMLElement>()
  const actionBoxes = new Map<TransferMode, HTMLElement>()
  const surfaces = new Set<HTMLElement>()
  const state = reactive({
    active: false,
    dragging: false,
    point: null as Point | null,
    over: null as string | null,
    overAction: null as TransferMode | null,
    onSurface: false,
    mode: 'move' as TransferMode,
    sending: null as string | null,
    states: {} as Record<string, TargetState>,
    last: null as HandoffOutcome | null,
  })
  let baseMode: TransferMode = 'move'
  let timer: ReturnType<typeof setTimeout> | null = null
  let disposed = false

  const hitTest = (p: Point): string | null => {
    if (opts.hit) return opts.hit(p, boxes)
    for (const [id, el] of boxes) if (insideBox(p, shownBox(el), slop)) return id
    return null
  }
  const hitAction = (p: Point): TransferMode | null => {
    for (const [mode, el] of actionBoxes) if (insideBox(p, shownBox(el), slop)) return mode
    return null
  }
  const hitSurface = (p: Point): boolean => {
    for (const el of surfaces) if (insideBox(p, el.getBoundingClientRect(), 0)) return true
    return false
  }
  const clearTimer = () => { if (timer !== null) { clearTimeout(timer); timer = null } }
  const nameOf = (id: string) => handoff?.targets().find((t) => t.id === id)?.name ?? id
  const modeOf = (id: string, requested?: TransferMode): TransferMode => {
    const asked = requested ?? state.mode
    const target = opts.modeFor ? handoff?.targets().find((t) => t.id === id) : undefined
    return target && opts.modeFor ? opts.modeFor(target, asked) : asked
  }

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') drag.cancel() }
  const listen = (on: boolean) => {
    if (opts.escape === false || typeof window === 'undefined') return
    if (on) window.addEventListener('keydown', onKey)
    else window.removeEventListener('keydown', onKey)
  }
  const open = () => {
    clearTimer()
    if (!state.active) listen(true)
    state.active = true
    for (const id of Object.keys(state.states)) if (state.states[id] !== 'sending') delete state.states[id]
  }
  const close = () => {
    clearTimer()
    if (state.active) listen(false)
    state.active = false
    state.dragging = false
    state.point = null
    state.over = null
    state.overAction = null
    state.onSurface = false
    for (const id of Object.keys(state.states)) if (state.states[id] !== 'sending') delete state.states[id]
  }
  const track = (at: Point, mods?: { alt?: boolean }) => {
    state.point = { x: at.x, y: at.y }
    state.over = hitTest(at)
    state.overAction = hitAction(at)
    state.onSurface = hitSurface(at)
    if (mods && 'alt' in mods) state.mode = mods.alt ? 'copy' : baseMode
  }
  /** A send that came to an end (the result, or the `transfer` event of the same transfer): the chip says it, the band follows. */
  const settle = (id: string, ok: boolean) => {
    if (ok) {
      state.states[id] = 'done'
      if (state.active) {
        clearTimer()
        if (closeDelay <= 0) close()
        else timer = setTimeout(() => { timer = null; if (!state.sending) close() }, closeDelay)
      }
    } else state.states[id] = 'failed'
  }

  let unsubscribe: (() => void) | null = null
  const subscribe = () => {
    if (!handoff) return
    const offs = [
      handoff.on('transfer', (e) => {
        // a note (`mastok/notes`) on its way says nothing about the view: the chips stay as they are
        if (e.role !== 'source' || e.kind === 'note') return
        const id = e.peer.id
        if (e.phase === 'offering') { state.states[id] = 'sending'; state.sending = id }
        else {
          if (state.sending === id) state.sending = null
          if (e.phase === 'done') settle(id, true)
          else if (e.phase === 'failed') settle(id, false)
          else delete state.states[id]
        }
      }),
    ]
    unsubscribe = () => offs.forEach((off) => off())
  }
  subscribe()

  const drag: HandoffDrag = {
    get handoff() { return shown.value },
    get active() { return state.active },
    get dragging() { return state.dragging },
    get point() { return state.point },
    get over() { return state.over },
    get overAction() { return state.overAction },
    get onSurface() { return state.onSurface },
    get mode() { return state.mode },
    get sending() { return state.sending },
    get states() { return state.states },
    get last() { return state.last },

    start(at, mods) {
      if (disposed || !handoff || state.sending) return
      open()
      state.dragging = true
      track(at, { alt: mods?.alt === true })
    },
    move(at, mods) {
      if (!state.active || disposed) return
      track(at, { alt: mods?.alt === true })
    },
    async end(at, mods) {
      if (!state.active || disposed) return null
      // the mode at the release wins: Alt pressed only now makes a copy, Alt let go before makes a move
      if (at) track(at, { alt: mods?.alt === true })
      else if (mods) state.mode = mods.alt === true ? 'copy' : baseMode
      const target = state.over
      const mode = state.mode
      const action = state.overAction
      state.dragging = false
      if (action !== null) {
        // a drop on a mode chip chooses that mode, as a drop on a target chip sends: the band stays open
        state.over = null
        state.overAction = null
        drag.setMode(action)
        return null
      }
      if (target === null) { close(); return null }
      return drag.send(target, mode)
    },
    cancel() {
      if (state.sending) handoff?.cancel?.()
      close()
    },
    setMode(mode) {
      baseMode = mode
      state.mode = mode
    },
    registerAction(mode, el) {
      if (el) actionBoxes.set(mode, el)
      else actionBoxes.delete(mode)
    },
    registerSurface(el, on = true) {
      if (on) surfaces.add(el)
      else surfaces.delete(el)
    },
    hitSurface,
    toggle() {
      if (state.active) { close(); return }
      if (!handoff || disposed) return
      open()
      state.dragging = false
    },
    async send(target, mode) {
      const h = handoff
      if (disposed || !h || state.sending) return null
      const how = modeOf(target, mode)
      const mine = epoch
      clearTimer()
      state.sending = target
      state.states[target] = 'sending'
      let result: TransferResultLike
      try {
        result = await h.send(target, { mode: how })
      } catch (err) {
        result = { ok: false, id: null, reason: 'failed', message: err instanceof Error ? err.message : String(err) }
      }
      if (mine !== epoch) return result            // the handoff changed meanwhile: this answer is not about the new one
      if (state.sending === target) state.sending = null
      state.last = { target, name: nameOf(target), mode: how, result }
      if (result.ok) settle(target, true)
      else if (result.reason === 'cancelled') delete state.states[target]
      else settle(target, false)
      return result
    },
    register(id, el) {
      if (el) boxes.set(id, el)
      else boxes.delete(id)
    },
    hitTest,
    hitAction,
    modeOf,
    setHandoff(next) {
      const to = next ?? null
      if (disposed || to === handoff) return
      if (state.sending) handoff?.cancel?.()
      close()
      unsubscribe?.()
      unsubscribe = null
      epoch++
      state.sending = null
      for (const id of Object.keys(state.states)) delete state.states[id]
      state.last = null
      state.mode = baseMode
      handoff = to
      shown.value = to
      subscribe()
    },
    dispose() {
      if (disposed) return
      disposed = true
      unsubscribe?.()
      unsubscribe = null
      close()
    },
  }
  return drag
}

/**
 * `createHandoffDrag`, disposed with the scope of the calling component. The handoff is a plain object, or a ref or a
 * getter of one (or of null/undefined, for a session that opens later): the controller stays the same object and switches
 * to the new handoff when it changes (`setHandoff`: a drag in progress is cancelled).
 */
export function useHandoffDrag(handoff: MaybeRefOrGetter<HandoffLike | null | undefined>, opts?: HandoffDragOptions): HandoffDrag {
  const drag = createHandoffDrag(toValue(handoff), opts)
  if (isRef(handoff) || typeof handoff === 'function') {
    const stop = watch(() => toValue(handoff), (h) => drag.setHandoff(h), { flush: 'sync' })
    const dispose = drag.dispose
    drag.dispose = () => { stop(); dispose() }
  }
  if (getCurrentScope()) onScopeDispose(() => drag.dispose())
  return drag
}

/**
 * Feeds the controller with the `<item>:drag` stream of a layout item that has `drag: true` (the handle is a layout item):
 * `start`, `move`, `end` (`cancelled` closes without sending). `mods.alt` means copy. Returns the unsubscribe.
 */
export function bindLayoutDrag(layout: LayoutLike, itemId: string, drag: HandoffDrag): () => void {
  let stream: string | number | undefined | null = null   // the id of the stream being followed (null: none)
  return layout.on(`${itemId}:drag`, (e: LayoutDragEventLike) => {
    const phase = e.phase
    if (phase === 'start') {
      if (!e.at) return false
      stream = e.id
      drag.start(e.at, e.mods)
      return true
    }
    if (stream === null || e.id !== stream) return true
    if (phase === 'move') { if (e.at) drag.move(e.at, e.mods) }
    else if (phase === 'end') {
      stream = null
      if (e.cancelled) drag.cancel()
      else void drag.end(e.at, e.mods)
    }
    return true
  })
}

const dragKey: InjectionKey<HandoffDrag> = Symbol('mastok.handoff.drag')

/** Shares a controller with the components below the calling one (`MHandoff` does it). */
export function provideHandoffDrag(drag: HandoffDrag): HandoffDrag {
  provide(dragKey, drag)
  return drag
}

/** The controller provided above, or null. */
export const injectHandoffDrag = (): HandoffDrag | null => inject(dragKey, null)

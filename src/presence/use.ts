import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { CursorLike, ParticipantLike, PresenceLike, PresenceRole } from './types'

export interface UsePresence {
  /** Everyone, self first. A new array whenever something other than a cursor changed. */
  participants: ShallowRef<readonly ParticipantLike[]>
  self: ComputedRef<ParticipantLike | null>
  others: ComputedRef<ParticipantLike[]>
  /** The participant I follow, or null. */
  following: ComputedRef<ParticipantLike | null>
  /** Those who follow me. */
  followers: ComputedRef<ParticipantLike[]>
  /** My role (`observer` while there is no presence). */
  role: ComputedRef<PresenceRole>
}

/**
 * The people of a presence as reactive state, unsubscribed with the scope (or when the presence changes). Cursors are not in
 * it: they move too often. `MPresenceCursors` listens to the `cursor` event itself.
 */
export function usePresence(presence: MaybeRefOrGetter<PresenceLike | null | undefined>): UsePresence {
  const participants = shallowRef<readonly ParticipantLike[]>([])
  const me = shallowRef<ParticipantLike | null>(null)

  const stop = watch(
    () => toValue(presence),
    (p, _old, onCleanup) => {
      if (!p) { participants.value = []; me.value = null; return }
      // A fresh array each time: the library keeps the same one while only cursors move.
      const sync = () => { me.value = p.self; participants.value = [...p.participants()] }
      sync()
      const offs = [
        p.on('participants', sync),
        p.on('follow', sync),
        p.on('role', sync),
      ]
      onCleanup(() => offs.forEach((off) => off()))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)

  const self = computed(() => me.value)
  const others = computed(() => participants.value.filter((p) => p.id !== me.value?.id))
  const following = computed(() => {
    const id = me.value?.following
    return id ? (participants.value.find((p) => p.id === id) ?? null) : null
  })
  const followers = computed(() => (me.value ? others.value.filter((p) => p.following === me.value!.id) : []))
  const role = computed<PresenceRole>(() => me.value?.role ?? 'observer')
  return { participants, self, others, following, followers, role }
}

export interface PresencePointerOptions {
  /** Only used for the cursors of this view (`cursor.space`), unless `map` returns a `space` for the event. */
  space?: MaybeRefOrGetter<string | undefined>
  /**
   * Turns a pointer event into the published position (default: 0..1 of the element's box). `z` makes it a point in space
   * (published only when it is a finite number); a `space` returned here wins over `opts.space` for that event. null
   * publishes nothing (see `hideOnNull`).
   */
  map?: (e: PointerEvent, box: DOMRect) => { x: number; y: number; z?: number; space?: string } | null
  /**
   * When `map` returns null (in a 3D view: the pointer is over nothing), hide my cursor, once: `presence.cursor(null)` is sent
   * if a cursor is shown, and not again while the nulls go on. Default false: a null publishes nothing and the last cursor stays.
   */
  hideOnNull?: boolean
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * Publishes MY pointer from an element: `presence.cursor({ x, y, down, space })`, in 0..1 of the element's box (or through
 * `opts.map`, which may give a `z` and a `space` too); `presence.cursor(null)` when the pointer leaves, is cancelled, or the page
 * is hidden (and, with `opts.hideOnNull`, when `map` gives null while a cursor is shown). A touch counts only while it touches. Cleans up with the scope; returns the stop function.
 */
export function usePresencePointer(
  presence: MaybeRefOrGetter<PresenceLike | null | undefined>,
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  opts: PresencePointerOptions = {},
): () => void {
  /** True while the cursor I published last is not a hide: lets `hideOnNull` send one `null`, not one per event. */
  let visible = false
  const publish = (e: PointerEvent, down: boolean) => {
    const p = toValue(presence)
    const el = toValue(target)
    if (!p || !el) return
    const box = el.getBoundingClientRect()
    let pos: { x: number; y: number; z?: number; space?: string } | null
    if (opts.map) pos = opts.map(e, box)
    else if (box.width > 0 && box.height > 0) pos = { x: clamp01((e.clientX - box.left) / box.width), y: clamp01((e.clientY - box.top) / box.height) }
    else pos = null
    if (!pos) {
      if (opts.hideOnNull && visible) { visible = false; p.cursor(null) }
      return
    }
    const space = pos.space !== undefined ? pos.space : toValue(opts.space)
    const c: CursorLike = { x: pos.x, y: pos.y, down }
    if (typeof pos.z === 'number' && Number.isFinite(pos.z)) c.z = pos.z
    if (space !== undefined) c.space = space
    visible = true
    p.cursor(c)
  }
  const hide = () => { visible = false; toValue(presence)?.cursor(null) }

  let pressed = false
  const onMove = (e: Event) => {
    const pe = e as PointerEvent
    if (pe.pointerType === 'touch' && !pressed) return
    publish(pe, pressed)
  }
  const onDown = (e: Event) => { pressed = true; publish(e as PointerEvent, true) }
  const onUp = (e: Event) => {
    const pe = e as PointerEvent
    pressed = false
    if (pe.pointerType === 'touch') hide()
    else publish(pe, false)
  }
  const onLeave = () => { pressed = false; hide() }
  const onVisibility = () => { if (document.visibilityState === 'hidden') { pressed = false; hide() } }

  const stop = watch(
    () => toValue(target),
    (el, _old, onCleanup) => {
      if (!el) return
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerdown', onDown)
      el.addEventListener('pointerup', onUp)
      el.addEventListener('pointerleave', onLeave)
      el.addEventListener('pointercancel', onLeave)
      document.addEventListener('visibilitychange', onVisibility)
      onCleanup(() => {
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerdown', onDown)
        el.removeEventListener('pointerup', onUp)
        el.removeEventListener('pointerleave', onLeave)
        el.removeEventListener('pointercancel', onLeave)
        document.removeEventListener('visibilitychange', onVisibility)
      })
    },
    { immediate: true, flush: 'post' },
  )
  if (getCurrentScope()) onScopeDispose(stop)
  return stop
}

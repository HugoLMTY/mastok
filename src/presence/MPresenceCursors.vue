<!--
  MPresenceCursors — the other participants' pointers on a shared view: an arrow (Lucide `mouse-pointer-2`) in the
  participant's colour and a name label (`participantLabel`) in black or white, whichever reads better on that colour.

  It is an overlay: absolutely positioned over the nearest positioned ancestor (`inset: 0`), `pointer-events: none`,
  `aria-hidden`. Positions are written straight to the elements from the `cursor` event (one `transform` per frame at most);
  the list only re-renders when someone appears, leaves, or changes name (or `user`) or colour. A short CSS transition (80 ms, about one
  step of the library's 20 Hz) smooths the moves; none under `prefers-reduced-motion`. A cursor fades in and out.

  `map` receives the whole cursor as it was published (`x`, `y`, `z`, `space`, `down`) and the box in CSS px. For a point in
  space it is the receiver's own projection: every screen then points at the same place of the model, whatever its camera shows.
  Returning null (or a non-finite number) hides that cursor: a point behind the camera, off screen. Returning `{ x, y, dim: true }`
  keeps it at its place but dimmed (`data-dim` on the element): the arrow at about 55 % and drawn empty with a dashed outline, the
  label at about 70 % on a pale opaque ground of the person's colour, dark text, dashed border; a 150 ms transition, none under
  reduced motion. Cursors are filtered by `space` and by its sub-spaces (`space + '/…'`).

  `refresh()` (exposed) places every shown cursor again with the current `map`, for when the projection changed without any
  cursor message (a camera move): call it on every frame of the view. It is cheap: nothing is called when no cursor was
  received, the list is not re-rendered unless a cursor appears or hides, and it measures nothing (the box is kept by a
  ResizeObserver). A refresh never glides: the moves between two messages are eased by the 80 ms transition, but a refresh
  puts the cursor AT its newly projected place at once, and cuts a glide still running (`data-jump` on the element drops the
  transform transition until a frame passes with no refresh), so a camera orbit leaves no cursor behind. A cursor that `map`
  gives null for hides, and shows again where the projection puts it, without gliding in from its old place. A change of the
  `map` or `space` prop is treated the same way.

  Near the right or bottom edge of the overlay, a label (or bubble) that would pass it goes to the left of the arrow, or above
  it: `data-side="left"` and `data-above` on the `.mp-cursor`. Its size is measured once per name or message change, not at each
  move; the change of side glides (150 ms, none under reduced motion). The arrow never moves: its tip is at the cursor's point.

  Cursor chat: with `chat` (a gesture-os cursor chat, read through `CursorChatLike`), a participant who has a message gets a bubble
  in their colour (readable ink) instead of the plain label: the name small, the text under it (max 240 px wide, 4 lines), a
  blinking caret while it is being typed (none under reduced motion). The bubble keeps the label's place. The messages live in
  their own shallowRef, replaced on each `message` event and read by a small child (`MPresenceTag`) per cursor, so a text
  change re-renders that child only, never the cursor list nor the position code. A message whose cursor is not drawn is not
  drawn. Mine is `MCursorChat`'s.

  Props   presence (anything shaped like a gesture-os/presence instance)
          chat (a cursor chat, or null)
          map (`(cursor, { width, height }) => { x, y } | null`; default `x * width`, `y * height`; null hides)
          space (only the cursors of that `space` or of a sub-space `space/…`, or without one)
          hideAfter (ms: a cursor that has not moved fades out, unless it carries a chat message; 0, the default, keeps it)
  Method  refresh() — see above
  Slot    cursor ({ participant }) — over the arrow and label of one cursor
-->
<template>
  <div ref="root" class="mp-cursors" aria-hidden="true">
    <TransitionGroup name="mp-cursor">
      <div
        v-for="p in drawn"
        :key="p.id"
        :ref="(el) => setEl(p.id, el as HTMLElement | null)"
        class="mp-cursor"
        v-bind="{ 'data-participant': p.id }"
        :style="{ '--mp-color': p.color, '--mp-ink': readableInk(p.color) }"
      >
        <slot name="cursor" :participant="p">
          <MPresenceIcon class="mp-cursor__arrow" name="mouse-pointer-2" :size="20" fill="currentColor" :stroke-width="1.5" />
          <MPresenceTag :id="p.id" :name="participantLabel(p)" :read="chat ? readMessage : null" @change="remeasure(p.id)" />
        </slot>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { readableInk } from './color'
import { MPresenceIcon } from './icon'
import MPresenceTag from './MPresenceTag.vue'
import { participantLabel } from './label'
import { spaceMatches } from './space'
import type { ChatMessageLike, CursorChatLike, CursorLike, CursorMap, CursorSpot, ParticipantLike, PresenceLike } from './types'
import { usePresence } from './use'

const props = withDefaults(defineProps<{ presence?: PresenceLike | null; map?: CursorMap; space?: string; hideAfter?: number; chat?: CursorChatLike | null }>(), {
  presence: null,
  chat: null,
  hideAfter: 0,
})

defineSlots<{ cursor?(props: { participant: ParticipantLike }): unknown }>()
defineExpose({ refresh })

const root = shallowRef<HTMLElement | null>(null)
const { others } = usePresence(() => props.presence)

/** The last cursor of each participant, applied or not. Plain data: nothing here is reactive. */
const latest = new Map<string, CursorLike>()
const els = new Map<string, HTMLElement>()
/** The measured size of each cursor's label or bubble (dropped when it is redrawn), and the ones already put on a side. */
const sizes = new Map<string, { width: number; height: number }>()
const sided = new WeakSet<HTMLElement>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const pending = new Set<string>()
/** Cursors faded out by `hideAfter`: they come back with their next move. */
const idle = new Set<string>()
/** The ids that are drawn now (changes only when a cursor appears, leaves or is hidden). */
const shown = shallowRef<ReadonlySet<string>>(new Set())
let box = { width: 0, height: 0 }
let frame: { cancel: () => void } | null = null
let ro: ResizeObserver | null = null
/** Elements carrying `data-jump`, and whether a refresh happened since the last frame check. */
const jumping = new Set<string>()
let jumpDirty = false
let jumpFrame: { cancel: () => void } | null = null

/** Everyone's cursor messages. Its own ref, replaced on each `message` event, read only by the tags: the list never re-renders for a text. */
const messages = shallowRef<ReadonlyMap<string, ChatMessageLike>>(new Map())

const readMessage = (id: string) => messages.value.get(id)

const drawn = computed(() => others.value.filter((p) => shown.value.has(p.id)))

function measure() {
  const el = root.value
  if (el) box = { width: el.clientWidth, height: el.clientHeight }
}

const defaultMap: CursorMap = (c, b) => ({ x: c.x * b.width, y: c.y * b.height })
const place = (c: CursorLike) => (props.map ?? defaultMap)(c, box)
const accepts = (c: CursorLike) => spaceMatches(props.space, c.space)

function setShown(id: string, on: boolean) {
  if (shown.value.has(id) === on) return
  const next = new Set(shown.value)
  if (on) next.add(id)
  else next.delete(id)
  shown.value = next
}

function schedule() {
  if (frame) return
  if (typeof requestAnimationFrame === 'function') {
    const h = requestAnimationFrame(() => { frame = null; flush() })
    frame = { cancel: () => cancelAnimationFrame(h) }
  } else {
    const h = setTimeout(() => { frame = null; flush() }, 16)
    frame = { cancel: () => clearTimeout(h) }
  }
}

/** Writes the pending positions: the only per-move work, one `transform` per element per frame. */
function flush() {
  if (box.width === 0 && box.height === 0) measure()
  for (const id of pending) apply(id)
  pending.clear()
}

/** Where the label hangs from the point (the CSS below): `left` and `top` of `.mp-cursor__label` and `.mp-bubble`. */
const TAG_LEFT = 14
const TAG_TOP = 18

function remeasure(id: string) {
  sizes.delete(id)
  if (!els.has(id)) return // `setEl` measures it
  pending.add(id)
  schedule()
}

/** Puts the label on the side of the arrow where it stays inside the overlay. */
function side(id: string, el: HTMLElement, at: CursorSpot) {
  let size = sizes.get(id)
  let fresh: HTMLElement | null = null
  if (!size) {
    const tag = el.querySelector<HTMLElement>('.mp-bubble:not(.mp-tag-leave-active), .mp-cursor__label:not(.mp-tag-leave-active)')
    if (!tag) return
    // A label placed for the first time must not glide from the default side. Set before measuring: that reads the style.
    if (!sided.has(tag)) { fresh = tag; el.toggleAttribute('data-still', true) }
    size = { width: tag.offsetWidth, height: tag.offsetHeight }
    if (size.width) sizes.set(id, size)
  }
  const left = box.width > 0 && at.x + TAG_LEFT + size.width > box.width
  const above = box.height > 0 && at.y + TAG_TOP + size.height > box.height
  if (left) el.setAttribute('data-side', 'left')
  else el.removeAttribute('data-side')
  el.toggleAttribute('data-above', above)
  if (fresh) {
    void fresh.offsetWidth // take the side in before transitions come back
    el.removeAttribute('data-still')
    sided.add(fresh)
  }
}

const usable = (at: CursorSpot | null): at is CursorSpot => !!at && Number.isFinite(at.x) && Number.isFinite(at.y)

function apply(id: string, known?: CursorSpot | null, jump = false) {
  const el = els.get(id)
  const c = latest.get(id)
  if (!el || !c) return
  const at = known ?? place(c)
  if (!usable(at)) return
  if (jump) { el.toggleAttribute('data-jump', true); jumping.add(id); armJump() }
  el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`
  el.toggleAttribute('data-down', !!c.down)
  el.toggleAttribute('data-dim', at.dim === true)
  side(id, el, at)
}

/** Drops `data-jump` once a whole frame went by without a refresh (so the next ordinary move glides again). */
function armJump() {
  jumpDirty = true
  if (jumpFrame) return
  const step = () => {
    jumpFrame = null
    if (jumpDirty) { jumpDirty = false; arm(step); return }
    for (const id of jumping) els.get(id)?.removeAttribute('data-jump')
    jumping.clear()
  }
  const arm = (fn: () => void) => {
    if (typeof requestAnimationFrame === 'function') {
      const h = requestAnimationFrame(fn)
      jumpFrame = { cancel: () => cancelAnimationFrame(h) }
    } else {
      const h = setTimeout(fn, 16)
      jumpFrame = { cancel: () => clearTimeout(h) }
    }
  }
  arm(step)
}

function setEl(id: string, el: HTMLElement | null) {
  if (!el) { els.delete(id); sizes.delete(id); return }
  if (els.get(id) === el) return
  sizes.delete(id)
  els.set(id, el)
  if (box.width === 0 && box.height === 0) measure()
  apply(id)
}

function armHide(id: string) {
  const t = timers.get(id)
  if (t !== undefined) clearTimeout(t)
  timers.delete(id)
  // A cursor that carries a message stays while the message lasts (someone typing does not move their pointer).
  if (props.hideAfter > 0 && !messages.value.has(id)) timers.set(id, setTimeout(() => { timers.delete(id); idle.add(id); setShown(id, false) }, props.hideAfter))
}

/** A message came or went: a cursor faded out by `hideAfter` comes back for it, and fades again once it is gone. */
function onMessage(id: string, has: boolean) {
  if (!latest.has(id)) return
  if (has && idle.has(id)) {
    idle.delete(id)
    const c = latest.get(id)!
    const at = accepts(c) ? place(c) : null
    if (!usable(at)) return
    setShown(id, true)
    if (els.has(id)) apply(id, at, true)
    else { pending.add(id); schedule() }
  }
  if (shown.value.has(id)) armHide(id)
}

function forget(id: string) {
  latest.delete(id)
  pending.delete(id)
  idle.delete(id)
  const t = timers.get(id)
  if (t !== undefined) clearTimeout(t)
  timers.delete(id)
  setShown(id, false)
}

/** A cursor arrived (or was found): remember it, show it when the filters allow, queue its position. */
function ingest(id: string, c: CursorLike | null) {
  if (!c) { forget(id); return }
  latest.set(id, c)
  idle.delete(id)
  if (!accepts(c) || !place(c)) { setShown(id, false); return }
  setShown(id, true)
  armHide(id)
  // A cursor that is not drawn yet is placed by `setEl` as soon as its element exists.
  pending.add(id)
  schedule()
}

/**
 * Decides again for everyone with the current `map` and `space`, and puts each shown cursor at its place at once (no glide).
 * Used by `refresh()` and when the `map` or `space` prop changes.
 */
function replaceAll() {
  if (latest.size === 0) return
  if (box.width === 0 && box.height === 0) measure()
  for (const [id, c] of latest) {
    const at = !idle.has(id) && accepts(c) ? place(c) : null
    if (!usable(at)) { setShown(id, false); continue }
    if (!shown.value.has(id)) { setShown(id, true); armHide(id) }
    // Not drawn yet: `setEl` places it when its element exists, which is not a glide either.
    if (els.has(id)) { pending.delete(id); apply(id, at, true) }
    else pending.add(id)
  }
  if (pending.size) schedule()
}

/** Places every shown cursor again with the current `map` (the projection changed). See the header. */
function refresh() {
  replaceAll()
}

watch(
  () => props.presence,
  (p, _old, onCleanup) => {
    for (const id of [...latest.keys()]) forget(id)
    if (!p) return
    const off = p.on('cursor', (e) => {
      if (e.id === p.self.id) return
      ingest(e.id, e.cursor)
    })
    onCleanup(off)
  },
  { immediate: true, flush: 'sync' },
)

// Everyone who is there, and who left: the cursors of the people present at the start, and no cursor for a person gone.
watch(
  others,
  (list) => {
    const ids = new Set(list.map((p) => p.id))
    for (const id of [...latest.keys()]) if (!ids.has(id)) forget(id)
    for (const p of list) if (!latest.has(p.id) && p.cursor) ingest(p.id, p.cursor)
  },
  { immediate: true, flush: 'sync' },
)

watch(
  () => props.chat,
  (c, _old, onCleanup) => {
    messages.value = c ? new Map(c.messages()) : new Map()
    if (!c) return
    const off = c.on('message', (e) => {
      messages.value = new Map(c.messages())
      onMessage(e.id, !!e.message && e.message.text !== '')
    })
    onCleanup(off)
  },
  { immediate: true, flush: 'sync' },
)

watch(() => [props.space, props.map] as const, replaceAll)
watch(
  () => props.hideAfter,
  (n) => {
    if (n > 0) for (const id of shown.value) armHide(id)
    else { for (const t of timers.values()) clearTimeout(t); timers.clear() }
  },
)

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    ro = new ResizeObserver(() => { measure(); for (const id of latest.keys()) pending.add(id); schedule() })
    ro.observe(root.value)
  }
  replaceAll()
})

onScopeDispose(() => {
  frame?.cancel()
  jumpFrame?.cancel()
  ro?.disconnect()
  for (const t of timers.values()) clearTimeout(t)
  timers.clear()
})
</script>

<style>
.mp-cursors {
  position: absolute;
  inset: 0;
  z-index: var(--mp-z, 30);
  overflow: hidden;
  pointer-events: none;
}
.mp-cursor {
  position: absolute;
  top: 0;
  left: 0;
  color: var(--mp-color, #3d6be5);
  pointer-events: none;
  will-change: transform;
  transition: transform var(--mp-glide, 80ms) linear, opacity 0.2s ease;
}
/* A refresh puts the cursor at its new place at once: no transform transition while the attribute is there. */
.mp-cursor[data-jump] {
  transition: opacity 0.2s ease;
}
/*
 * The painted tip of `mouse-pointer-2` is at (2.77, 2.77) of its 24 box: the rounded corner of the path reaches 3.30, and half
 * the 1.5 stroke goes 0.53 further. 11.55 % of the box, whatever its size, puts it on the point; a press shrinks around it.
 */
.mp-cursor__arrow {
  display: block;
  filter: drop-shadow(0 1px 1.5px rgb(0 0 0 / 35%));
  translate: -11.55% -11.55%;
  transform-origin: 11.55% 11.55%;
  transition: transform 0.12s ease, opacity 150ms ease;
}
.mp-cursor__arrow path {
  transition: fill 150ms ease;
}
.mp-cursor__label {
  position: absolute;
  top: 18px;
  left: 14px;
  max-width: 160px;
  padding: 1px 7px;
  overflow: hidden;
  border-radius: 10px;
  background: var(--mp-color, #3d6be5);
  box-shadow: 0 1px 4px rgb(0 0 0 / 25%);
  color: var(--mp-ink, #fff);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px dashed transparent;
  transition: opacity 150ms ease, background-color 150ms ease, color 150ms ease, border-color 150ms ease, translate 150ms ease;
}
/* Dimmed: the arrow is drawn empty with a dashed outline, the label is a pale opaque ground of the person's colour. */
.mp-cursor[data-dim] .mp-cursor__arrow {
  opacity: 0.55;
}
.mp-cursor[data-dim] .mp-cursor__arrow path {
  fill: none;
  stroke-dasharray: 3 2.5;
}
.mp-cursor[data-dim] .mp-cursor__label,
.mp-cursor[data-dim] .mp-bubble {
  border-color: var(--mp-color, #3d6be5);
  background: color-mix(in srgb, var(--mp-color, #3d6be5) 22%, var(--card, #fff));
  color: var(--foreground, #18181b);
  opacity: 0.7;
}
.mp-cursor[data-down] .mp-cursor__arrow {
  transform: scale(0.82);
}
.mp-cursor[data-down] .mp-cursor__label {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--mp-color, #3d6be5) 35%, transparent), 0 1px 4px rgb(0 0 0 / 25%);
}
.mp-cursor-enter-active,
.mp-cursor-leave-active {
  transition: transform var(--mp-glide, 80ms) linear, opacity 0.2s ease;
}
.mp-cursor-enter-from,
.mp-cursor-leave-to {
  opacity: 0;
}
.mp-cursor__label,
.mp-bubble {
  transform-origin: 0 0;
}
.mp-bubble {
  position: absolute;
  top: 18px;
  left: 14px;
  display: block;
  width: max-content;
  max-width: 240px;
  padding: 3px 9px 4px;
  border: 1px dashed transparent;
  border-radius: 12px;
  transition: opacity 150ms ease, background-color 150ms ease, color 150ms ease, border-color 150ms ease, translate 150ms ease;
  background: var(--mp-color, #3d6be5);
  box-shadow: 0 1px 4px rgb(0 0 0 / 25%);
  color: var(--mp-ink, #fff);
  font-size: 13px;
  line-height: 1.4;
}
/* No room to the right of the point, or under it: the other side of the arrow. `left` is 14px, `top` 18px. */
.mp-cursor[data-side='left'] :is(.mp-cursor__label, .mp-bubble) {
  translate: calc(-100% - 20px) 0;
}
.mp-cursor[data-above] :is(.mp-cursor__label, .mp-bubble) {
  translate: 0 calc(-100% - 22px);
}
.mp-cursor[data-side='left'][data-above] :is(.mp-cursor__label, .mp-bubble) {
  translate: calc(-100% - 20px) calc(-100% - 22px);
}
.mp-cursor[data-still] :is(.mp-cursor__label, .mp-bubble) {
  transition: none;
}
.mp-bubble__name {
  display: block;
  overflow: hidden;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.4;
  opacity: 0.8;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mp-bubble__text {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  white-space: pre-wrap;
}
.mp-bubble__caret {
  display: inline-block;
  width: 1.5px;
  height: 1em;
  margin-left: 1px;
  background: currentColor;
  vertical-align: text-bottom;
  animation: mp-caret 1s steps(1) infinite;
}
@keyframes mp-caret {
  50% {
    opacity: 0;
  }
}
.mp-tag-enter-active,
.mp-tag-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}
.mp-tag-leave-active {
  pointer-events: none;
}
.mp-tag-enter-from,
.mp-tag-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
@media (prefers-reduced-motion: reduce) {
  .mp-bubble__caret {
    animation: none;
  }
  .mp-tag-enter-active,
  .mp-tag-leave-active {
    transition: opacity 0.1s linear;
  }
  .mp-tag-enter-from,
  .mp-tag-leave-to {
    transform: none;
  }
  .mp-cursor,
  .mp-cursor-enter-active,
  .mp-cursor-leave-active {
    transition: opacity 0.1s linear;
  }
  .mp-cursor__arrow,
  .mp-cursor__arrow path,
  .mp-cursor__label,
  .mp-bubble {
    transition: none;
  }
  .mp-cursor[data-down] .mp-cursor__arrow {
    transform: none;
  }
}
</style>

<!--
  MPresencePings — the pings of a shared view. A participant presses a key (`!` by default), middle-clicks or ⌘-clicks with the pointer
  over the view, and that point is marked for a few seconds on everyone's screen: a dot in the author's colour with rings
  that pulse out of it and the author's label (`participantLabel`) beside it. Clicking the mark emits `pick`: the app centres
  its view on `ping.at` (Mastok does no camera work). A ping whose point is off screen, or behind the camera, is a small
  clickable chip in a tray at the bottom (or top) of the view instead; at most the 3 newest.

  It is an overlay like `MPresenceCursors`: absolutely positioned over the nearest positioned ancestor (`inset: 0`),
  `pointer-events: none`; only the marks and chips take the pointer (a hit area of 44 px at least), and they stop
  `pointerdown` / `mousedown` so the view under them starts no drag or selection. The projection is the cursors' (`map`,
  `space`, the box kept by a ResizeObserver). Positions are written straight to the elements; the list only re-renders when a
  ping appears or goes, or moves between the view and the tray. `refresh()` projects everything again (call it on every
  camera frame); nothing glides. A ping of an author `presence` does not know is not drawn. Mine is drawn too.

  The pulsing rings take no pointer (they grow past the 44 px hit area); the label sits above the dot, clear of the author's
  cursor label (below and to the right of the point).

  Triggers: a `keydown` on `window` (capture) when `shortcut` is a string, with the pointer over the view
  (`presence.self.cursor` is not null), no Ctrl / Meta / Alt (Shift is allowed: `!` needs it on a QWERTY), not repeated, not
  composing, not from an editable target. A middle click (`middleClick`) that starts inside the parent element and ends
  within 6 px of where it started; a longer middle drag stays the app's. A ⌘ + click (`modClick`; Ctrl + click off Apple
  devices, where Ctrl + click is the context menu), no other modifier, that starts with the pointer over the view (inside
  the parent element and `presence.self.cursor` not null), not on a mark, a chip, a control or an editable target, and ends
  within 6 px and 300 ms: the press is left to the app (a ⌘ + drag or a long ⌘ press stays the app's), and the `pointerup`
  and `click` that end a ⌘ + click that pinged come with `defaultPrevented`, which an app that selects on them should read
  to do nothing (a capture listener on `window` added before this one sees the `pointerup` unmarked: read it after the event). All three call `pings.ping()` (gesture-os refuses a role that may not ping, and a ping that follows another
  too soon).

  A mark fades out over the last 600 ms of its life. Under `prefers-reduced-motion` there is no pulse (a steady ring) and the
  chips only fade.

  Props   presence  pings (a pings object, `createPings({ presence })`, read through `PingsLike`, or null)
          map (`(cursor, { width, height }) => { x, y } | null`; default `x * width`, `y * height`; null = off screen)
          space (only the pings of that `space`, or without one)
          placement ('bottom' | 'top', where the tray goes, default 'bottom')
          shortcut (default '!', false for none)  middleClick (default true)  modClick (⌘ + click, default true)  disabled  texts
  Event   pick (ping) — a mark or a chip was clicked
  Method  refresh() — see above
          ping(at?) — `pings.ping(at)` and its result; null when disabled
-->
<template>
  <div ref="root" class="mp-pings" :class="`mp-pings--${placement}`">
    <template v-for="pg in marks" :key="pg.id">
      <button
        :ref="(el) => setEl(pg.id, el as HTMLElement | null)"
        type="button"
        class="mp-ping"
        :style="markStyle(pg)"
        :aria-label="label(pg)"
        v-bind="{ 'data-ping': pg.id, 'data-gos-no-drag': '', 'data-gos-no-air': '' }"
        @pointerdown.stop
        @mousedown.stop
        @click="emit('pick', pg)"
      >
        <span class="mp-ping__ring" />
        <span class="mp-ping__dot" />
        <span class="mp-ping__tag">{{ nameOf(pg) }}</span>
      </button>
    </template>
    <TransitionGroup name="mp-ping-chip" tag="div" class="mp-ping-tray">
      <button
        v-for="pg in chips"
        :key="pg.id"
        type="button"
        class="mp-ping-chip"
        :style="{ '--mp-color': colorOf(pg) }"
        :aria-label="label(pg)"
        v-bind="{ 'data-ping-chip': pg.id, 'data-gos-no-drag': '', 'data-gos-no-air': '' }"
        @pointerdown.stop
        @mousedown.stop
        @click="emit('pick', pg)"
      >
        <span class="mp-ping-chip__dot" />
        <MPresenceIcon name="locate-fixed" :size="16" />
        <span class="mp-ping-chip__text">{{ fill(t.pingOffscreen, { name: nameOf(pg) }) }}</span>
      </button>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { readableInk } from './color'
import { MPresenceIcon } from './icon'
import { participantLabel } from './label'
import { spaceMatches } from './space'
import { fill, useMPresenceTexts, type MPresenceTexts } from './texts'
import type { CursorMap, CursorSpot, PingLike, PingPointLike, PingsLike, PresenceLike } from './types'

const MAX_CHIPS = 3
const FADE_MS = 600
const CLICK_SLOP = 6
/** A ⌘ press held longer is the app's (a long press: gesture-os's default `holdMs`). */
const CLICK_MS = 300

const props = withDefaults(defineProps<{
  presence?: PresenceLike | null
  pings?: PingsLike | null
  map?: CursorMap
  space?: string
  placement?: 'bottom' | 'top'
  shortcut?: string | false
  middleClick?: boolean
  modClick?: boolean
  disabled?: boolean
  texts?: Partial<MPresenceTexts>
}>(), { presence: null, pings: null, placement: 'bottom', shortcut: '!', middleClick: true, modClick: true, disabled: false })

const emit = defineEmits<{ pick: [ping: PingLike] }>()
defineExpose({ refresh, ping })

const t = useMPresenceTexts(() => props.texts)
const root = shallowRef<HTMLElement | null>(null)
const list = shallowRef<readonly PingLike[]>([])
/** Bumped when the participants change: a name or a colour may have changed, an author may have come. */
const people = shallowRef(0)
/** The ids drawn as a mark on the view (the others, whose author is known, are chips). Replaced only when it changes. */
const onScreen = shallowRef<ReadonlySet<string>>(new Set())
const els = new Map<string, HTMLElement>()
let box = { width: 0, height: 0 }
let ro: ResizeObserver | null = null
let host: HTMLElement | null = null

const known = (pg: PingLike) => !!props.presence?.get(pg.from)
const shown = computed(() => { void people.value; return list.value.filter(known) })
const marks = computed(() => shown.value.filter((p) => onScreen.value.has(p.id)))
const chips = computed(() => shown.value.filter((p) => !onScreen.value.has(p.id)).slice(-MAX_CHIPS))

const colorOf = (pg: PingLike) => props.presence?.get(pg.from)?.color ?? '#3d6be5'
const nameOf = (pg: PingLike) => { const p = props.presence?.get(pg.from); return p ? participantLabel(p) : '' }
const label = (pg: PingLike) => fill(t.value.pingLabel, { name: nameOf(pg) })
const markStyle = (pg: PingLike) => {
  const c = colorOf(pg)
  return { '--mp-color': c, '--mp-ink': readableInk(c) }
}
/**
 * When the fade-out starts, as an animation delay counted from NOW: written once on each new mark element (its animation
 * starts when it is created), never in the render, where a later re-render would shorten the delay of a running animation.
 */
const outDelay = (pg: PingLike) => `${Math.round(pg.until - FADE_MS - Date.now())}ms`

function measure() {
  const el = root.value
  if (el) box = { width: el.clientWidth, height: el.clientHeight }
}

const defaultMap: CursorMap = (c, b) => ({ x: c.x * b.width, y: c.y * b.height })
/** Where a ping is in the box, or null: filtered by `space`, not projected, not finite, or outside the box. */
function project(pg: PingLike): CursorSpot | null {
  const at = pg.at
  if (!spaceMatches(props.space, at.space)) return null
  const r = (props.map ?? defaultMap)(at, box)
  if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y)) return null
  if (r.x < 0 || r.y < 0 || r.x > box.width || r.y > box.height) return null
  return r
}

function put(id: string, at: CursorSpot) {
  const el = els.get(id)
  if (!el) return
  el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`
  el.toggleAttribute('data-dim', at.dim === true)
}

/** Decides again, for every ping, mark or chip; writes the marks' positions. Re-renders only when someone moves between the two. */
function sync() {
  if (box.width === 0 && box.height === 0) measure()
  const next = new Set<string>()
  for (const pg of list.value) {
    const at = project(pg)
    if (!at) continue
    next.add(pg.id)
    put(pg.id, at)
  }
  const cur = onScreen.value
  if (next.size !== cur.size || [...next].some((id) => !cur.has(id))) onScreen.value = next
}

function setEl(id: string, el: HTMLElement | null) {
  if (!el) { els.delete(id); return }
  if (els.get(id) === el) return
  els.set(id, el)
  const pg = list.value.find((p) => p.id === id)
  if (pg) el.style.setProperty('--mp-out-delay', outDelay(pg))
  const at = pg && project(pg)
  if (at) put(id, at)
}

function refresh() {
  if (list.value.length) sync()
}

function ping(at?: PingPointLike): PingLike | null {
  if (props.disabled || !props.pings) return null
  return props.pings.ping(at)
}

function take(pings: PingsLike) {
  list.value = [...pings.list()]
  sync()
}

watch(
  () => props.pings,
  (p, _old, onCleanup) => {
    list.value = []
    onScreen.value = new Set()
    if (!p) return
    take(p)
    const a = p.on('ping', () => take(p))
    const b = p.on('gone', () => take(p))
    onCleanup(() => { a(); b() })
  },
  { immediate: true, flush: 'sync' },
)

watch(
  () => props.presence,
  (p, _old, onCleanup) => {
    people.value++
    if (!p) return
    onCleanup(p.on('participants', () => { people.value++ }))
  },
  { immediate: true, flush: 'sync' },
)

watch(() => [props.space, props.map] as const, refresh)

// ---- triggers
const editable = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true || el.getAttribute('contenteditable') === '' || el.getAttribute('contenteditable') === 'true' || el.getAttribute('role') === 'textbox'
}
const pointerOnView = () => props.presence?.self.cursor != null

function onKey(e: KeyboardEvent) {
  const key = props.shortcut
  if (props.disabled || !props.pings || key === false || !key || e.key !== key) return
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return
  if (editable(e.target) || !pointerOnView()) return
  e.preventDefault()
  ping()
}

let middleFrom: { x: number; y: number } | null = null
/** Where and when a ⌘ + click started. */
let modFrom: { x: number; y: number; t: number } | null = null
/** The click that follows a ⌘ + click that pinged is marked too. */
let markClick = false
const insideHost = (target: EventTarget | null) => !!host && target instanceof Node && host.contains(target)
const onMark = (target: EventTarget | null) => !!root.value && target instanceof Node && root.value.contains(target)
const CONTROLS = 'button, a[href], input, textarea, select, label, summary, [role="button"], [role="link"], [role="menuitem"], [role="textbox"], [contenteditable=""], [contenteditable="true"]'
const onControl = (target: EventTarget | null) => target instanceof Element && target.closest(CONTROLS) !== null
/** ⌘ on Apple devices (where Ctrl + click is the context menu), Ctrl elsewhere; read at each press. */
const apple = (): boolean => {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent || '')
}
const modOnly = (e: MouseEvent) => !e.altKey && !e.shiftKey && (apple() ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

function onPointerDown(e: PointerEvent) {
  middleFrom = null
  modFrom = null
  markClick = false
  if (e.button === 0) {
    if (!props.modClick || props.disabled || !props.pings || !modOnly(e) || !insideHost(e.target) || !pointerOnView()) return
    if (onMark(e.target) || onControl(e.target) || editable(e.target)) return
    modFrom = { x: e.clientX, y: e.clientY, t: now() }
    return
  }
  if (e.button !== 1 || !props.middleClick || props.disabled || !props.pings || !insideHost(e.target)) return
  middleFrom = { x: e.clientX, y: e.clientY }
  e.preventDefault()
}
/** Some browsers start their autoscroll from `mousedown`, not from `pointerdown`. */
function onMouseDown(e: MouseEvent) {
  if (e.button === 1 && props.middleClick && !props.disabled && props.pings && insideHost(e.target)) e.preventDefault()
}
function onPointerUp(e: PointerEvent) {
  if (e.button === 0) {
    const start = modFrom
    modFrom = null
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_SLOP || now() - start.t > CLICK_MS) return
    if (props.disabled || !props.pings || !pointerOnView()) return
    ping()
    e.preventDefault()
    markClick = true
    return
  }
  const from = middleFrom
  if (e.button !== 1 || !from) return
  middleFrom = null
  if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > CLICK_SLOP) return
  if (props.disabled || !props.pings || !pointerOnView()) return
  ping()
}
function onClick(e: MouseEvent) {
  if (!markClick) return
  markClick = false
  e.preventDefault()
}
function onPointerCancel() {
  middleFrom = null
  modFrom = null
}

onMounted(() => {
  host = root.value?.parentElement ?? null
  measure()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    ro = new ResizeObserver(() => { measure(); refresh() })
    ro.observe(root.value)
  }
  sync()
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('mousedown', onMouseDown, true)
  window.addEventListener('pointerup', onPointerUp, true)
  window.addEventListener('click', onClick, true)
  window.addEventListener('pointercancel', onPointerCancel, true)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('mousedown', onMouseDown, true)
  window.removeEventListener('pointerup', onPointerUp, true)
  window.removeEventListener('click', onClick, true)
  window.removeEventListener('pointercancel', onPointerCancel, true)
})
</script>

<style>
.mp-pings {
  position: absolute;
  inset: 0;
  z-index: var(--mp-z, 30);
  overflow: hidden;
  pointer-events: none;
}
.mp-ping {
  position: absolute;
  top: -22px;
  left: -22px;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--mp-color, #3d6be5);
  font: inherit;
  cursor: pointer;
  pointer-events: auto;
  will-change: transform;
  touch-action: manipulation;
  animation: mp-ping-out 0.6s linear forwards;
  animation-delay: var(--mp-out-delay, 0ms);
}
.mp-ping:focus-visible {
  outline: 2px solid var(--mp-color, #3d6be5);
  outline-offset: 2px;
  border-radius: 50%;
  corner-shape: round;
}
.mp-ping__dot,
.mp-ping__ring,
.mp-ping__tag {
  transition: opacity 150ms ease, background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}
/* Dimmed (the point is hidden behind something): a dashed ring, a pale dot, a pale label with dark text. */
.mp-ping[data-dim] .mp-ping__dot {
  opacity: 0.55;
}
.mp-ping[data-dim] .mp-ping__ring {
  border-style: dashed;
  opacity: 0.55;
}
.mp-ping[data-dim] .mp-ping__ring::before,
.mp-ping[data-dim] .mp-ping__ring::after {
  border-style: dashed;
}
.mp-ping[data-dim] .mp-ping__tag {
  border: 1px dashed var(--mp-color, #3d6be5);
  background: color-mix(in srgb, var(--mp-color, #3d6be5) 22%, var(--card, #fff));
  color: var(--foreground, #18181b);
  opacity: 0.7;
}
.mp-ping__dot,
.mp-ping__ring {
  position: absolute;
  top: 50%;
  left: 50%;
  border-radius: 50%;
  corner-shape: round;
  translate: -50% -50%;
}
.mp-ping__dot {
  width: 12px;
  height: 12px;
  background: var(--mp-color, #3d6be5);
  box-shadow: 0 0 0 2px rgb(255 255 255 / 85%), 0 1px 4px rgb(0 0 0 / 35%);
}
/* The steady faint ring stays; the two pulses expand out of the dot a few times (the pseudo-elements) and are gone. */
.mp-ping__ring {
  width: 28px;
  height: 28px;
  border: 2px solid var(--mp-color, #3d6be5);
  opacity: 0.28;
  pointer-events: none;
}
.mp-ping__ring::before,
.mp-ping__ring::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 2px solid var(--mp-color, #3d6be5);
  border-radius: 50%;
  corner-shape: round;
  opacity: 0;
  pointer-events: none;
  animation: mp-ping-pulse 1.2s ease-out 3;
}
.mp-ping__ring::after {
  animation-delay: 0.4s;
}
/* Above the dot, centred: the author's cursor label sits below and to the right of the point, where it would cover this one. */
.mp-ping__tag {
  position: absolute;
  bottom: calc(50% + 12px);
  left: 50%;
  translate: -50% 0;
  max-width: 160px;
  padding: 2px 8px;
  overflow: hidden;
  border-radius: 10px;
  corner-shape: round;
  background: var(--mp-color, #3d6be5);
  box-shadow: 0 1px 4px rgb(0 0 0 / 25%);
  color: var(--mp-ink, #fff);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@keyframes mp-ping-pulse {
  from {
    opacity: 0.7;
    transform: scale(0.5);
  }
  to {
    opacity: 0;
    transform: scale(2.6);
  }
}
@keyframes mp-ping-out {
  to {
    opacity: 0;
  }
}
.mp-ping-tray {
  position: absolute;
  left: 50%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  max-width: calc(100% - 2 * var(--mp-edge, 12px));
  transform: translateX(-50%);
  pointer-events: none;
}
.mp-pings--bottom .mp-ping-tray {
  bottom: calc(var(--mp-edge, 12px) + env(safe-area-inset-bottom, 0px));
}
.mp-pings--top .mp-ping-tray {
  top: calc(var(--mp-edge, 12px) + env(safe-area-inset-top, 0px));
}
.mp-ping-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  max-width: 100%;
  padding: 0 16px 0 14px;
  border: 1px solid var(--border, rgb(0 0 0 / 12%));
  border-radius: 22px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 85%, transparent);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 18%));
  color: var(--card-foreground, #18181b);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}
.mp-ping-chip__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--mp-color, #3d6be5);
}
.mp-ping-chip__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (hover: hover) {
  .mp-ping-chip:hover {
    background: color-mix(in srgb, var(--card, #fff) 96%, transparent);
  }
}
.mp-ping-chip[data-gos-air] {
  background: color-mix(in srgb, var(--card, #fff) 96%, transparent);
}
.mp-ping-chip:focus-visible {
  outline: 2px solid var(--mp-color, #3d6be5);
  outline-offset: 2px;
}
.mp-ping-chip-enter-active,
.mp-ping-chip-leave-active {
  transition: opacity 0.2s ease, translate 0.24s cubic-bezier(0.3, 0.8, 0.25, 1);
}
.mp-ping-chip-leave-active {
  pointer-events: none;
}
.mp-ping-chip-enter-from,
.mp-ping-chip-leave-to {
  opacity: 0;
  translate: 0 6px;
}
.mp-pings--top .mp-ping-chip-enter-from,
.mp-pings--top .mp-ping-chip-leave-to {
  translate: 0 -6px;
}
@media (prefers-reduced-motion: reduce) {
  .mp-ping__ring::before,
  .mp-ping__ring::after {
    animation: none;
  }
  .mp-ping__dot,
  .mp-ping__ring,
  .mp-ping__tag {
    transition: none;
  }
  .mp-ping-chip-enter-active,
  .mp-ping-chip-leave-active {
    transition: opacity 0.1s linear;
  }
  .mp-ping-chip-enter-from,
  .mp-ping-chip-leave-to,
  .mp-pings--top .mp-ping-chip-enter-from,
  .mp-pings--top .mp-ping-chip-leave-to {
    translate: none;
  }
}
</style>

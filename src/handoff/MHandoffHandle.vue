<!--
  MHandoffHandle — the round grab button of a handoff: drag it onto a screen's chip to send the view there, or click it
  (Enter, Space) to open the band and choose. Shown only while there is at least one target.

  Mouse and touch: a press that moves past the tap tolerance (5 px, 2.4 times that for touch) opens the band and aims;
  releasing over a chip sends (a move; a copy while Alt is held or the band's switch says copy), releasing elsewhere sends
  nothing. Escape cancels. Another input (a hand, a layout item: `bindLayoutDrag`) feeds the same controller.

  With `spatial` (the controller of the screen edges, `handoff.spatial` of gesture-os) the same drag also feeds the edges:
  the card follows the pointer, a release on, or a throw towards, an edge with a screen behind it sends there, and a chip
  under the pointer still wins. It is `bindLayoutSpatial` fed by this button instead of a layout item (one stream drives
  both controllers, with the same mode). `host` is the box the edges are measured in (the `host` exposed by
  `MHandoffSpatial`): an element, or a getter of one; without it the points are sent as client px. A drag brought back
  onto the handle (or onto the bar around it, off the chips) is given up: nothing is sent, even when the handle sits
  within reach of an edge.

  Props   handoff (a gesture-os/handoff instance, or anything shaped like one)  drag (a controller to share; else the one
          provided by `MHandoff`, else one of its own)  spatial  host  texts
  Slot    icon ({ size }) — over the default Lucide `send`
  Style   `--mh-handle-size` (48px), `--mh-handle-w` (its width, the size by default: wider makes it a pill)
  Attributes  `data-gos-no-drag` and `data-gos-no-air`; `data-mh-handle`; `aria-expanded` follows the band
-->
<template>
  <button
    v-if="ctl && hasTargets"
    type="button"
    class="mh-handle"
    :class="{ 'mh-handle--open': ctl.active, 'mh-handle--dragging': ctl.dragging }"
    :aria-label="t.handleLabel"
    :title="t.handleLabel"
    :aria-expanded="ctl.active"
    v-bind="{ ...NOAIR, 'data-mh-handle': '' }"
    ref="button"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onCancel"
    @click="onClick"
  >
    <slot name="icon" :size="22"><MHandoffIcon name="send" :size="22" /></slot>
  </button>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { bindLayoutSpatial } from './bind-spatial'
import { MHandoffIcon } from './icon'
import { useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR, useHandoffPart } from './use'
import type { HandoffDrag } from './drag'
import type { HandoffSpatialLike } from './spatial-types'
import type { HandoffLike, LayoutDragEventLike, LayoutLike } from './types'

const props = defineProps<{
  handoff?: HandoffLike | null
  drag?: HandoffDrag
  spatial?: HandoffSpatialLike | null
  host?: HTMLElement | null | (() => HTMLElement | null | undefined)
  texts?: Partial<MHandoffTexts>
}>()

const t = useMHandoffTexts(() => props.texts)
const { drag: ctl, hasTargets } = useHandoffPart(props)

// the handle takes the drop itself: a drag that starts on it, or comes back to it, aims at no screen edge from there
const button = ref<HTMLElement | null>(null)
watch(
  () => [button.value, ctl.value] as const,
  ([el, drag], _old, onCleanup) => {
    if (!el || !drag) return
    drag.registerSurface(el)
    onCleanup(() => drag.registerSurface(el, false))
  },
  { immediate: true, flush: 'post' },
)

// With `spatial`: this button is the "layout item" of `bindLayoutSpatial`. Its drags go out as that item's stream, and the
// binding feeds the edges and the chips from it (a chip under the pointer wins, one mode for both).
type StreamHandler = (e: LayoutDragEventLike & { item: string }) => boolean | void
const ITEM = 'handle'
const handlers = new Set<StreamHandler>()
const stream: LayoutLike = { on: (_trigger, fn) => { handlers.add(fn); return () => { handlers.delete(fn) } } }
const emit = (e: LayoutDragEventLike) => { for (const fn of [...handlers]) fn({ ...e, item: ITEM }) }
let bound = false
watch(
  () => [props.spatial ?? null, ctl.value] as const,
  ([spatial, drag], _old, onCleanup) => {
    bound = false
    if (!spatial || !drag) return
    const off = bindLayoutSpatial(stream, ITEM, spatial, () => (typeof props.host === 'function' ? props.host() : props.host), drag)
    bound = true
    onCleanup(() => { bound = false; off() })
  },
  { immediate: true, flush: 'sync' },
)

const TAP_PX = 5
const TOUCH_FACTOR = 2.4
let press: { id: number; x0: number; y0: number; tol: number; started: boolean; stream: boolean } | null = null
let swallowClick = false
const mods = (e: PointerEvent) => ({ alt: e.altKey, shift: e.shiftKey, ctrl: e.ctrlKey, meta: e.metaKey })

function onDown(e: PointerEvent) {
  if (press || !ctl.value) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  swallowClick = false
  press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, tol: e.pointerType === 'mouse' ? TAP_PX : TAP_PX * TOUCH_FACTOR, started: false, stream: false }
  try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) } catch { /* no capture for a synthetic pointer */ }
}
function onMove(e: PointerEvent) {
  const d = ctl.value
  if (!press || !d || e.pointerId !== press.id) return
  const at = { x: e.clientX, y: e.clientY }
  if (!press.started) {
    if (Math.hypot(at.x - press.x0, at.y - press.y0) <= press.tol) return
    press.started = true
    swallowClick = true
    // the way this drag goes is fixed at its start: through the spatial binding when there is one, else straight to the controller
    press.stream = bound
    if (press.stream) emit({ phase: 'start', at, id: press.id, mods: mods(e) })
    else d.start(at, { alt: e.altKey })
  } else if (press.stream) emit({ phase: 'move', at, id: press.id, mods: mods(e) })
  else d.move(at, { alt: e.altKey })
}
function onUp(e: PointerEvent) {
  const p = press
  if (!p || e.pointerId !== p.id) return
  press = null
  try { (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId) } catch { /* already released */ }
  if (!p.started) return
  const at = { x: e.clientX, y: e.clientY }
  if (!p.stream) { void ctl.value?.end(at, { alt: e.altKey }); return }
  // brought back onto the handle (or the bar around it) and not on a chip: the person gave up. Without this, a handle
  // that sits near a screen edge would send to the screen behind that edge.
  const d = ctl.value
  const onChip = d ? d.hitTest(at) !== null || d.hitAction(at) !== null : false
  if (!onChip && atHome(e.currentTarget as HTMLElement, at)) emit({ phase: 'end', id: p.id, cancelled: true })
  else emit({ phase: 'end', at, id: p.id, mods: mods(e) })
}
/** The point is on the handle itself, or on the pill of the `MHandoffBar` it belongs to. */
function atHome(el: HTMLElement, at: { x: number; y: number }): boolean {
  const boxes = [el, el.closest('[data-mh-bar]')?.querySelector('.mh-bar__shell')]
  return boxes.some((b) => {
    if (!b) return false
    const r = b.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom
  })
}
function onCancel(e: PointerEvent) {
  if (!press || e.pointerId !== press.id) return
  const p = press
  press = null
  if (!p.started) return
  if (p.stream) emit({ phase: 'end', id: p.id, cancelled: true })
  else ctl.value?.cancel()
}
function onClick(e: MouseEvent) {
  if (swallowClick) {
    swallowClick = false
    e.preventDefault()
    return
  }
  ctl.value?.toggle()
}
</script>

<style>
.mh-handle {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--mh-handle-w, var(--mh-handle-size, 48px));
  height: var(--mh-handle-size, 48px);
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: calc(var(--mh-handle-size, 48px) / 2);
  background: color-mix(in srgb, var(--card, #fff) 82%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.2s var(--mh-ease), box-shadow 0.2s ease;
}
@media (hover: hover) {
  .mh-handle:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
  }
}
.mh-handle[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
}
.mh-handle:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mh-handle.mh-handle--open,
.mh-handle.mh-handle--open:hover,
.mh-handle.mh-handle--open[data-gos-air] {
  background: var(--primary, #3d6be5);
  color: var(--primary-foreground, #fff);
}
.mh-handle--dragging {
  cursor: grabbing;
  transform: scale(1.08);
}
@media (prefers-reduced-motion: reduce) {
  .mh-handle {
    transition: none;
  }
  .mh-handle--dragging {
    transform: none;
  }
}
</style>

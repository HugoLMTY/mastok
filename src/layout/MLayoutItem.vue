<!--
  MLayoutItem — one button of a layout. Mastok only draws it: the pointer gestures (tap, hold, doubleTap) are read by
  gesture-os on the element (`layout.item(el, id, zone)`), so a mouse or touch `click` never emits (it would fire twice).
  The keyboard is the one thing handled here: a `click` with `detail === 0` (Enter or Space on a focused button) emits
  `tap` with `source: 'key'`.

  A handle (`item.drag === true`, gesture-os after 0.5.3): the DOM layout of gesture-os reads the press itself and emits the
  continuous `<item>:drag`. When the layout has no DOM renderer (no `layout.item`: a plain core, a stub), this component does
  it, with the same threshold (5 px for a mouse, 2.4 times that for touch and pen), the same phases and the same
  coordinates (`at` is the pointer in client px, `dx` / `dy` the travel since the press), pointer capture, and
  `cancelled: true` on Escape or pointercancel. A press that did not move taps on `click`; a drag never taps. With a DOM layout
  nothing is emitted here, so a stream is never doubled.

  A dock or rail tile says the item's `short` name when it has one (the label stays in the tooltip and `aria-label`); a
  launcher row says the label. A `menu` item carries `aria-haspopup`, a small corner mark, and its open look while its menu
  is open. An item with no icon (a zone with `accepts`) is its name alone, centred, two lines at most.

  Props
  - item (an ItemView) zone (the zone id it is used in)
  - variant `dock` (icon over label, equal columns) · `rail` (icon over label, a glass tile) · `launcher` (a labelled row,
    or a small icon button when the item is `compact`)
  - grouped: the item sits in a glass block that draws its ground (no ground of its own)
  - size: the icon's size

  Slots  icon ({ item, active, size }) — over the layout's `#icon` slot
-->
<template>
  <button
    ref="el"
    type="button"
    class="ml-item"
    :class="[
      `ml-item--${variant}`,
      {
        'ml-item--glass': !grouped,
        'ml-item--compact': compact,
        'ml-item--tinted': tinted,
        'is-active': item.active,
        'is-armed': item.armed,
        'is-focused': item.focused,
        'is-modified': item.modified,
        'is-solid': solid,
        'ml-item--menu': isMenu,
        'ml-item--text': !hasIcon,
        'ml-item--drag': isHandle,
      },
    ]"
    :style="{ '--ml-fill': tint.fill, '--ml-ink': tint.ink }"
    :disabled="!item.enabled"
    :aria-label="ariaLabel"
    :aria-pressed="pressed"
    :aria-expanded="expanded"
    :aria-haspopup="isMenu ? 'menu' : undefined"
    :aria-keyshortcuts="item.key ? keyAria(item.key) : undefined"
    :title="itemTitle(item)"
    v-bind="dataAttrs"
    @click="onClick"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
  >
    <span v-if="hasIcon" class="ml-item__icon">
      <SlotRender v-if="iconSlot" :slot="iconSlot" :args="{ item, active: item.active, size: iconSize }" />
      <MLayoutIcon v-else :name="item.icon" :label="item.label" :size="iconSize" :stroke-width="1.9" :icons="icons" />
      <i v-if="item.modified" class="ml-item__dot" aria-hidden="true" />
    </span>
    <i v-if="!hasIcon && item.modified" class="ml-item__dot" aria-hidden="true" />
    <span v-if="showLabel" class="ml-item__label">{{ name }}</span>
    <b v-if="item.badge !== null" class="ml-item__badge" :style="badgeStyle">{{ item.badge }}</b>
    <i v-if="variant === 'launcher' && !compact" class="ml-item__state" aria-hidden="true" />
    <i v-if="isMenu" class="ml-item__menu" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import type { ItemView } from 'gesture-os/layout'
import { layoutKey, useLayoutItem } from 'gesture-os/layout/vue'
import SlotRender from './SlotRender'
import { arrangeOf } from './arrange'
import { MLayoutIcon, type MLayoutIconResolver } from './icons'
import { useMLayoutTexts } from './texts'
import { itemTitle, keyAria, launcherActiveKey, layoutSlotsKey, tintOf } from './shared'

const props = withDefaults(
  defineProps<{
    item: ItemView
    zone: string
    variant?: 'dock' | 'rail' | 'launcher'
    grouped?: boolean
    size?: number
    icons?: MLayoutIconResolver
  }>(),
  { variant: 'dock', grouped: false, size: undefined, icons: undefined },
)

const el = ref<HTMLElement | null>(null)
const layout = inject(layoutKey)!
useLayoutItem(() => props.item.id, el, () => props.zone)

const t = useMLayoutTexts()
const slots = inject(layoutSlotsKey, null)
const iconSlot = computed(() => slots?.icon)

/** Compact items are icon only (the label is the tooltip and the aria-label), unless armed: then they say it. */
const compact = computed(() => props.item.compact && !props.item.armed)
const hasIcon = computed(() => props.item.icon !== '')
const showLabel = computed(() => !compact.value || !hasIcon.value)
/** The visible name: `short` on tiles; a launcher row has the room for the label, and an armed item says its question. */
const name = computed(() => (props.item.armed || (props.variant === 'launcher' && !compact.value) ? props.item.label : (props.item.short ?? props.item.label)))
const isMenu = computed(() => props.item.type === 'menu')
const iconSize = computed(() => props.size ?? (props.variant === 'dock' ? 21 : props.variant === 'launcher' ? (compact.value ? 18 : 16) : 19))
const activeLook = inject(launcherActiveKey, null)
/** An active item is a solid fill; an armed one too (it says « Confirmer ? »). A launcher can show an active item as
 *  glass with a dot of its colour instead (`launcherActive="glass"` on MLayout). */
const solid = computed(() => props.item.armed || (props.item.active && !(props.variant === 'launcher' && activeLook?.() === 'glass')))
const tint = computed(() => tintOf(props.item.color))
/** `tint: always`: the item wears its colour at rest too (softly); active, it is the fill. */
const tinted = computed(() => props.item.tint === 'always' && props.item.color !== null)
/** The badge's own colour (`badgeColor`), else the stylesheet's. */
const badgeStyle = computed(() => {
  if (props.item.badgeColor === null) return undefined
  const b = tintOf(props.item.badgeColor)
  return { '--ml-badge-fill': b.fill, '--ml-badge-ink': b.ink }
})

const dataAttrs = computed(() => ({
  'data-ml-item': props.item.id,
  'data-ml-zone': props.zone,
  'data-active': props.item.active ? '' : undefined,
  'data-armed': props.item.armed ? '' : undefined,
  'data-focused': props.item.focused ? '' : undefined,
  // the user may pick it up (nothing when the layout is not being arranged)
  ...arrangeOf(layout)?.sourceAttrs(props.item.id, props.zone),
}))
const ariaLabel = computed(() => {
  let label = props.item.ariaLabel ?? props.item.label   // the spoken name, when the spec gives one
  if (props.item.modified) label += ` (${t.value.modified})`
  if (props.item.badge !== null) label += `, ${props.item.badge}`
  return label
})
/** An item that opens a band (a tool with a strip, or `expands` in the spec) says expanded; the other tools, toggles and
 *  panels are pressed or not; actions are neither. */
const expanded = computed(() => (props.item.expands ? props.item.active : undefined))
const pressed = computed(() => {
  if (props.item.expands) return undefined
  const type = props.item.type
  if (type === 'toggle' || type === 'panel' || type === 'tool') return props.item.active
  return undefined
})

/** The item is a handle (`drag: true`, gesture-os after 0.5.3: the field is not in older types, so it is read structurally). */
const isHandle = computed(() => (props.item as { drag?: unknown }).drag === true)
/** gesture-os's own DOM layout registers the element and reads the drag itself: this component then stays out of it. */
const ownsDrag = computed(() => isHandle.value && typeof (layout as { item?: unknown }).item !== 'function')
type DragInput = { phase: 'start' | 'move' | 'end'; at: { x: number; y: number }; dx: number; dy: number; id: number; zone: string; source: 'mouse' | 'touch'; mods: Record<'shift' | 'ctrl' | 'alt' | 'meta', boolean>; cancelled?: boolean }
const emitAny = layout.emit as unknown as (item: string, gesture: string, input: unknown) => boolean

/** The pointer tolerance of gesture-os (`tapPx` 5, `touchFactor` 2.4): a press that leaves it is a drag, not a tap. */
const TAP_PX = 5
const TOUCH_FACTOR = 2.4

interface Press { id: number; x0: number; y0: number; kind: 'mouse' | 'touch'; started: boolean; taken: boolean }
let press: Press | null = null
let lastAt = { x: 0, y: 0 }
let lastMods = { shift: false, ctrl: false, alt: false, meta: false }
/** After a drag the `click` the browser still sends is not a tap. */
let swallowClick = false

const modsOf = (e: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }) => ({ shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey })

function emitDrag(p: Press, phase: DragInput['phase'], cancelled = false) {
  const input: DragInput = {
    phase, at: { ...lastAt }, dx: lastAt.x - p.x0, dy: lastAt.y - p.y0, id: p.id, zone: props.zone, source: p.kind, mods: { ...lastMods },
  }
  if (phase === 'end') input.cancelled = cancelled
  return emitAny(props.item.id, 'drag', input)
}

function track(e: PointerEvent) {
  lastAt = { x: e.clientX, y: e.clientY }
  lastMods = modsOf(e)
}

function onPointerDown(e: PointerEvent) {
  if (!ownsDrag.value || !props.item.enabled || press) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  swallowClick = false
  press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, kind: e.pointerType === 'mouse' ? 'mouse' : 'touch', started: false, taken: false }
  track(e)
  try { (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId) } catch { /* a synthetic or lost pointer: no capture */ }
  window.addEventListener('keydown', onKey, true)
}

function onPointerMove(e: PointerEvent) {
  const p = press
  if (!p || e.pointerId !== p.id) return
  track(e)
  if (!p.started) {
    const tol = p.kind === 'mouse' ? TAP_PX : TAP_PX * TOUCH_FACTOR
    if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) <= tol) return
    // The move that leaves the tolerance is the start; from then on the press is no tap, taken or not.
    p.started = true
    swallowClick = true
    p.taken = emitDrag(p, 'start')
    return
  }
  if (p.taken) emitDrag(p, 'move')
}

function finish(cancelled: boolean, e?: PointerEvent) {
  const p = press
  if (!p) return
  press = null
  window.removeEventListener('keydown', onKey, true)
  if (e) track(e)
  try { (e?.currentTarget as HTMLElement | null)?.releasePointerCapture?.(p.id) } catch { /* already released */ }
  if (p.started && p.taken) emitDrag(p, 'end', cancelled)
}
const onPointerUp = (e: PointerEvent) => { if (press && e.pointerId === press.id) finish(false, e) }
const onPointerCancel = (e: PointerEvent) => { if (press && e.pointerId === press.id) finish(true, e) }
/** Escape cuts the drag short (`cancelled`); the release that follows ends nothing more and taps nothing. */
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !press) return
  finish(true)
  swallowClick = true
}
onBeforeUnmount(() => { if (press) finish(true) })

/** Enter or Space on the focused button: a `click` with no pointer behind it (`detail === 0`). A mouse or a touch is
 *  gesture-os's (registered on the element): emitting here too would run the item twice. A handle this component reads
 *  itself (no DOM layout) taps on the click of a press that did not move. */
function onClick(e: MouseEvent) {
  if (swallowClick) {
    swallowClick = false
    e.preventDefault()
    e.stopPropagation()
    return
  }
  if (e.detail !== 0) {
    if (ownsDrag.value) layout.emit(props.item.id, 'tap', { source: (e as PointerEvent).pointerType === 'touch' ? 'touch' : 'mouse', zone: props.zone, at: { x: e.clientX, y: e.clientY } })
    return
  }
  // a menu hangs from this button, so it is told where it is
  const r = isMenu.value ? el.value?.getBoundingClientRect() : undefined
  layout.emit(props.item.id, 'tap', { source: 'key', zone: props.zone, ...(r ? { anchor: { x: r.left, y: r.top, width: r.width, height: r.height } } : {}) })
}
</script>

<style>
.ml-item {
  --ml-fill: var(--primary);
  --ml-ink: var(--primary-foreground);
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease,
    opacity 0.15s ease,
    flex-grow 0.24s ease,
    max-width 0.24s ease;
}
/* A handle: the press must reach the drag, not scroll the page or select text. */
.ml-item--drag {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.ml-item:disabled {
  opacity: 0.4;
  cursor: default;
}
.ml-item:focus-visible,
.ml-item.is-focused {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
/* The navigation's focus (hand, keys, MCP): a ring and a soft ground, whether or not the DOM focus is there. */
.ml-item.is-focused {
  outline-color: var(--foreground);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--foreground) 18%, transparent);
  z-index: 1;
}
.ml-item.is-solid {
  background: var(--ml-fill);
  color: var(--ml-ink);
}
.ml-item.is-solid.is-focused {
  outline-color: var(--ml-ink);
}
@media (hover: hover) {
  .ml-item:not(:disabled):not(.is-solid):hover {
    background: var(--muted);
  }
}
.ml-item:not(:disabled):not(.is-solid)[data-gos-air] {
  background: var(--muted);
}
/* An item that wears its colour at rest (`tint: always`): a soft ground and a ring of it, over the glass if any. */
.ml-item--tinted:not(.is-solid) {
  background-image: linear-gradient(color-mix(in srgb, var(--ml-fill) 22%, transparent), color-mix(in srgb, var(--ml-fill) 22%, transparent));
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ml-fill) 50%, transparent);
}
.ml-item--tinted.ml-item--glass:not(.is-solid) {
  box-shadow: var(--glass-shadow, none), inset 0 0 0 1.5px color-mix(in srgb, var(--ml-fill) 50%, transparent);
}
@media (hover: hover) {
  .ml-item--tinted:not(:disabled):not(.is-solid):hover {
    background-color: color-mix(in srgb, var(--muted) 60%, transparent);
  }
}
.ml-item--tinted:not(:disabled):not(.is-solid)[data-gos-air] {
  background-color: color-mix(in srgb, var(--muted) 60%, transparent);
}

.ml-item__icon {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
}
.ml-item__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.1;
}
.ml-item__dot {
  position: absolute;
  top: -2px;
  right: -5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--card) 80%, transparent);
}
.ml-item.is-solid .ml-item__dot {
  background: var(--ml-ink);
  box-shadow: none;
}
.ml-item__badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--ml-badge-fill, var(--chart-4));
  color: var(--ml-badge-ink, var(--primary-foreground));
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
}

.ml-icon-fallback {
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  box-sizing: border-box;
}

/* ---- dock: icon over label, equal columns ---- */
.ml-item--dock {
  flex: 1 1 0;
  flex-direction: column;
  gap: 2px;
  height: var(--ml-dock-tile-h, 52px);
  padding: 0 2px;
  border-radius: 14px;
}
.ml-item--dock .ml-item__label {
  max-width: 100%;
  font-size: 11px;
  font-weight: 500;
}
.ml-item--dock .ml-item__badge {
  top: 4px;
  right: 8px;
}

/* ---- rail: a tile (or a row of a glass block) ---- */
.ml-item--rail {
  flex-direction: column;
  gap: 2px;
  width: var(--ml-rail-w, 56px);
  min-height: var(--ml-rail-h, 52px);
  padding: 4px 2px;
  border-radius: 14px;
}
.ml-item--rail.ml-item--compact {
  min-height: var(--ml-rail-h-compact, calc(var(--ml-rail-h, 52px) - 6px));
}
.ml-item--rail .ml-item__label {
  max-width: 100%;
  font-size: 10px;
  font-weight: 500;
}
.ml-item--rail.is-solid.ml-item--glass {
  border: 0;
  box-shadow: var(--glass-shadow, 0 8px 24px rgb(0 0 0 / 0.2));
}

/* ---- launcher: a labelled row, or a small icon button ---- */
.ml-item--launcher {
  justify-content: flex-start;
  gap: 10px;
  width: 100%;
  height: 44px;
  padding: 0 14px 0 7px;
  border-radius: 14px;
  font-size: 15px;
  font-weight: 500;
}
.ml-item--launcher .ml-item__icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--ml-fill) 26%, transparent);
}
.ml-item--launcher.is-solid .ml-item__icon {
  background: color-mix(in srgb, var(--ml-ink) 18%, transparent);
}
.ml-item--launcher .ml-item__label {
  flex: 1 1 auto;
  text-align: left;
}
.ml-item--launcher .ml-item__badge {
  top: -6px;
  right: -6px;
}
.ml-item__state {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, currentColor 45%, transparent);
  box-sizing: border-box;
  transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.ml-item--launcher.is-active .ml-item__state {
  border-color: transparent;
  background: currentColor;
}
/* `launcherActive="glass"`: the item stays glass and its dot takes its colour. */
.ml-item--launcher.is-active:not(.is-solid) .ml-item__state {
  background: var(--ml-fill);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ml-fill) 28%, transparent);
}
.ml-item--launcher.ml-item--compact.is-active:not(.is-solid) {
  box-shadow: var(--glass-shadow, none), inset 0 0 0 1.5px var(--ml-fill);
}
.ml-item--launcher.ml-item--compact {
  flex: 1 1 0;
  justify-content: center;
  width: auto;
  min-width: 44px;
  padding: 0;
}
.ml-item--launcher.ml-item--compact .ml-item__icon {
  width: auto;
  height: auto;
  background: transparent;
}
/* Armed: the item says « Confirmer ? » and takes the row; the others make room. */
.ml-item--launcher.is-armed {
  flex: 3 1 0;
  justify-content: center;
  padding: 0 12px;
}
.ml-item--launcher.is-armed .ml-item__label {
  flex: 0 1 auto;
}
.ml-item--launcher.is-armed .ml-item__icon {
  background: transparent;
}

/* ---- a menu button: a corner mark, and a ground while open where the look is not solid ---- */
.ml-item__menu {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-bottom: 5px solid currentColor;
  opacity: 0.55;
  pointer-events: none;
}
.ml-item--launcher .ml-item__menu {
  right: 3px;
  bottom: 3px;
}
/* A dock tile is a wide column: in its corner the mark reads as the next tile's. It sits at the icon's foot instead. */
.ml-item--dock:not(.ml-item--text) .ml-item__menu {
  top: calc(50% - 2px);
  right: auto;
  bottom: auto;
  left: calc(50% + 12px);
}
.ml-item--dock:not(.ml-item--text):not(:has(.ml-item__label)) .ml-item__menu {
  top: calc(50% + 5px);
}
.ml-item--menu.is-active:not(.is-solid) {
  background: var(--muted);
}
/* ---- no icon: the name alone ---- */
.ml-item--text {
  justify-content: center;
}
.ml-item--text .ml-item__label {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: center;
}
.ml-item--launcher.ml-item--text .ml-item__label {
  flex: 0 1 auto;
}

/* ---- compact density (asked for, a fine pointer only): the app's `--ml-*` sizes still win ---- */
@media (pointer: fine) {
  [data-m-density='compact'] .ml-item--dock {
    gap: 1px;
    height: var(--ml-dock-tile-h, 40px);
    border-radius: 10px;
  }
  [data-m-density='compact'] .ml-item--dock .ml-item__label {
    font-size: 10px;
  }
  [data-m-density='compact'] .ml-item--dock:not(.ml-item--text) .ml-item__menu {
    top: calc(50% - 3px);
    left: calc(50% + 10px);
  }
  [data-m-density='compact'] .ml-item--dock:not(.ml-item--text):not(:has(.ml-item__label)) .ml-item__menu {
    top: calc(50% + 3px);
  }
  [data-m-density='compact'] .ml-item--rail {
    gap: 1px;
    width: var(--ml-rail-w, 44px);
    min-height: var(--ml-rail-h, 40px);
    padding: 3px 1px;
  }
  [data-m-density='compact'] .ml-item--rail:where(.ml-item--glass) {
    border-radius: 10px;
  }
  [data-m-density='compact'] .ml-item--rail.ml-item--compact {
    min-height: var(--ml-rail-h-compact, calc(var(--ml-rail-h, 40px) - 6px));
  }
  /* a narrow tile's name reaches its bottom corners: the menu mark goes up */
  [data-m-density='compact'] .ml-item--rail .ml-item__menu {
    top: 3px;
    right: 3px;
    bottom: auto;
    border-left-width: 4px;
    border-top: 4px solid currentColor;
    border-bottom: 0;
  }
  [data-m-density='compact'] .ml-item--dock .ml-item__icon svg,
  [data-m-density='compact'] .ml-item--rail .ml-item__icon svg {
    width: 16px;
    height: 16px;
  }
  [data-m-density='compact'] .ml-item--launcher {
    height: 30px;
    gap: 8px;
    border-radius: 9px;
    font-size: 12px;
  }
  [data-m-density='compact'] .ml-item--launcher:not(.ml-item--compact) .ml-item__icon {
    width: 22px;
    height: 22px;
    border-radius: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ml-item,
  .ml-item__state {
    transition: none;
  }
}
</style>

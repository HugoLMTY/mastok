<!--
  MLayoutSheet — the phone sheet: when the `panels` zone is narrow (`kind: 'sheet'`), the one open panel shows its
  content (the app's `#panel-<id>` slot) in a glass sheet over the dock instead of a floating window. A sheet shows one
  panel at a time: opening another hides the previous. It closes with its X button or by pulling its grab bar down (past a
  third of its height, or a quick flick); it rises from the bottom, above the safe area, and never covers more than 62 %
  of the view.

  A panel can bring its own header: the slot `#sheet-header-<panelId>` of MLayout (args `{ id, item, close, titleId,
  detent, setDetent }`) replaces the icon, title and close button; the grab bar stays above it and the header is a
  drag area like the bar (not on buttons, inputs, links or `NO_DRAG` elements). It is part of the `"header"` stop, the
  dialog is named by the element with `:id="titleId"` (`aria-labelledby`), and its height changes glide.

  The sheet's own measures can be set from CSS, so an app can match the sheet it had: `--ml-sheet-pad-top` (the space above
  the grab bar, 8px), `--ml-sheet-grab-h` (the bar's height, 5px), `--ml-sheet-grab-gap` (under the bar, 2px),
  `--ml-sheet-head-h` (the default header row's height, 48px), `--ml-sheet-content-pad` (above the content, 12px). The
  stops measure the grab bar and the header from the page, so `"header"` and `{ header }` follow them.

  The panels are the controller's (`attachPanels`). Without a window mounted a panel is not defined yet, so the sheet
  defines the ones it can show (hidden at first) and a panel button can toggle them.

  Stops (`detents` on the zone): the sheet has the height of one of them, a share of the view's height counted to the
  sheet's top edge (what is under it, the dock, is inside the share, so `layout.insets().bottom` is that share). The grab
  bar drags it and it snaps to the nearest stop (a flick goes to the next one; pulled under the lowest it closes); the
  bar is a slider for the keyboard (Up, Down, Home, End). A tap on the bar or the header of a sheet at its lowest stop
  goes to the next one (a drag, or a press on a button, input, link or `NO_DRAG` element, does not). The stop is the layout's (`layout.setDetent`, kept in its
  snapshot). Without `detents` the sheet is as tall as its content, as before.

  Without stops the sheet is still given its height in px (the content's, at most 62 % of the view), so a content that
  grows after the sheet has opened (a font that arrives, a list that fills) glides instead of stepping, and the opening
  itself is the reveal's only animation (`is-fresh`: no height transition until the content has been measured once).

  A stop is a share of the view's height, `{ share?, header?, px? }` (the larger of a share, the header stop's height plus
  some px, and some px), or `"header"` (the grab bar and the title row only: the content is clipped
  out), or `"content"` (the content's natural height, at most `detentMax` of the view; never under the stop before it).
  At a `"content"` stop the sheet follows the content while it changes (a ResizeObserver on the content, the height
  glides like any other stop change). The sheet's room under it (the dock, the strips) is followed too, while it opens
  or closes.
-->
<template>
  <MLayoutReveal ref="reveal" :show="zone.visible && !!openId" class="ml-sheet-wrap">
    <section
      ref="el"
      class="ml-sheet ml-glass"
      :class="{ 'is-dragging': dragging, 'ml-sheet--stops': hasStops, 'is-fresh': fresh, 'is-following': following }"
      :style="sheetStyle"
      role="dialog"
      :aria-label="customHeader ? undefined : shown?.label"
      :aria-labelledby="customHeader ? titleId : undefined"
      v-bind="zoneAttrs"
    >
      <div
        ref="grab"
        class="ml-sheet__grab"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onCancel"
      >
        <div
          class="ml-sheet__handle"
          :role="hasStops ? 'slider' : 'presentation'"
          :tabindex="hasStops ? 0 : undefined"
          :title="hasStops ? t.sheetResize : t.sheetHandle"
          :aria-label="hasStops ? t.sheetResize : undefined"
          :aria-orientation="hasStops ? 'vertical' : undefined"
          :aria-valuemin="hasStops ? 1 : undefined"
          :aria-valuemax="hasStops ? stops.length : undefined"
          :aria-valuenow="hasStops ? zone.detent + 1 : undefined"
          :aria-valuetext="hasStops ? stopText : undefined"
          @keydown="onKey"
        />
        <div v-if="customHeader && shownId" class="ml-sheet__custom">
          <SlotRender :slot="customHeader" :args="headerArgs" />
        </div>
        <div v-else class="ml-sheet__head">
          <span v-if="shown" class="ml-sheet__icon"><MLayoutIcon :name="shown.icon" :label="shown.label" :size="18" :icons="icons" /></span>
          <span class="ml-sheet__title">{{ shown?.label }}</span>
          <button
            type="button"
            class="ml-sheet__close"
            :aria-label="fillLayoutText(t.closeSheetLabel, { title: shown?.label })"
            :title="t.closeSheet"
            v-bind="NO_DRAG"
            @click="close"
          >
            <MFloatIcon name="x" :size="18" />
          </button>
        </div>
      </div>
      <div ref="body" class="ml-sheet__body">
        <MLayoutSwap ref="swap">
          <div v-if="shownId" :key="shownId" class="ml-sheet__content">
            <SlotRender v-if="content" :slot="content" :args="{ id: shownId, item: shown }" />
          </div>
        </MLayoutSwap>
      </div>
    </section>
  </MLayoutReveal>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { ItemView, ZoneView } from 'gesture-os/layout'
import { layoutKey, useLayoutZone } from 'gesture-os/layout/vue'
import { panelsKey } from 'gesture-os/panels/vue'
import { MFloatIcon } from '../icons'
import { NO_DRAG } from '../types'
import MLayoutReveal from './MLayoutReveal.vue'
import MLayoutSwap from './MLayoutSwap.vue'
import SlotRender from './SlotRender'
import { MLayoutIcon, type MLayoutIconResolver } from './icons'
import { fillLayoutText, useMLayoutTexts } from './texts'
import { itemsOfEntries, layoutSlotsKey } from './shared'

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
const layout = inject(layoutKey)!
const panels = inject(panelsKey, null)
const slots = inject(layoutSlotsKey, null)
const t = useMLayoutTexts()
const el = ref<HTMLElement | null>(null)
const reveal = ref<{ $el: HTMLElement } | null>(null)
const grab = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const swap = ref<{ $el: HTMLElement } | null>(null)
useLayoutZone(() => props.zone.id, el)

const panelItems = computed<ItemView[]>(() => {
  const seen = new Set<string>()
  return itemsOfEntries(props.zone.entries).filter((i) => {
    if (i.type !== 'panel') return false
    const id = i.panel ?? i.id
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
})
const idOf = (i: ItemView) => i.panel ?? i.id

// The panels must exist to be toggled (the windows that define them are not mounted while the zone is a sheet).
watch(
  panelItems,
  (items) => {
    for (const i of items) if (panels && !panels.get(idOf(i))) panels.define({ id: idOf(i), initial: { visible: false } })
  },
  { immediate: true },
)

/** The open panel: the one that just opened; the others a sheet may hold are hidden (one at a time). */
const openId = ref<string | null>(null)
const lit = computed(() => panelItems.value.filter((i) => i.active).map(idOf))
watch(
  lit,
  (ids, old) => {
    if (ids.length === 0) {
      openId.value = null
      return
    }
    const added = ids.find((id) => !(old ?? []).includes(id))
    if (added) openId.value = added
    else if (!openId.value || !ids.includes(openId.value)) openId.value = ids[0] ?? null
    for (const id of ids) if (id !== openId.value) panels?.get(id)?.hide()
  },
  { immediate: true },
)

/** What is drawn: the open panel, and while the sheet closes the one that just left (no empty flash). */
const shownId = ref<string | null>(openId.value)
watch(openId, (id) => {
  if (id) shownId.value = id
})
const shown = computed(() => panelItems.value.find((i) => idOf(i) === shownId.value) ?? null)
const content = computed(() => (shownId.value ? (slots?.[`panel-${shownId.value}`] ?? slots?.panel) : undefined))
/** The app's own header row for this panel (`#sheet-header-<panelId>`): it replaces the icon, title and close button. */
const customHeader = computed(() => (shownId.value ? slots?.[`sheet-header-${shownId.value}`] : undefined))
/** The id the app puts on its title (`:id="titleId"`): the dialog is named by it, so the title may change. */
const titleId = `ml-sheet-title-${useId()}`
const headerArgs = computed(() => ({
  id: shownId.value,
  item: shown.value,
  close,
  titleId,
  detent: props.zone.detent,
  setDetent: (index: number) => layout.setDetent(props.zone.id, index),
}))

function close() {
  const id = openId.value
  if (!id) return
  const item = panelItems.value.find((i) => idOf(i) === id)
  panels?.get(id)?.hide()
  if (item) layout.emit(item.id, 'close', { source: 'layout', zone: props.zone.id })
}

// ---- stops ----

const stops = computed(() => props.zone.detents)
const hasStops = computed(() => stops.value.length > 0)
/** The view's height, the room under the sheet in it (the dock, the strips, the edge), and what the sheet is made of. */
const hostH = ref(0)
const below = ref(0)
/** The header alone (the grab bar and the title row, the sheet's own border), and the header plus everything around the content. */
const headerH = ref(0)
const chromeH = ref(0)
/** The content's natural height (the box that holds it, not the animated one). */
const contentH = ref(0)
/** No height transition: the sheet has just opened (the reveal glides), or its content is gliding by itself (a swap). */
const fresh = ref(false)
const following = ref(false)
let armed = false
let release: ReturnType<typeof setTimeout> | undefined
let freshTimer: ReturnType<typeof setTimeout> | undefined
const MIN_STOP_H = 120
/** The share of the view a sheet with no stops takes at most (the CSS cap, `62cqh`). */
const FREE_MAX = 0.62
const px = (v: string) => Number.parseFloat(v) || 0
function measure() {
  const root = el.value?.closest<HTMLElement>('[data-ml-root]')
  const wrap = reveal.value?.$el
  if (!root || !wrap) return
  // Layout sizes (offset*, client*), never getBoundingClientRect: a scale or a translate running on an ancestor or on the
  // sheet itself (an enter animation) would be measured as if it were room.
  hostH.value = root.clientHeight
  const lane = wrap.offsetParent instanceof HTMLElement ? wrap.offsetParent : null
  const top = (lane?.offsetTop ?? 0) + wrap.offsetTop
  below.value = Math.max(0, root.clientHeight - top - wrap.offsetHeight)
  const sheet = el.value
  const bar = grab.value
  const inner = body.value
  if (!sheet || !bar || !inner) return
  const own = sheet.offsetHeight - sheet.clientHeight
  const bs = getComputedStyle(inner)
  headerH.value = bar.offsetHeight + own
  chromeH.value = bar.offsetHeight + own + px(bs.borderTopWidth) + px(bs.borderBottomWidth) + px(bs.paddingTop) + px(bs.paddingBottom)
  // The block that holds the content (not its inner box): it is the content's natural size, and while a swap between two
  // panels runs it is the animated one, so the sheet follows it frame by frame and never sees the empty moment in between.
  const fit = swap.value?.$el
  contentH.value = fit ? fit.offsetHeight : 0
  following.value = !!fit?.classList.contains('is-sizing')
  if (following.value) { clearTimeout(release); release = setTimeout(measure, 450) }
  if (fresh.value && contentH.value > 0 && !armed) {
    armed = true
    requestAnimationFrame(() => requestAnimationFrame(() => { fresh.value = false; armed = false }))
  }
}
/**
 * The height of every stop (px), in order. A share counts to the sheet's top edge (what is under it is inside it); the
 * content stop is the content's natural height up to `detentMax`; a `{ share, header, px }` stop is the larger of those;
 * none is under the one before it.
 */
const shareHeight = (share: number) => Math.max(MIN_STOP_H, share * hostH.value - below.value)
const heights = computed<number[]>(() => {
  const out: number[] = []
  stops.value.forEach((stop, i) => {
    const room = hostH.value * props.zone.detentMax - below.value
    let h: number
    if (stop === 'header') h = headerH.value
    else if (stop === 'content') h = Math.max(headerH.value, Math.min(chromeH.value + contentH.value, room))
    else if (typeof stop === 'number') h = shareHeight(stop)
    else {
      // the larger of the measures (a share, the header stop plus some px, some px), never past what the view leaves
      h = Math.max(stop.share === undefined ? 0 : shareHeight(stop.share), stop.header === undefined ? 0 : headerH.value + stop.header, stop.px ?? 0)
      h = Math.max(headerH.value, Math.min(h, hostH.value - below.value))
    }
    out.push(i > 0 ? Math.max(h, out[i - 1] ?? 0) : h)
  })
  return out
})
const heightOf = (i: number) => heights.value[i] ?? heights.value[heights.value.length - 1] ?? 0
const stopText = computed(() => {
  const stop = stops.value[props.zone.detent]
  if (stop === 'header') return t.value.sheetHeader
  if (stop === 'content') return t.value.sheetContent
  if (typeof stop === 'object') return `${Math.round(((heightOf(props.zone.detent) + below.value) / (hostH.value || 1)) * 100)} %`
  return `${Math.round((stop ?? 0) * 100)} %`
})
let observer: ResizeObserver | null = null
onMounted(() => {
  measure()
  const root = el.value?.closest<HTMLElement>('[data-ml-root]')
  if (typeof ResizeObserver !== 'undefined' && root) {
    observer = new ResizeObserver(measure)
    observer.observe(root)
    // the content, and the blocks of its lane (the dock, the strips): the room under the sheet moves when they open or close
    if (swap.value?.$el) observer.observe(swap.value.$el)
    // the app's own header changes height with its content: the stops that depend on it follow, and the sheet glides
    if (grab.value) observer.observe(grab.value)
    const lane = el.value?.closest('.ml-lane')
    if (lane) {
      observer.observe(lane)
      for (const child of Array.from(lane.children)) if (child !== reveal.value?.$el) observer.observe(child)
    }
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(settle)
  clearTimeout(release)
  clearTimeout(freshTimer)
})
// what is below the sheet can change with the mode (a dock that comes and goes): measure again when it opens
// (once at once, before the first frame of the opening, and once more a frame later)
watch(
  () => props.zone.visible && !!openId.value,
  (open) => {
    if (open) {
      fresh.value = true
      armed = false
      clearTimeout(freshTimer)
      freshTimer = setTimeout(() => { fresh.value = false }, 700) // a panel with no content never arms it
    }
    measure()
    requestAnimationFrame(measure)
  },
  { flush: 'post' },
)

// ---- dragging the grab bar ----

const dy = ref(0)
/** With stops: the height the finger holds (px); null = the stop's. */
const heldH = ref<number | null>(null)
const dragging = ref(false)
let settle: ReturnType<typeof setTimeout> | undefined
let drag: { y: number; h: number; last: number; lastT: number; v: number; moved: boolean } | null = null

/** With no stops: the content's height, at most `FREE_MAX` of the view. Unknown (the CSS auto height) until measured. */
const freeHeight = computed(() =>
  hostH.value === 0 ? undefined : Math.max(headerH.value, Math.min(chromeH.value + contentH.value, hostH.value * FREE_MAX)),
)
const sheetStyle = computed(() => {
  if (hasStops.value) {
    if (hostH.value === 0) return undefined
    return { height: `${heldH.value ?? heightOf(props.zone.detent)}px` }
  }
  return {
    height: freeHeight.value === undefined || chromeH.value === 0 ? undefined : `${freeHeight.value}px`,
    transform: dragging.value || dy.value ? `translateY(${dy.value}px)` : undefined,
  }
})

function onDown(e: PointerEvent) {
  if ((e.target as Element).closest('button, a, input, textarea, select, [data-gos-no-drag]')) return
  try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) } catch { /* a synthetic or lost pointer: no capture */ }
  clearTimeout(settle)
  if (hasStops.value) measure()
  const h = el.value?.offsetHeight ?? 0
  drag = { y: e.clientY, h, last: e.clientY, lastT: performance.now(), v: 0, moved: false }
}
function onMove(e: PointerEvent) {
  if (!drag) return
  const now = performance.now()
  if (Math.abs(e.clientY - drag.y) > 6) drag.moved = true
  drag.v = (e.clientY - drag.last) / Math.max(1, now - drag.lastT) // px/ms, > 0 downwards
  drag.last = e.clientY
  drag.lastT = now
  if (!drag.moved) return
  dragging.value = true
  if (hasStops.value) {
    const top = heightOf(stops.value.length - 1)
    heldH.value = Math.min(top, Math.max(0, drag.h - (e.clientY - drag.y)))
  } else {
    dy.value = Math.max(0, e.clientY - drag.y)
  }
}
function onCancel() {
  drag = null
  dragging.value = false
  heldH.value = null
  dy.value = 0
}
function onUp() {
  if (!drag) return
  const d = drag
  drag = null
  dragging.value = false
  if (!hasStops.value) {
    const height = el.value?.offsetHeight ?? 0
    const closing = d.moved && (dy.value > height * 0.3 || d.v > 0.5)
    dy.value = 0
    if (closing) close()
    return
  }
  const held = heldH.value
  if (!d.moved || held === null) {
    heldH.value = null
    // A tap (no drag) on the folded sheet's bar or header opens it to the next stop; at any other stop it does nothing.
    if (!d.moved && props.zone.detent === 0 && stops.value.length > 1) layout.setDetent(props.zone.id, 1)
    return
  }
  const last = stops.value.length - 1
  const index = props.zone.detent
  const flick = Math.abs(d.v) > 0.5
  let target: number
  if (held < heightOf(0) * 0.65) target = -1 // let go well under the lowest stop: closes, whatever the speed
  else if (flick && d.v < 0) target = Math.min(last, index + 1)
  else if (flick && d.v > 0) target = index - 1
  else {
    // the nearest stop; under the lowest one, closer to nothing than to it = closes
    target = 0
    let best = Infinity
    for (let i = 0; i <= last; i++) {
      const dist = Math.abs(heightOf(i) - held)
      if (dist < best) { best = dist; target = i }
    }
  }
  if (target < 0) {
    // closes from where the finger left it; the height goes back to the stop once the sheet is gone
    close()
    settle = setTimeout(() => { heldH.value = null }, 400)
    return
  }
  heldH.value = null
  layout.setDetent(props.zone.id, target)
}

/** The keyboard on the bar: Up and Down move one stop, Home and End go to the ends. */
function onKey(e: KeyboardEvent) {
  if (!hasStops.value) return
  const last = stops.value.length - 1
  const at = props.zone.detent
  const next = e.key === 'ArrowUp' ? Math.min(last, at + 1) : e.key === 'ArrowDown' ? Math.max(0, at - 1)
    : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
  if (next === null) return
  e.preventDefault()
  layout.setDetent(props.zone.id, next)
}
</script>

<style>
.ml-sheet-wrap {
  max-width: var(--ml-sheet-max, 720px);
}
.ml-sheet {
  pointer-events: auto;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 62vh;
  max-height: 62cqh;
  border-radius: 20px;
  overflow: hidden;
}
/* The sheet has a height in px (its stop, or its content) and glides from one to the next. */
.ml-sheet {
  transition:
    transform 0.28s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    height 0.28s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1));
}
.ml-sheet--stops {
  max-height: none;
}
.ml-sheet.is-fresh,
.ml-sheet.is-following {
  transition: transform 0.28s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1));
}
/* Denser than the zones' glass: the sheet carries a form over the scene and the rail, which must not show through. */
.ml-sheet.ml-glass {
  background: color-mix(in srgb, var(--card) 88%, transparent);
}
.ml-sheet.is-dragging {
  transition: none;
}
.ml-sheet__grab {
  flex: none;
  touch-action: none;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
}
.ml-sheet__grab {
  padding-top: var(--ml-sheet-pad-top, 8px);
}
.ml-sheet__handle {
  width: 38px;
  height: var(--ml-sheet-grab-h, 5px);
  margin: 0 auto var(--ml-sheet-grab-gap, 2px);
  border-radius: 3px;
  background: color-mix(in srgb, var(--muted-foreground) 45%, transparent);
}
.ml-sheet__handle[role='slider'] {
  /* A bigger target around the same small bar. */
  position: relative;
}
.ml-sheet__handle[role='slider']::before {
  content: '';
  position: absolute;
  inset: -10px -14px;
}
.ml-sheet__handle[role='slider']:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 3px;
}
.ml-sheet__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--ml-sheet-head-h, 48px);
  padding: 0 6px 0 16px;
}
.ml-sheet__custom {
  min-width: 0;
}
.ml-sheet__icon {
  display: grid;
  flex: none;
  color: var(--muted-foreground);
}
.ml-sheet__title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 600;
}
.ml-sheet__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.ml-sheet__close:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
@media (hover: hover) {
  .ml-sheet__close:hover {
    background: var(--muted);
  }
}
.ml-sheet__close[data-gos-air] {
  background: var(--muted);
}
.ml-sheet__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 16px 16px;
  border-top: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
}
.ml-sheet__content {
  padding-top: var(--ml-sheet-content-pad, 12px);
}
@media (prefers-reduced-motion: reduce) {
  .ml-sheet,
  .ml-sheet.is-fresh,
  .ml-sheet.is-following {
    transition: none;
  }
}
</style>

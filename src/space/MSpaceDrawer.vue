<!--
  MSpaceDrawer — the phone's drawer of a free page: on a `stack` layout only one window is shown, and the drawer lists all of them as
  cards to bring one forward, close one or open an application. Mastok only draws; the windows, their order, the thumbnails and the
  registry belong to the `Space` (`space` prop, else the one `provideSpace` gave). MSpacePage puts it over the page when `drawer`
  asks for it, and it also works on its own.
  - **An overlay, it pushes nothing.** A handle (a real `<button>`, `aria-expanded`, 48 px high above the bottom safe area) sits at the
    bottom of what holds the drawer; the sheet rises from it over the page with a veil behind that fades. A press on the handle opens and
    closes; the handle can also be pulled up to open and down to close (a flick counts), the sheet follows the finger and settles at the
    nearer end. A press on the veil closes. The drawer is `open` (v-model); `open()`, `close()` and `toggle()` are exposed.
  - **The cards** are one row per window, front window first: its thumbnail (`space.thumbnailOf`) or, with none, the glyph of its
    application, its name, a close button (`closable`), the one shown is marked (`aria-current`). A last row, `+`, swaps the cards for the
    list of applications of the registry; one press opens a window (`space.open`) and closes the drawer. Cards come and go with their room
    opening and closing (`grid-template-rows`).
  - **It tells how much of the page it keeps**: `handle` carries the measured height of the handle's row (safe area included, at mount and when
    it changes); MSpacePage adds it to the page's reserved bottom margin (`space.setInsets`) while the drawer is there.
  - **No global key.** Escape closes only when the focus is inside the drawer, and gives the focus back to the handle. Reduced motion:
    no movement, a plain fade.
-->
<template>
  <div
    class="msp-drawer"
    :class="{ 'msp-drawer--open': open, 'msp-drawer--dragging': drag !== null }"
    @keydown.esc="onEscape"
  >
    <Transition name="msp-fade">
      <div v-if="open || drag !== null" class="msp-drawer__veil" :style="veilStyle" role="presentation" @click="onVeil" />
    </Transition>
    <div ref="sheet" class="msp-drawer__sheet" :style="sheetStyle">
      <div ref="rowEl" class="msp-drawer__row">
        <button
          ref="handle"
          type="button"
          class="msp-drawer__handle"
          :aria-label="t.handle"
          :aria-expanded="open"
          :aria-controls="panelId"
          @click="onClick"
          @pointerdown="onDown"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="onCancel"
        >
          <span class="msp-drawer__grab" aria-hidden="true" />
          <MFloatIcon class="msp-drawer__chevron" name="chevron-up" :size="18" />
        </button>
      </div>
      <div :id="panelId" class="msp-drawer__panel" role="dialog" :aria-label="t.windows" :inert="!open">
        <Transition name="msp-swap" mode="out-in">
          <div v-if="view === 'windows'" key="windows" class="msp-drawer__view">
            <TransitionGroup name="msp-card" tag="ul" class="msp-drawer__list">
              <li v-for="w in cards" :key="w.id" class="msp-slot">
                <div class="msp-slot__in">
                  <div class="msp-card" :class="{ 'msp-card--front': w.id === front }">
                    <button
                      type="button"
                      class="msp-card__main"
                      :aria-label="fillSpaceText(t.show, w.name)"
                      :aria-current="w.id === front ? 'true' : undefined"
                      @click="show(w.id)"
                    >
                      <span class="msp-card__thumb" :class="{ 'msp-card__thumb--image': !!w.thumb }" :style="w.thumb ? { '--msp-card-thumb': w.thumb } : undefined">
                        <MAppGlyph v-if="!w.thumb && w.def" :app="w.def" :icons="icons" :size="24" />
                        <MFloatIcon v-else-if="!w.thumb" name="app-window" :size="24" />
                      </span>
                      <span class="msp-card__name">{{ w.name }}</span>
                    </button>
                    <button
                      v-if="closable"
                      type="button"
                      class="msp-card__close"
                      :aria-label="fillSpaceText(t.close, w.name)"
                      @click="space.close(w.id)"
                    >
                      <MFloatIcon name="x" :size="18" />
                    </button>
                  </div>
                </div>
              </li>
            </TransitionGroup>
            <p v-if="cards.length === 0" class="msp-drawer__empty">{{ t.empty }}</p>
            <button v-if="apps.length > 0" type="button" class="msp-card msp-card--add" @click="view = 'apps'">
              <span class="msp-card__thumb"><MFloatIcon name="plus" :size="24" /></span>
              <span class="msp-card__name">{{ t.add }}</span>
            </button>
          </div>
          <div v-else key="apps" class="msp-drawer__view">
            <button type="button" class="msp-card msp-card--add" :aria-label="t.back" @click="view = 'windows'">
              <span class="msp-card__thumb"><MFloatIcon name="chevron-left" :size="24" /></span>
              <span class="msp-card__name">{{ t.apps }}</span>
            </button>
            <ul class="msp-drawer__list">
              <li v-for="a in apps" :key="a.id" class="msp-slot msp-slot--static">
                <div class="msp-slot__in">
                  <button type="button" class="msp-card msp-card--app" @click="openApp(a.id)">
                    <span class="msp-card__thumb"><MAppGlyph :app="a" :icons="icons" :size="24" /></span>
                    <span class="msp-card__name">{{ a.name }}</span>
                  </button>
                </div>
              </li>
            </ul>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch, type Component } from 'vue'
import type { AppDefinition } from 'gesture-os/apps'
import type { Space } from 'gesture-os/space'
import MAppGlyph from '../apps/MAppGlyph.vue'
import { MFloatIcon } from '../icons'
import { cssUrl, useSpaceState } from './state'
import { fillSpaceText, useMSpaceTexts, type MSpaceTexts } from './texts'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `provideSpace`. */
    space?: Space
    /** A close button on each card. Default: true. */
    closable?: boolean
    /** Replaces some of the texts (the language chosen with `createMastok`, else the browser's; `provideMSpaceTexts` works too). */
    texts?: Partial<MSpaceTexts>
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
  }>(),
  { space: undefined, closable: true, texts: undefined, icons: undefined },
)

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** The measured height, in px, of the handle's row (the bottom safe area included): what the drawer keeps of the page while it is closed. */
  handle: [px: number]
}>()

const state = useSpaceState(() => props.space)
const space = state.space
const t = useMSpaceTexts(() => props.texts)
const panelId = `msp-drawer-${useId()}`

const front = state.front
const apps = computed(() => state.list.value)
interface Card { id: string; name: string; def: AppDefinition<any, any> | null; thumb: string | null }
// Front window first: it is the one the page shows.
const cards = computed<Card[]>(() => {
  void state.thumbs.value
  const list = state.windows.value
  const ordered = [...list].reverse()
  const first = ordered.findIndex((w) => w.id === front.value)
  if (first > 0) ordered.unshift(...ordered.splice(first, 1))
  return ordered.map((w) => {
    const def = state.list.value.find((d) => d.id === w.app) ?? null
    const title = typeof w.options?.title === 'string' && w.options.title !== '' ? w.options.title : null
    const url = space.value.thumbnailOf(w.id)
    return { id: w.id, name: title ?? def?.name ?? w.app, def, thumb: url ? cssUrl(url) : null }
  })
})

const view = ref<'windows' | 'apps'>('windows')
watch(open, (on) => { if (!on) view.value = 'windows' })

function show(id: string) {
  // A press that would change nothing (the window is already in front) is not asked of the controller: it would say `refused`.
  if (space.value.can('raise', id)) space.value.raise(id)
  open.value = false
}
function openApp(app: string) {
  space.value.open(app)
  open.value = false
}

const handle = ref<HTMLButtonElement | null>(null)
const sheet = ref<HTMLElement | null>(null)
const rowEl = ref<HTMLElement | null>(null)

// The row of the handle is what a closed drawer takes from the page: it is measured (never assumed), so the safe area counts.
let lastRow = -1
let watcher: ResizeObserver | null = null
function measureRow() {
  const px = Math.round(rowEl.value?.getBoundingClientRect().height ?? 0)
  if (px !== lastRow) { lastRow = px; emit('handle', px) }
}
onMounted(() => {
  measureRow()
  if (typeof ResizeObserver !== 'undefined' && rowEl.value) {
    watcher = new ResizeObserver(measureRow)
    watcher.observe(rowEl.value)
  }
})
onBeforeUnmount(() => { watcher?.disconnect(); watcher = null })

function onEscape(e: KeyboardEvent) {
  if (!open.value) return
  e.stopPropagation()
  open.value = false
  void nextTick(() => handle.value?.focus())
}
const onVeil = () => { open.value = false }

// ---- pulling the handle ----

/** px of travel of the sheet from its open place (0) to its closed one (`range`), and where the finger holds it, while dragging. */
const drag = ref<number | null>(null)
let hold: { y: number; pos: number; range: number; last: number; lastT: number; v: number; moved: boolean } | null = null
let swallow = false
const SLOP = 6

function rangeNow(): number {
  const s = sheet.value
  const row = s?.querySelector<HTMLElement>('.msp-drawer__row')
  return Math.max(0, (s?.offsetHeight ?? 0) - (row?.offsetHeight ?? 0))
}
function onDown(e: PointerEvent) {
  if (e.button !== 0) return
  try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) } catch { /* a synthetic or lost pointer: no capture */ }
  // Without a capture, a drag released off the handle gets no click there: the flag must not eat the next real one.
  swallow = false
  const range = rangeNow()
  hold = { y: e.clientY, pos: open.value ? 0 : range, range, last: e.clientY, lastT: performance.now(), v: 0, moved: false }
}
function onMove(e: PointerEvent) {
  const h = hold
  if (!h) return
  const now = performance.now()
  if (Math.abs(e.clientY - h.y) > SLOP) h.moved = true
  h.v = (e.clientY - h.last) / Math.max(1, now - h.lastT) // px/ms, > 0 downwards
  h.last = e.clientY
  h.lastT = now
  if (!h.moved) return
  drag.value = Math.min(h.range, Math.max(0, h.pos + (e.clientY - h.y)))
}
function onUp() {
  const h = hold
  hold = null
  if (!h || !h.moved) { drag.value = null; return }
  const pos = drag.value ?? h.pos
  drag.value = null
  swallow = true // the click that follows a drag is not a press
  const flick = Math.abs(h.v) > 0.5
  open.value = flick ? h.v < 0 : pos < h.range / 2
}
function onCancel() {
  hold = null
  drag.value = null
}
function onClick() {
  if (swallow) { swallow = false; return }
  open.value = !open.value
}

const sheetStyle = computed(() => (drag.value === null ? undefined : { transform: `translateY(${drag.value}px)` }))
const veilStyle = computed(() => {
  if (drag.value === null) return undefined
  const range = rangeNow()
  return { opacity: range > 0 ? String(1 - drag.value / range) : '1' }
})

defineExpose({
  open: () => { open.value = true },
  close: () => { open.value = false },
  toggle: () => { open.value = !open.value },
})
</script>

<style>
.msp-drawer {
  position: absolute;
  inset: 0;
  z-index: var(--msp-z-overlay, 10000);
  pointer-events: none;
  overflow: hidden;
}
.msp-drawer__veil {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: color-mix(in srgb, var(--background, #000) 55%, transparent);
}
.msp-drawer__sheet {
  --msp-handle: 48px;
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-height: 80%;
  pointer-events: auto;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-bottom: 0;
  border-radius: 20px 20px 0 0;
  background: color-mix(in srgb, var(--card) 88%, transparent);
  color: var(--foreground);
  box-shadow: var(--glass-shadow, 0 -12px 32px rgb(0 0 0 / 0.38), inset 0 1px 0 rgb(255 255 255 / 0.07));
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  /* Closed: only the handle row is seen (the sheet's own height is its content's, so the offset is a percentage minus the row). */
  transform: translateY(calc(100% - var(--msp-handle) - env(safe-area-inset-bottom, 0px)));
  transition: transform var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.msp-drawer--open .msp-drawer__sheet {
  transform: none;
}
.msp-drawer--dragging .msp-drawer__sheet {
  transition: none;
}
.msp-drawer__row {
  flex: none;
  /* The handle is 48 px high above the bottom safe area: closed, the sheet shows this row and nothing else. */
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.msp-drawer__handle {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: var(--msp-handle);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted-foreground);
  font: inherit;
  cursor: grab;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}
.msp-drawer__handle:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -4px;
  border-radius: 20px;
}
.msp-drawer__grab {
  position: absolute;
  top: 8px;
  width: 38px;
  height: 5px;
  border-radius: 3px;
  corner-shape: round;
  background: color-mix(in srgb, var(--muted-foreground) 45%, transparent);
}
.msp-drawer__chevron {
  margin-top: 10px;
  transition: transform var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.msp-drawer--open .msp-drawer__chevron {
  transform: rotate(180deg);
}
.msp-drawer__panel {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 12px 12px;
  border-top: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
  visibility: hidden;
  transition: visibility 0s linear var(--msp-ms, 300ms);
}
.msp-drawer--open .msp-drawer__panel {
  visibility: visible;
  transition-delay: 0s;
}
.msp-drawer__view {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
}
.msp-drawer__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}
.msp-drawer__empty {
  margin: 0;
  padding: 12px;
  color: var(--muted-foreground);
  font-size: 14px;
}
/* A row whose room opens and closes: the content is clipped while it moves. */
.msp-slot {
  display: grid;
  grid-template-rows: 1fr;
  padding-bottom: 4px;
}
.msp-slot__in {
  min-height: 0;
  overflow: hidden;
}
.msp-card-enter-active,
.msp-card-leave-active {
  transition:
    grid-template-rows var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    padding var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.msp-card-enter-from,
.msp-card-leave-to {
  grid-template-rows: 0fr;
  padding-bottom: 0;
  opacity: 0;
}
.msp-card {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 56px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: color-mix(in srgb, var(--muted) 52%, transparent);
  color: var(--foreground);
  font: inherit;
  font-size: 15px;
  text-align: start;
}
.msp-card--front {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 14%, transparent);
}
.msp-card--add,
.msp-card--app {
  gap: 12px;
  padding: 6px 12px 6px 6px;
  cursor: pointer;
}
.msp-card__main {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 56px;
  padding: 6px 6px 6px 6px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.msp-card__thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: 72px;
  height: 44px;
  overflow: hidden;
  border-radius: 10px;
  background: color-mix(in srgb, var(--foreground) 8%, transparent);
  color: var(--muted-foreground);
}
.msp-card__thumb--image {
  background: var(--msp-card-thumb) center / cover no-repeat;
}
.msp-card__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.msp-card__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-right: 4px;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: var(--foreground);
  cursor: pointer;
}
.msp-card__main:focus-visible,
.msp-card__close:focus-visible,
.msp-card--add:focus-visible,
.msp-card--app:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
@media (hover: hover) {
  .msp-card__close:hover,
  .msp-card--add:hover,
  .msp-card--app:hover {
    background: var(--muted);
  }
}
.msp-card__close[data-gos-air],
.msp-card--add[data-gos-air],
.msp-card--app[data-gos-air] {
  background: var(--muted);
}
.msp-fade-enter-active,
.msp-fade-leave-active {
  transition: opacity var(--msp-ms, 300ms) var(--msp-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.msp-fade-enter-from,
.msp-fade-leave-to {
  opacity: 0;
}
.msp-swap-enter-active,
.msp-swap-leave-active {
  transition: opacity 150ms linear;
}
.msp-swap-enter-from,
.msp-swap-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .msp-drawer__sheet,
  .msp-drawer__chevron {
    transition: none;
  }
  .msp-card-enter-active,
  .msp-card-leave-active {
    transition: opacity 150ms linear;
  }
  .msp-card-enter-from,
  .msp-card-leave-to {
    grid-template-rows: 1fr;
    padding-bottom: 4px;
  }
  .msp-fade-enter-active,
  .msp-fade-leave-active {
    transition: opacity 150ms linear;
  }
}
</style>

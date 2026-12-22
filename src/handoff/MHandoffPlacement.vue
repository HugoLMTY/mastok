<!--
  MHandoffPlacement — the plan on which a person places their devices so that edges get neighbours (`handoff.spatial`).
  A scaled 2D plan of rectangles (DOM elements, not a canvas), in approximate millimetres, origin top left.

  Every known device (`spatial.screens()`) is a rectangle with its name and a form icon. The placed ones sit at their rect,
  scaled to fit the component; the others wait in the tray "Non placés" and are dragged onto the plan with a default size.
  Names that only differ by their end ("Browser on Machine · 12" / "· 34") are cut in their middle, never at that end.
  This device is marked "Cet écran"; offline devices are dimmed. Dragging moves a rectangle (pointer events with capture:
  mouse, pen and touch) through `snap`, so edges touch and never overlap, and `spatial.place(rect, device)` is called ONCE,
  on release; dropping it back on the tray (or its remove button, or Delete) calls `spatial.unplace(device)`. Edges that
  touch are drawn as a highlighted seam. A rectangle is a focusable button: arrows move it by 10 mm (Shift: 1 mm), Delete
  unplaces it, and each change is read out ("{name} : à droite de {other}"). The selected rectangle has width and height
  fields (cm). "Réinitialiser" unplaces everything after a confirmation. The plan follows `arrangement` and `screens`
  events live (another screen may edit it: last change wins; while a drag is under way the view stays still).

  Props   spatial (`SpatialLike`)  texts
          snap (the library's pure `snap(arrangement, device, rect, { within })`; default: a built-in edge snap)
          defaultSize (screen) => { width, height } in mm (default 300 x 190)  selfSize ({ width, height } mm, for this device)
          formOf (screen) => 'phone' | 'tablet' | 'desktop' | 'tv' (default: `screen.form`, `meta.form`, else from the size)
          height (the plan's height in px, default 340)
  Emits   place (device, rect)  unplace (device)   (after the call to `spatial`, for the app's own bookkeeping)
-->
<template>
  <section class="mhpl" :aria-label="t.label" v-bind="NOAIR">
    <div
      ref="planEl"
      class="mhpl-plan"
      role="group"
      :aria-label="t.planLabel"
      :style="{ height: `${height}px` }"
     
      @pointerdown.self="selected = null" v-bind="{ 'data-plan': '' }">
      <!-- seams -->
      <span
        v-for="s in seams"
        :key="s.key"
        class="mhpl-seam"
        :class="s.vertical ? 'mhpl-seam--v' : 'mhpl-seam--h'"
        :style="s.style"
        :title="t.seamLabel"
        aria-hidden="true"
        v-bind="{ 'data-seam': s.key }"
      />

      <template v-for="s in placedScreens" :key="s.device">
        <button
          type="button"
          class="mhpl-dev"
          :class="devClass(s, 'plan')"
          :style="boxOf(s.device)"
          :aria-label="describe(s, true)"
          :aria-describedby="`${uid}-hint`"
          :aria-pressed="selected === s.device"
          v-bind="devData(s, 'plan')"
          @pointerdown="(e) => onDown(e, s, 'plan')"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="onCancel"
          @keydown="(e) => onKeyPlaced(e, s)"
          @focus="selected = s.device"
        >
          <MBridgeIcon :name="iconOf(s)" :size="18" />
          <MHandoffName class="mhpl-dev__name" :name="s.name" :all="names" />
          <span v-if="s.self" class="mhpl-badge mhpl-badge--self">{{ t.selfMark }}</span>
          <span v-else-if="isOffline(s)" class="mhpl-badge">{{ t.offlineMark }}</span>
        </button>
        <button
          v-if="selected === s.device && !(drag && drag.device === s.device && drag.moved)"
          type="button"
          class="mhpl-remove"
          :style="removeStyle(s.device)"
          :aria-label="fillText(t.remove, { name: s.name })"
          v-bind="{ 'data-remove': s.device }"
          @click="unplace(s)"
        ><MBridgeIcon name="x" :size="14" /></button>
      </template>

      <!-- the rectangle being dragged in from the tray -->
      <div v-if="ghost" class="mhpl-dev mhpl-dev--ghost" :class="{ 'mhpl-dev--self': ghost.screen.self }" :style="ghost.style" aria-hidden="true" v-bind="{ 'data-ghost': '' }">
        <MBridgeIcon :name="iconOf(ghost.screen)" :size="18" />
        <MHandoffName class="mhpl-dev__name" :name="ghost.screen.name" :all="names" />
      </div>
    </div>

    <p :id="`${uid}-hint`" class="mhpl-sr">{{ t.deviceHint }}</p>

    <div class="mhpl-bar">
      <div ref="trayEl" class="mhpl-tray" :class="{ 'mhpl-tray--hot': overTray }" role="group" :aria-labelledby="`${uid}-tray`" v-bind="{ 'data-tray': '' }">
        <h3 :id="`${uid}-tray`" class="mhpl-tray__title">{{ t.trayLabel }}</h3>
        <div class="mhpl-tray__list">
          <button
            v-for="s in unplacedScreens"
            :key="s.device"
            type="button"
            class="mhpl-chip"
            :class="devClass(s, 'tray')"
            :aria-label="describe(s, false)"
            :title="t.trayHint"
            v-bind="devData(s, 'tray')"
            @pointerdown="(e) => onDown(e, s, 'tray')"
            @pointermove="onMove"
            @pointerup="onUp"
            @pointercancel="onCancel"
            @keydown="(e) => onKeyTray(e, s)"
          >
            <MBridgeIcon :name="iconOf(s)" :size="16" />
            <MHandoffName class="mhpl-dev__name" :name="s.name" :all="names" />
            <span v-if="s.self" class="mhpl-badge mhpl-badge--self">{{ t.selfMark }}</span>
            <span v-else-if="isOffline(s)" class="mhpl-badge">{{ t.offlineMark }}</span>
          </button>
          <span v-if="!unplacedScreens.length" class="mhpl-tray__empty" v-bind="{ 'data-tray-empty': '' }">{{ t.trayEmpty }}</span>
        </div>
      </div>

      <div class="mhpl-actions">
        <button ref="resetBtn" type="button" class="mhpl-btn" :disabled="!placedScreens.length" @click="askReset" v-bind="{ 'data-reset': '' }">
          <MBridgeIcon name="rotate-ccw" :size="16" />{{ t.reset }}
        </button>
      </div>
    </div>

    <div v-if="confirming" class="mhpl-confirm" role="group" :aria-label="t.resetAsk" @keydown.esc.stop="cancelReset" v-bind="{ 'data-confirm': '' }">
      <p class="mhpl-confirm__text">{{ t.resetAsk }}</p>
      <button ref="cancelBtn" type="button" class="mhpl-btn" @click="cancelReset" v-bind="{ 'data-reset-cancel': '' }">{{ t.resetCancel }}</button>
      <button type="button" class="mhpl-btn mhpl-btn--danger" @click="doReset" v-bind="{ 'data-reset-confirm': '' }">{{ t.resetConfirm }}</button>
    </div>

    <fieldset v-if="selectedScreen && selectedRect" class="mhpl-size" v-bind="{ 'data-size': '' }">
      <legend class="mhpl-size__legend">{{ fillText(t.sizeLabel, { name: selectedScreen.name }) }}</legend>
      <label class="mhpl-field">
        <span>{{ t.widthLabel }}</span>
        <input class="mhpl-num" type="number" inputmode="decimal" min="2" max="500" step="1" :value="cm(selectedRect.width)" @change="(e) => resize(selectedScreen!, 'width', e)" v-bind="{ 'data-width': '' }" />
        <span class="mhpl-unit">{{ t.unitCm }}</span>
      </label>
      <label class="mhpl-field">
        <span>{{ t.heightLabel }}</span>
        <input class="mhpl-num" type="number" inputmode="decimal" min="2" max="500" step="1" :value="cm(selectedRect.height)" @change="(e) => resize(selectedScreen!, 'height', e)" v-bind="{ 'data-height': '' }" />
        <span class="mhpl-unit">{{ t.unitCm }}</span>
      </label>
    </fieldset>

    <p class="mhpl-sr" role="status" aria-live="polite" aria-atomic="true" v-bind="{ 'data-live': '' }">{{ live }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, getCurrentScope, nextTick, onMounted, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { MBridgeIcon } from './bridge-icons'
import MHandoffName from './MHandoffName.vue'
import { fillText, useMPlacementTexts, type MPlacementTexts } from './bridge-texts'
import type { ArrangementLike, PlacedScreenLike, SnapFn, SpatialLike, SpatialScreenLike } from './bridge-types'
import { builtinSnap, fitWorld, sameRect, seamOf, sideOf, worldHolds, type Side, type World } from './placement'
import { NOAIR } from './use'

type Size = { width: number; height: number }
type Form = 'phone' | 'tablet' | 'desktop' | 'tv'
type Origin = 'plan' | 'tray'

const PAD = 16
const MAX_SCALE = 1
const SNAP_PX = 14
const DRAG_PX = 4
const KEY_MM = 10
const FALLBACK = { w: 600, h: 340 }

const props = withDefaults(
  defineProps<{
    spatial?: SpatialLike | null
    texts?: Partial<MPlacementTexts>
    snap?: SnapFn
    defaultSize?: (screen: SpatialScreenLike) => Size
    selfSize?: Size
    formOf?: (screen: SpatialScreenLike) => Form
    height?: number
  }>(),
  { spatial: null, texts: undefined, snap: undefined, defaultSize: undefined, selfSize: undefined, formOf: undefined, height: 340 },
)
const emit = defineEmits<{ place: [device: string, rect: PlacedScreenLike]; unplace: [device: string] }>()

const uid = useId()
const t = useMPlacementTexts(() => props.texts)

// ---- the live state of the spatial
const screens = shallowRef<readonly SpatialScreenLike[]>([])
/** The names shown together: two that only differ by their end keep that end under the ellipsis (`splitNames`). */
const names = computed(() => screens.value.map((s) => s.name))
const selected = shallowRef<string | null>(null)
const live = shallowRef('')
const confirming = shallowRef(false)
const planEl = shallowRef<HTMLElement | null>(null)
const trayEl = shallowRef<HTMLElement | null>(null)
const resetBtn = shallowRef<HTMLButtonElement | null>(null)
const cancelBtn = shallowRef<HTMLButtonElement | null>(null)

function sync() {
  screens.value = props.spatial ? [...props.spatial.screens()] : []
  if (selected.value && !screens.value.some((s) => s.device === selected.value)) selected.value = null
}
const stopSpatial = watch(
  () => props.spatial,
  (sp, _old, onCleanup) => {
    sync()
    if (!sp) return
    const offs = [sp.on('arrangement', sync), sp.on('screens', sync)]
    onCleanup(() => offs.forEach((off) => off()))
  },
  { immediate: true, flush: 'sync' },
)
if (getCurrentScope()) onScopeDispose(stopSpatial)

const placedScreens = computed(() => screens.value.filter((s) => s.placed))
const unplacedScreens = computed(() => screens.value.filter((s) => !s.placed))
const screenOf = (device: string) => screens.value.find((s) => s.device === device)
const isOffline = (s: SpatialScreenLike) => !s.self && s.peer === null
const selectedScreen = computed(() => (selected.value ? (placedScreens.value.find((s) => s.device === selected.value) ?? null) : null))
const selectedRect = computed(() => (selectedScreen.value ? rectOf(selectedScreen.value.device) : null))

function sizeFor(s: SpatialScreenLike): Size {
  const d = props.defaultSize?.(s)
  if (d) return d
  if (s.self && props.selfSize) return props.selfSize
  return { width: 300, height: 190 }
}
function formFor(s: SpatialScreenLike): Form {
  const given = props.formOf?.(s) ?? s.form ?? s.meta?.form
  if (given === 'phone' || given === 'tablet' || given === 'desktop' || given === 'tv') return given
  const r = s.placed ?? sizeFor(s)
  const long = Math.max(r.width, r.height)
  return long < 200 ? 'phone' : long < 350 ? 'tablet' : long >= 900 ? 'tv' : 'desktop'
}
const ICON_OF = { phone: 'smartphone', tablet: 'tablet', desktop: 'monitor', tv: 'tv' } as const
const iconOf = (s: SpatialScreenLike) => ICON_OF[formFor(s)]

// ---- the view: where the world sits in the box
const box = shallowRef({ w: 0, h: 0 })
function measure() {
  const el = planEl.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const w = r.width || el.clientWidth || FALLBACK.w
  const h = r.height || el.clientHeight || props.height || FALLBACK.h
  if (w !== box.value.w || h !== box.value.h) box.value = { w, h }
}
const world = shallowRef<World>(fitWorld([], { width: 300, height: 190 }))
const view = computed(() => {
  const W = box.value.w || FALLBACK.w
  const H = box.value.h || props.height
  const w = world.value
  const scale = Math.min((W - 2 * PAD) / w.w, (H - 2 * PAD) / w.h, MAX_SCALE)
  return { scale, ox: (W - w.w * scale) / 2, oy: (H - w.h * scale) / 2, x0: w.x, y0: w.y }
})
type View = typeof view.value
/** The view a drag keeps from its start to its end, so the rectangle under the pointer never jumps. */
const frozen = shallowRef<View | null>(null)
const v = computed(() => frozen.value ?? view.value)

const committed = computed(() => placedScreens.value.map((s) => s.placed!))
function refit(force: boolean) {
  const rects = committed.value
  if (force || !worldHolds(world.value, rects) || (rects.length === 0) !== emptyWorld) {
    world.value = fitWorld(rects, rects.length ? { width: 300, height: 190 } : sizeFor(screens.value.find((s) => s.self) ?? { device: '', peer: null, name: '', placed: null, self: false }))
    emptyWorld = rects.length === 0
  }
}
let emptyWorld = true
refit(true)
watch([committed, box], () => { if (!drag.value) refit(false) }, { flush: 'sync' })
onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && planEl.value) {
    const ro = new ResizeObserver(() => { measure(); if (!drag.value) refit(true) })
    ro.observe(planEl.value)
    onScopeDispose(() => ro.disconnect())
  }
})

const px = (mm: number, axis: 'x' | 'y') => (axis === 'x' ? v.value.ox + (mm - v.value.x0) * v.value.scale : v.value.oy + (mm - v.value.y0) * v.value.scale)
const mmFromPx = (p: number, axis: 'x' | 'y') => (axis === 'x' ? v.value.x0 + (p - v.value.ox) / v.value.scale : v.value.y0 + (p - v.value.oy) / v.value.scale)
const cssBox = (r: PlacedScreenLike) => ({
  left: `${px(r.x, 'x')}px`,
  top: `${px(r.y, 'y')}px`,
  width: `${r.width * v.value.scale}px`,
  height: `${r.height * v.value.scale}px`,
})

// ---- what is shown: the committed rect, or the draft of the drag
interface Drag {
  device: string
  origin: Origin
  pointerId: number
  startX: number
  startY: number
  /** Where inside the rectangle the pointer holds it, in px. */
  grabX: number
  grabY: number
  moved: boolean
  size: Size
  draft: PlacedScreenLike | null
}
const drag = shallowRef<Drag | null>(null)
const overTray = shallowRef(false)

function rectOf(device: string): PlacedScreenLike | null {
  const d = drag.value
  if (d && d.device === device && d.moved && d.draft && !overTray.value) return d.draft
  return screenOf(device)?.placed ?? null
}
const boxOf = (device: string) => {
  const r = rectOf(device)
  return r ? cssBox(r) : {}
}
const removeStyle = (device: string) => {
  const r = rectOf(device)
  return r ? { left: `${px(r.x + r.width, 'x') - 12}px`, top: `${px(r.y, 'y') - 12}px` } : {}
}
const ghost = computed(() => {
  const d = drag.value
  if (!d || d.origin !== 'tray' || !d.moved || !d.draft || overTray.value) return null
  const screen = screenOf(d.device)
  return screen ? { screen, style: cssBox(d.draft) } : null
})

function devClass(s: SpatialScreenLike, origin: Origin) {
  const d = drag.value
  const dragging = !!d && d.device === s.device && d.moved
  return {
    'mhpl-dev--self': s.self,
    'mhpl-dev--offline': isOffline(s),
    'mhpl-dev--selected': origin === 'plan' && selected.value === s.device,
    'mhpl-dev--dragging': dragging && !overTray.value,
    'mhpl-dev--leaving': dragging && overTray.value && origin === 'plan',
    'mhpl-chip--dragging': dragging && origin === 'tray',
  }
}
const devData = (s: SpatialScreenLike, origin: Origin) => ({
  'data-device': s.device,
  'data-origin': origin,
  'data-self': s.self ? '' : undefined,
  'data-offline': isOffline(s) ? '' : undefined,
})
function describe(s: SpatialScreenLike, placed: boolean) {
  const base = fillText(placed ? t.value.placed : t.value.notPlaced, { name: s.name })
  const marks = [s.self ? t.value.selfMark : '', isOffline(s) ? t.value.offlineMark : ''].filter(Boolean)
  return marks.length ? `${base}, ${marks.join(', ')}` : base
}

// seams between the rectangles as they are drawn now
const displayed = computed(() => {
  const list = placedScreens.value.map((s) => ({ device: s.device, rect: rectOf(s.device)! }))
  const g = drag.value
  if (g && g.origin === 'tray' && g.moved && g.draft && !overTray.value) list.push({ device: g.device, rect: g.draft })
  return list
})
const seams = computed(() => {
  const out: { key: string; vertical: boolean; style: Record<string, string> }[] = []
  const list = displayed.value
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const s = seamOf(list[i]!.rect, list[j]!.rect)
      if (!s) continue
      const key = `${list[i]!.device}|${list[j]!.device}`
      out.push({
        key,
        vertical: s.vertical,
        style: s.vertical
          ? { left: `${px(s.at, 'x') - 2}px`, top: `${px(s.from, 'y')}px`, height: `${(s.to - s.from) * v.value.scale}px` }
          : { left: `${px(s.from, 'x')}px`, top: `${px(s.at, 'y') - 2}px`, width: `${(s.to - s.from) * v.value.scale}px` },
      })
    }
  }
  return out
})

// ---- committing
const snapFn = (): SnapFn => props.snap ?? builtinSnap
const arrangement = (): ArrangementLike => props.spatial?.arrangement() ?? { v: 1, t: 0, screens: {} }
const round = (r: PlacedScreenLike): PlacedScreenLike => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) })

function place(device: string, rect: PlacedScreenLike) {
  props.spatial?.place(rect, device)
  emit('place', device, rect)
  sync()
}
function unplace(s: SpatialScreenLike) {
  props.spatial?.unplace(s.device)
  emit('unplace', s.device)
  sync()
  say(fillText(t.value.announceRemoved, { name: s.name }))
  if (selected.value === s.device) selected.value = null
}

/** Reads out where a device sits now: "{name} : à droite de {other}" for every neighbour it touches. */
function announce(device: string, rect: PlacedScreenLike) {
  const name = screenOf(device)?.name ?? device
  const key: Record<Side, keyof MPlacementTexts> = { right: 'rightOf', left: 'leftOf', below: 'below', above: 'above' }
  const where: string[] = []
  for (const o of screens.value) {
    if (o.device === device || !o.placed) continue
    const side = sideOf(rect, o.placed)
    if (side) where.push(fillText(t.value[key[side]], { other: o.name }))
  }
  say(where.length ? fillText(t.value.announce, { name, where: where.join(', ') }) : fillText(t.value.announceAlone, { name }))
}
function say(text: string) {
  // The same sentence twice in a row must be read twice: a non-breaking space makes the text differ.
  live.value = live.value === text ? `${text} ` : text
}

// ---- pointer
function onDown(e: PointerEvent, s: SpatialScreenLike, origin: Origin) {
  if (drag.value || (e.pointerType === 'mouse' && e.button !== 0)) return
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  const size = origin === 'plan' ? { width: s.placed!.width, height: s.placed!.height } : sizeFor(s)
  const scale = view.value.scale
  frozen.value = view.value
  drag.value = {
    device: s.device,
    origin,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    grabX: origin === 'plan' ? e.clientX - r.left : (size.width * scale) / 2,
    grabY: origin === 'plan' ? e.clientY - r.top : (size.height * scale) / 2,
    moved: false,
    size,
    draft: null,
  }
  overTray.value = false
  if (origin === 'plan') selected.value = s.device
  try { el.setPointerCapture?.(e.pointerId) } catch { /* the pointer is gone: the cancel handler cleans up */ }
}
function inside(r: DOMRect, x: number, y: number) {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}
function onMove(e: PointerEvent) {
  const d = drag.value
  if (!d || e.pointerId !== d.pointerId) return
  if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_PX) return
  const plan = planEl.value?.getBoundingClientRect()
  const tray = trayEl.value?.getBoundingClientRect()
  if (!plan) return
  overTray.value = !!tray && inside(tray, e.clientX, e.clientY)
  const cx = Math.min(plan.right, Math.max(plan.left, e.clientX))
  const cy = Math.min(plan.bottom, Math.max(plan.top, e.clientY))
  const x = mmFromPx(cx - plan.left - d.grabX, 'x')
  const y = mmFromPx(cy - plan.top - d.grabY, 'y')
  const within = Math.round(SNAP_PX / v.value.scale)
  const snapped = snapFn()(arrangement(), d.device, { x, y, width: d.size.width, height: d.size.height }, { within })
  drag.value = { ...d, moved: true, draft: round(snapped) }
}
function endDrag() {
  drag.value = null
  overTray.value = false
  frozen.value = null
  refit(true)
}
function onUp(e: PointerEvent) {
  const d = drag.value
  if (!d || e.pointerId !== d.pointerId) return
  const s = screenOf(d.device)
  const draft = d.draft
  const toTray = overTray.value
  // The commit comes first: the view is fitted again once the plan holds the new rectangle.
  if (s && d.moved) {
    if (toTray) {
      if (d.origin === 'plan') unplace(s)
    } else if (draft) {
      place(d.device, draft)
      announce(d.device, draft)
    }
  }
  endDrag()
}
function onCancel(e: PointerEvent) {
  if (drag.value && e.pointerId === drag.value.pointerId) endDrag()
}
// Escape cancels a drag under way.
function onEscape(e: KeyboardEvent) {
  if (e.key === 'Escape' && drag.value) { e.stopPropagation(); endDrag() }
}
watch(drag, (d, _old, onCleanup) => {
  if (!d) return
  document.addEventListener('keydown', onEscape, true)
  onCleanup(() => document.removeEventListener('keydown', onEscape, true))
})

// ---- keyboard
function onKeyPlaced(e: KeyboardEvent, s: SpatialScreenLike) {
  const rect = s.placed
  if (!rect) return
  const step = e.shiftKey ? 1 : KEY_MM
  const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault()
    unplace(s)
    void nextTick(() => trayEl.value?.querySelector<HTMLElement>(`[data-device="${s.device}"]`)?.focus())
    return
  }
  const m = move[e.key]
  if (!m || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  const next = round(snapFn()(arrangement(), s.device, { ...rect, x: rect.x + m[0], y: rect.y + m[1] }, { within: 0 }))
  if (sameRect(next, rect)) { announce(s.device, rect); return }
  place(s.device, next)
  announce(s.device, next)
}
function onKeyTray(e: KeyboardEvent, s: SpatialScreenLike) {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  const size = sizeFor(s)
  const placed = placedScreens.value.map((o) => o.placed!)
  const x = placed.length ? Math.max(...placed.map((r) => r.x + r.width)) : 0
  const y = placed.length ? Math.min(...placed.map((r) => r.y)) : 0
  const rect = round(snapFn()(arrangement(), s.device, { x, y, ...size }, { within: 0 }))
  place(s.device, rect)
  announce(s.device, rect)
  selected.value = s.device
  void nextTick(() => planEl.value?.querySelector<HTMLElement>(`[data-device="${s.device}"]`)?.focus())
}

// ---- size
const cm = (mm: number) => Math.round(mm) / 10
function resize(s: SpatialScreenLike, axis: 'width' | 'height', e: Event) {
  const rect = s.placed
  const el = e.target as HTMLInputElement
  const value = Number(el.value)
  if (!rect || !Number.isFinite(value)) { el.value = String(cm(rect?.[axis] ?? 0)); return }
  const mm = Math.min(5000, Math.max(20, Math.round(value * 10)))
  const next = round(snapFn()(arrangement(), s.device, { ...rect, [axis]: mm }, { within: 0 }))
  el.value = String(cm(next[axis]))
  if (sameRect(next, rect)) return
  place(s.device, next)
  announce(s.device, next)
}

// ---- reset
async function askReset() {
  confirming.value = true
  await nextTick()
  cancelBtn.value?.focus()
}
async function cancelReset() {
  confirming.value = false
  await nextTick()
  resetBtn.value?.focus()
}
async function doReset() {
  for (const s of placedScreens.value) {
    props.spatial?.unplace(s.device)
    emit('unplace', s.device)
  }
  sync()
  selected.value = null
  confirming.value = false
  await nextTick()
  resetBtn.value?.focus()
}
</script>

<style>
.mhpl {
  --mhpl-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  box-sizing: border-box;
  display: grid;
  gap: 12px;
  color: var(--foreground, #18181b);
  font-size: 14px;
}
.mhpl *,
.mhpl *::before,
.mhpl *::after {
  box-sizing: border-box;
}
.mhpl-plan {
  position: relative;
  overflow: hidden;
  width: 100%;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 18px;
  corner-shape: squircle;
  background:
    linear-gradient(var(--mhpl-grid, color-mix(in srgb, var(--border, #d4d4d8) 45%, transparent)) 1px, transparent 1px) 0 0 / 24px 24px,
    linear-gradient(90deg, var(--mhpl-grid, color-mix(in srgb, var(--border, #d4d4d8) 45%, transparent)) 1px, transparent 1px) 0 0 / 24px 24px,
    var(--muted, #f4f4f5);
  touch-action: none;
}
.mhpl-dev,
.mhpl-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  padding: 2px;
  border: 2px solid var(--mh-device-border, color-mix(in srgb, var(--foreground, #18181b) 35%, transparent));
  border-radius: 8px;
  background: var(--card, #fff);
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1.15;
  text-align: center;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.mhpl-dev {
  position: absolute;
  overflow: hidden;
  transition: left 0.18s var(--mhpl-ease), top 0.18s var(--mhpl-ease), width 0.18s var(--mhpl-ease), height 0.18s var(--mhpl-ease), opacity 0.15s ease;
}
.mhpl-dev--dragging,
.mhpl-dev--ghost {
  z-index: 3;
  box-shadow: 0 6px 18px rgb(0 0 0 / 22%);
  cursor: grabbing;
  transition: none;
}
.mhpl-dev--ghost {
  pointer-events: none;
  opacity: 0.92;
}
.mhpl-dev--leaving {
  opacity: 0.35;
}
.mhpl-dev--self {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 12%, var(--card, #fff));
}
.mhpl-dev--offline {
  border-style: dashed;
  opacity: 0.55;
}
.mhpl-dev--selected:not(.mhpl-dev--self) {
  border-color: var(--foreground, #18181b);
}
.mhpl-dev:focus-visible,
.mhpl-chip:focus-visible,
.mhpl-btn:focus-visible,
.mhpl-remove:focus-visible,
.mhpl-num:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mhpl-dev__name {
  max-width: 100%;
  overflow: hidden;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mhpl-badge {
  max-width: 100%;
  padding: 0 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--muted, #f4f4f5);
  color: var(--muted-foreground, #71717a);
  font-size: 10.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mhpl-badge--self {
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
}
.mhpl-seam {
  position: absolute;
  z-index: 2;
  border-radius: 2px;
  background: var(--mh-seam, var(--chart-2, #16a34a));
  box-shadow: 0 0 8px color-mix(in srgb, var(--mh-seam, var(--chart-2, #16a34a)) 70%, transparent);
  pointer-events: none;
}
.mhpl-seam--v {
  width: 4px;
}
.mhpl-seam--h {
  height: 4px;
}
.mhpl-remove {
  position: absolute;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 50%;
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
  cursor: pointer;
}
.mhpl-remove::after {
  content: '';
  position: absolute;
  inset: -10px;
}
.mhpl-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 12px;
}
.mhpl-tray {
  flex: 1;
  min-width: 200px;
  padding: 8px 10px 10px;
  border: 1px dashed var(--border, #d4d4d8);
  border-radius: 14px;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.mhpl-tray--hot {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 10%, transparent);
}
.mhpl-tray__title {
  margin: 0 0 6px;
  color: var(--muted-foreground, #71717a);
  font-size: 12px;
  font-weight: 650;
}
.mhpl-tray__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.mhpl-tray__empty {
  color: var(--muted-foreground, #71717a);
  font-size: 13px;
}
.mhpl-chip {
  flex-direction: row;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
}
.mhpl-chip--dragging {
  opacity: 0.45;
}
.mhpl-actions {
  display: flex;
  align-items: flex-start;
}
.mhpl-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 12px;
  background: var(--card, #fff);
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.mhpl-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.mhpl-btn--danger {
  border-color: transparent;
  background: var(--mh-bad, var(--destructive, #dc2626));
  color: #fff;
}
.mhpl-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--mh-bad, var(--destructive, #dc2626));
  border-radius: 14px;
}
.mhpl-confirm__text {
  flex: 1;
  min-width: 180px;
  margin: 0;
  font-weight: 600;
}
.mhpl-size {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0;
  padding: 8px 12px 10px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 14px;
}
.mhpl-size__legend {
  padding: 0 6px;
  font-weight: 650;
}
.mhpl-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.mhpl-num {
  width: 84px;
  min-height: 44px;
  padding: 0 10px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 10px;
  background: var(--background, #fff);
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
}
.mhpl-unit {
  color: var(--muted-foreground, #71717a);
}
.mhpl-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (hover: hover) {
  .mhpl-dev:hover,
  .mhpl-chip:hover {
    border-color: var(--foreground, #18181b);
  }
  .mhpl-btn:hover:not(:disabled) {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
  }
}
.mhpl-dev[data-gos-air],
.mhpl-chip[data-gos-air] {
  border-color: var(--foreground, #18181b);
}
.mhpl-btn[data-gos-air]:not(:disabled) {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
}
@media (prefers-reduced-motion: reduce) {
  .mhpl-dev,
  .mhpl-tray {
    transition: none;
  }
}
</style>

<!--
  MFloat — a floating window drawn over a view (map, 3D scene…). Mastok only draws it: every behaviour comes from the
  panels layer of gesture-os (`gesture-os/panels`): drag by the title bar with edge snapping, collapse (double tap, Enter),
  pin, opacity, resize by the grip (pointer and arrows), keyboard moves, automatic placement and keep-out zones, obstacles
  (`v-float-obstacle`: elements no window covers, that windows slide along and stick to), Escape pressed quickly twice
  (every window collapses) and three times (the windows the app can open again close: `reopenable`, or a button marked
  `v-float-opener="id"`), z-order, draft versus saved layout, persistence. The app owns the controller (`providePanels(...)`, or its own
  `provide(panelsKey, panels)`) and the store behind it; MFloat reads and drives one panel of it, `id`.

  Put it in a positioned parent (the host zone that bounds the windows). It renders nothing while its panel is hidden
  (`panel.show()` / `toggle()` reopen it) and stays invisible until gesture-os has measured it (`data-gos-ready`).

  Props (see README for the full table)
  - id (required) title subtitle subtitleFolded icon size color
  - width fit scrollable resize heightMode minWidth defaultPosition side arrangeOrder
  - closable pinnable opacity resettable collapsible tapToCollapse reopenable padded open texts
  - place (`'page' | 'view'`): the window may leave its host (see "A window that leaves its window")

  Events  update:open · close (the ✕, or the third quick Escape: hide the window the same way) · change (moved, resized or reset: a page can re-measure)
          refused (a move, resize or grow gesture-os cut short or refused: its `PanelRefusal`; the window already shows it, see Feedback)
  Feedback  A refused keyboard step, grow or resize gives a short "bump" towards the blocked side (`data-mf-bump` on the root,
          a few px of `translate` then back, 220 ms), at the host's edge or an obstacle. A pointer drag held against the host's edge bumps once per contact and
          tints that side's border while it is held (`data-mf-edge`). `prefers-reduced-motion`: no movement, a brief border flash.
  CSS     --mf-title-max: the title's widest share of the heading (default 100%, e.g. `55%` keeps room for the subtitle).
          `.m-float__fill` on the slot's child (or the only child of an unpadded window) fills the height the user chose.
  A window that leaves its window  With `place`, a window pulled by its bar past the edge of its host (an application's window of a
          free `gesture-os/space` page) leaves it and becomes an element of the page; pulled back over the host, it returns. The app
          gives the controller the place it received: `providePanels({ place: ctx.place })`. Out, `usePanel` returns `outEl` and the
          root is drawn there by a `<Teleport>` (the node is moved, never made again: the slot's state, the focus, whatever is
          registered stay); gesture-os writes `data-gos-out` on it and `data-gos-handle` on the bar (the page moves the element by the
          bar; a button, `[data-gos-no-drag]`, does not). Out: `position: relative` (the page places the frame), no maximum size tied to
          the host, no transition of its position, no edge cue (`data-mf-bump`, `data-mf-edge`), and no pin button (a pinned window
          does not leave, and the pin means nothing out there). Collapsing, closing, the opacity and the size grip keep working. Without
          `place` (or without a controller `place`), nothing changes.
  Slots   default ({ state, sized }) · actions (header buttons, before the built-in ones: give them the class
          `m-float__btn` and the attribute `data-gos-no-drag`) · icon
  Expose  { panel, state, el }

  ```vue
  <MFloat id="layers" title="Layers" :icon="Layers" side="r" @close="…"><LayerList /></MFloat>
  ```
-->
<template>
  <Portal :on="!!place" :to="outEl" :disabled="!outEl">
  <div
    v-if="shown"
    ref="rootEl"
    class="m-float"
    :class="[
      `m-float--${size}`,
      { 'm-float--max': heightMode === 'max', 'm-float--bare': !padded, 'm-float--fit': !!fit, 'm-float--leaving': leaving, 'm-float--grip-edge': gripShown && state.collapsed },
    ]"
    :style="rootStyle"
    v-bind="{ 'data-m-density': densityAttr(density) }"
    role="group"
    :aria-label="title"
  >
    <!-- Title bar: the drag handle (gesture-os). Buttons and [data-gos-no-drag] never start a drag. -->
    <div
      ref="barEl"
      class="m-float__bar"
      :style="barStyle"
      @pointerdown="onBarDown"
      @click="onBarClick"
    >
      <span v-if="icon || $slots.icon" class="m-float__icon text-muted-foreground">
        <slot name="icon"><component :is="icon" v-if="icon" :size="metrics.icon" /></slot>
      </span>
      <span class="m-float__heading">
        <span class="m-float__title">{{ title }}</span>
        <span
          v-if="subtitle"
          class="m-float__sub text-muted-foreground"
          :class="{ 'm-float__sub--off': subtitleFolded && !state.collapsed }"
        >{{ subtitle }}</span>
      </span>

      <div class="m-float__actions" v-bind="NO_DRAG">
        <slot name="actions" />

        <!-- ↶ : its room opens and closes with it, so nothing jumps. -->
        <span v-if="resettable" class="m-float__reveal" :class="{ 'm-float__reveal--on': canReset }" :inert="!canReset">
          <span class="m-float__reveal-in">
            <button
              type="button"
              class="m-float__btn"
              :aria-label="fill(t.resetLabel)"
              :title="t.reset"
              :tabindex="canReset ? 0 : -1"
              v-bind="NO_DRAG"
              @click="reset"
            >
              <MFloatIcon name="undo-2" :size="metrics.btnIcon" />
            </button>
          </span>
        </span>

        <button
          v-if="collapsible"
          type="button"
          class="m-float__btn"
          :aria-expanded="!state.collapsed"
          :aria-label="fill(state.collapsed ? t.expandLabel : t.collapseLabel)"
          :title="state.collapsed ? t.expand : t.collapse"
          v-bind="NO_DRAG"
          @click="panel.collapse()"
        >
          <MFloatIcon name="chevron-down" :size="metrics.btnIcon" class="m-float__chev" />
        </button>

        <button
          v-if="opacity"
          ref="opacityBtn"
          type="button"
          class="m-float__btn"
          aria-haspopup="dialog"
          :aria-expanded="opacityOpen"
          :aria-label="fill(t.opacityLabel)"
          :title="t.opacity"
          v-bind="NO_DRAG"
          @click="toggleOpacity"
        >
          <MFloatIcon name="eye-dashed" :size="metrics.btnIcon" />
        </button>

        <button
          v-if="pinnable && !state.out"
          type="button"
          class="m-float__btn"
          :aria-pressed="state.pinned"
          :aria-label="fill(t.lockLabel)"
          :title="state.pinned ? t.locked : t.lock"
          v-bind="NO_DRAG"
          @click="panel.pin()"
        >
          <MFloatIcon :name="state.pinned ? 'lock' : 'lock-open'" :size="metrics.btnIcon" />
        </button>

        <button
          v-if="closable"
          type="button"
          class="m-float__btn"
          :aria-label="fill(t.closeLabel)"
          :title="t.close"
          v-bind="NO_DRAG"
          @click="close"
        >
          <MFloatIcon name="x" :size="metrics.btnIcon" />
        </button>
      </div>
    </div>

    <!-- Content. Collapsing animates grid-template-rows 1fr → 0fr: no height to measure. -->
    <div class="m-float__body">
      <div ref="contentEl" class="m-float__content">
        <div class="m-float__inner" :class="{ 'm-float__inner--padded': padded }">
          <slot :state="state" :sized="sized" />
        </div>
      </div>
    </div>

    <!-- Grip: gesture-os handles the pointer and the arrows on it. Absent while pinned or `resize: none`. While collapsed it only changes the width and sits on the title bar's right edge. -->
    <Transition name="m-float-grip">
      <MResizeHandle
        v-if="gripShown"
        ref="gripComp"
        corner="r"
        :keyboard="false"
        :axis="state.collapsed || resizeMode === 'x' ? 'x' : 'xy'"
        :edge="state.collapsed"
        :active="state.resizing"
        :label="fill(t.resizeLabel)"
        :style="{ '--mf-grip': `${metrics.grip}px` }"
      />
    </Transition>

    <!-- Opacity: a native range in a small popover, teleported to the body (not part of the window: moving the
         slider never drags it). Closed by an outside press, Escape, or the window going away. -->
    <Teleport to="body">
      <div
        v-if="opacityOpen"
        ref="popEl"
        class="m-float__pop bg-popover text-popover-foreground"
        role="dialog"
        :aria-label="fill(t.opacityLabel)"
        v-bind="{ ...NO_DRAG, 'data-m-density': densityAttr(density) }"
        :style="popStyle"
        @keydown.esc.stop="closeOpacity(true)"
      >
        <label class="m-float__pop-row">
          <span class="m-float__pop-label">{{ t.opacity }}</span>
          <span class="m-float__pop-value">{{ opacityPercent }} %</span>
          <input
            class="m-float__range"
            type="range"
            :min="minOpacityPercent"
            max="100"
            step="5"
            :value="opacityPercent"
            :aria-label="fill(t.opacityLabel)"
            @input="onOpacityInput"
          />
        </label>
      </div>
    </Teleport>
  </div>
  </Portal>
</template>

<script setup lang="ts">
import { densityAttr, useMastokDensity, type MastokDensity } from './density'
import { computed, h, inject, nextTick, onBeforeUnmount, ref, Teleport, watch, type Component, type FunctionalComponent } from 'vue'
import { panelsKey, usePanel } from 'gesture-os/panels/vue'
import type { PanelDef, PanelEdge, PanelRefusal, PanelsDismissal } from 'gesture-os/panels'
import MResizeHandle from './MResizeHandle.vue'
import { MFloatIcon } from './icons'
import { fillText, useMFloatTexts, type MFloatTexts } from './texts'
import { NO_DRAG, type MFloatColor, type MFloatDefaultPosition, type MFloatHeightMode, type MFloatResize, type MFloatSize } from './types'

const props = withDefaults(
  defineProps<{
    /** Panel id (required, stable): the key of the saved layout. */
    id: string
    title: string
    /** Text beside the title. */
    subtitle?: string
    /** Show the subtitle only while the window is collapsed. */
    subtitleFolded?: boolean
    /** An icon component (any Lucide package, or your own). Use the `icon` slot for a name-based wrapper. */
    icon?: Component
    /** `sm` = 36 px bar, `md` = 40 px, `lg` = 48 px. */
    size?: MFloatSize
    /** Tints the title bar. */
    color?: MFloatColor
    /** Default width in px. */
    width?: number
    /** Width to content (at least `width`, at most 720 px, or `{ max }`). */
    fit?: boolean | { max: number }
    /** Content made to scroll: the grip sets the height too (`resize: 'xy'`). */
    scrollable?: boolean
    /** Explicit grip behaviour; wins over `scrollable` and `heightMode`. */
    resize?: MFloatResize
    /** `fixed`: a chosen height is the height. `max`: it is only a ceiling and the window shrinks with its content. */
    heightMode?: MFloatHeightMode
    /** Smallest width: a number, or `content` (measured: nothing is clipped or scrolls sideways). */
    minWidth?: number | 'content'
    defaultPosition?: MFloatDefaultPosition
    /** Shortcut for `defaultPosition`: `l` = top left, `r` = top right, 8 px from the edges. */
    side?: 'l' | 'r'
    /** Automatic placement order: smaller = placed first, so it keeps its wanted place. */
    arrangeOrder?: number
    closable?: boolean
    pinnable?: boolean
    /** The opacity button. */
    opacity?: boolean
    /** The ↶ button (shown only while the window has a chosen place or size). */
    resettable?: boolean
    /** The collapse button, the double tap and Enter on the bar, and the double Escape. `false`: none of them collapses it. */
    collapsible?: boolean
    /** A plain tap on the title bar collapses / expands (never after a drag). */
    tapToCollapse?: boolean
    /** The app can open this window again (a button, a menu): the third quick Escape closes it (`close`). Marking the
     *  opening button with `v-float-opener="id"` does the same without this prop. */
    reopenable?: boolean
    /** Inner padding of the content (10 / 10 / 16). Off for content that brings its own padding and scroll. */
    padded?: boolean
    /** Expanded (`v-model:open`). Optional: unbound, the panel's own state rules. */
    open?: boolean
    /** Texts of this window (over `provideMFloatTexts`, over the language's texts). */
    texts?: Partial<MFloatTexts>
    /** The layer the window takes when it leaves its host (`gesture-os/panels` `place`): `page` or `view`. The controller needs a place (`providePanels({ place: ctx.place })`). Absent: it never leaves. */
    place?: 'page' | 'view'
    /** `'compact'`: a 28 px title bar and 22 px buttons for a fine pointer (default: `createMastok`'s, else comfortable). */
    density?: MastokDensity
  }>(),
  {
    subtitle: undefined,
    subtitleFolded: false,
    icon: undefined,
    size: 'sm',
    color: undefined,
    width: 280,
    fit: false,
    scrollable: false,
    resize: undefined,
    heightMode: 'fixed',
    minWidth: 'content',
    defaultPosition: undefined,
    side: undefined,
    arrangeOrder: 0,
    closable: true,
    pinnable: true,
    opacity: true,
    resettable: true,
    collapsible: true,
    tapToCollapse: false,
    reopenable: false,
    padded: true,
    open: undefined,
    texts: undefined,
    place: undefined,
    density: undefined,
  },
)
const density = useMastokDensity(() => props.density)

const emit = defineEmits<{ 'update:open': [open: boolean]; close: []; change: []; refused: [refusal: PanelRefusal] }>()
defineSlots<{
  default?(props: { state: import('gesture-os/panels').PanelState; sized: boolean }): unknown
  actions?(): unknown
  icon?(): unknown
}>()

/** `<Teleport>` while the window can leave its host (`place`), else a plain pass-through (a single root, the DOM it always had). */
const Portal: FunctionalComponent<{ on: boolean; to: HTMLElement | null; disabled: boolean }> = (p, { slots }) => {
  const content = slots.default?.() ?? []
  return p.on ? h(Teleport, { to: p.to ?? 'body', disabled: p.disabled }, content) : content[0]
}
Portal.props = ['on', 'to', 'disabled']

const TINTS = { success: 'var(--chart-2)', warning: 'var(--chart-4)', danger: 'var(--destructive)' } as const

/** Sizes. The corner radius is `--mf-radius`, in the style: the grip's arc reads it too. */
const METRICS = {
  sm: { icon: 14, btnIcon: 16, grip: 36 },
  md: { icon: 15, btnIcon: 17, grip: 44 },
  lg: { icon: 16, btnIcon: 18, grip: 44 },
} as const
const metrics = computed(() => METRICS[props.size])

const t = useMFloatTexts(() => props.texts)
const fill = (text: string) => fillText(text, props.title)

const rootEl = ref<HTMLElement | null>(null)
const barEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const gripComp = ref<InstanceType<typeof MResizeHandle> | null>(null)
const gripEl = computed<HTMLElement | null>(() => (gripComp.value?.$el as HTMLElement | undefined) ?? null)

const resizeMode = computed<MFloatResize>(() => props.resize ?? (props.scrollable || props.heightMode === 'max' ? 'xy' : 'x'))
/** The grip is there unless pinned or `resize: 'none'` (collapsed too: then it only changes the width). */
const gripShown = computed(() => resizeMode.value !== 'none' && !state.value.pinned)
const position = computed<MFloatDefaultPosition | undefined>(
  () => props.defaultPosition ?? (props.side ? { anchor: props.side === 'r' ? 'top-right' : 'top-left', x: 8, y: 8 } : undefined),
)

const def = computed<PanelDef>(() => ({
  id: props.id,
  width: props.width,
  fit: props.fit === true ? { max: 720 } : props.fit || false,
  resize: resizeMode.value,
  minWidth: props.minWidth,
  defaultPosition: position.value,
  arrangeOrder: props.arrangeOrder,
  collapsible: props.collapsible,
  reopenable: props.reopenable,
  place: props.place,
}))

/* All the behaviour: gesture-os writes position, size, z-index, opacity and the data-gos-* attributes on the root. */
const { panel, state, outEl } = usePanel(() => def.value, { root: rootEl, bar: barEl, resize: gripEl, content: contentEl })
const panels = inject(panelsKey)!

const sized = computed(() => state.value.height !== null)
const canReset = computed(() => !state.value.auto || state.value.width !== null || state.value.height !== null)

const barStyle = computed(() =>
  props.color ? { background: `color-mix(in srgb, ${TINTS[props.color]} 24%, var(--mf-glass-muted))` } : undefined,
)
/** `heightMode: 'max'`: the chosen height only caps the window (CSS gives it `height: auto !important`). */
const rootStyle = computed(() =>
  props.heightMode === 'max' && state.value.height !== null && !state.value.collapsed
    ? { maxHeight: `min(${state.value.height}px, calc(100% - 16px))` }
    : undefined,
)

// --- closing: the window stays mounted while it fades out (`.m-float--leaving`), then goes ----------------------------
// Without a CSS animation (reduced motion, no stylesheet, tests) it goes at once.
const shown = ref(state.value.visible)
const leaving = ref(false)
let leaveEnd: (() => void) | null = null
function cancelLeave() {
  leaveEnd?.()
  leaveEnd = null
}
watch(
  () => state.value.visible,
  async (visible) => {
    cancelLeave()
    if (visible) {
      shown.value = true
      leaving.value = false
      return
    }
    const el = rootEl.value
    if (!el) {
      shown.value = false
      return
    }
    leaving.value = true
    await nextTick()
    const style = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null
    const ms = style ? Math.max(...style.animationDuration.split(',').map((d) => (parseFloat(d) || 0) * (d.includes('ms') ? 1 : 1000))) : 0
    if (state.value.visible) return // reopened during the tick
    if (!(ms > 0) || style!.animationName === 'none') {
      shown.value = false
      leaving.value = false
      return
    }
    const finish = () => {
      clearTimeout(timer)
      el.removeEventListener('animationend', onEnd)
      leaveEnd = null
      if (!state.value.visible) shown.value = false
      leaving.value = false
    }
    const onEnd = (e: Event) => e.target === el && finish()
    const timer = setTimeout(finish, ms + 100)
    el.addEventListener('animationend', onEnd)
    leaveEnd = () => {
      clearTimeout(timer)
      el.removeEventListener('animationend', onEnd)
    }
  },
)

// --- open (v-model:open) ------------------------------------------------------------------------------------------
if (props.open !== undefined && props.open === state.value.collapsed) panel.collapse(!props.open)
watch(
  () => props.open,
  (open) => {
    if (open !== undefined && open === state.value.collapsed) panel.collapse(!open)
  },
)
watch(
  () => state.value.collapsed,
  (collapsed) => emit('update:open', !collapsed),
)

// --- change: moved, resized or reset (not on every frame of a drag) -----------------------------------------------
const offs = [
  panel.on('move', () => !state.value.dragging && !state.value.resizing && emit('change')),
  panel.on('resize', () => !state.value.dragging && !state.value.resizing && emit('change')),
]
watch(
  () => [state.value.dragging, state.value.resizing] as const,
  ([dragging, resizing], [wasDragging, wasResizing]) => {
    if ((wasDragging && !dragging) || (wasResizing && !resizing)) emit('change')
  },
)

// --- refused: a bump towards the blocked side, an edge cue while a drag is held against it ---------------------------
// `data-mf-bump="<edge>"` marks a bump in progress (a Web Animation of the `translate` property: it composes with the
// `transform` gesture-os writes inline and ends at exactly 0, so the window is back where it was);
// `data-mf-edge="<edge>"` tints that side's border while a pointer drag stays pushed against it (and, with reduced motion,
// stands in for the bump for a moment).
const BUMP_MS = 220
const EDGE_HOLD_MS = 160
const FLASH_MS = 400
const BUMPS: Record<PanelEdge, [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
let bumpTimer: ReturnType<typeof setTimeout> | undefined
let edgeTimer: ReturnType<typeof setTimeout> | undefined
let bumping = false

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function bump(edge: PanelEdge, px: number) {
  const el = rootEl.value
  // Out of its host there is no edge to bump on.
  if (state.value.out) return
  // One bump at a time: a held key repeats faster than the animation, and restarting it every time would shake.
  if (!el || bumping) return
  bumping = true
  if (reducedMotion()) {
    holdEdge(edge, FLASH_MS)
  } else if (typeof el.animate === 'function') {
    const [dx, dy] = BUMPS[edge]
    el.animate(
      [{ translate: '0 0' }, { translate: `${dx * px}px ${dy * px}px`, offset: 0.4 }, { translate: '0 0' }],
      { duration: BUMP_MS, easing: 'cubic-bezier(0.3, 0.8, 0.25, 1)' },
    )
  }
  el.setAttribute('data-mf-bump', edge)
  bumpTimer = setTimeout(() => {
    bumping = false
    rootEl.value?.removeAttribute('data-mf-bump')
  }, BUMP_MS)
}
function holdEdge(edge: PanelEdge, ms = EDGE_HOLD_MS) {
  if (state.value.out) return
  rootEl.value?.setAttribute('data-mf-edge', edge)
  clearTimeout(edgeTimer)
  edgeTimer = setTimeout(releaseEdge, ms)
}
function releaseEdge() {
  clearTimeout(edgeTimer)
  rootEl.value?.removeAttribute('data-mf-edge')
}
const offRefused = panels.on('refused', (r: PanelRefusal) => {
  if (r.id !== props.id) return
  emit('refused', r)
  if (r.source === 'pointer') {
    if (!reducedMotion()) holdEdge(r.edge)
    if (r.fresh) bump(r.edge, 3)
  } else bump(r.edge, 4)
})
watch(
  () => state.value.dragging || state.value.resizing,
  (busy) => busy || releaseEdge(),
)
// The edge cue and the bump are the host's: leaving it ends them.
watch(
  () => state.value.out,
  (out) => out && releaseEdge(),
)

// --- Escape pressed quickly three times: gesture-os hid the window, the page closes it as after the ✕ ------------------
const offDismissed = panels.on('dismissed', (d: PanelsDismissal) => {
  if (d.action === 'hide' && d.ids.includes(props.id)) emit('close')
})

// --- actions ------------------------------------------------------------------------------------------------------
function close() {
  panel.hide()
  emit('close')
}
function reset() {
  panel.resetPosition()
  panel.resetSize()
  emit('change')
}

// A tap on the bar (never after a drag: gesture-os does not swallow the click, so the travel is checked here).
let downAt: { x: number; y: number } | null = null
function onBarDown(e: PointerEvent) {
  downAt = { x: e.clientX, y: e.clientY }
}
function onBarClick(e: MouseEvent) {
  if (!props.tapToCollapse || !props.collapsible) return
  if ((e.target as Element).closest('button, a, input, select, textarea, [data-gos-no-drag]')) return
  // The second press of a double tap is gesture-os's own (it toggles too).
  if (e.detail >= 2) return
  const slop = panels.config.dragPx ?? 8
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > slop) return
  panel.collapse()
}

// --- opacity popover ----------------------------------------------------------------------------------------------
const opacityBtn = ref<HTMLElement | null>(null)
const popEl = ref<HTMLElement | null>(null)
const opacityOpen = ref(false)
const popPos = ref({ top: 0, left: 0 })
const POP_WIDTH = 220
const minOpacityPercent = Math.round(panels.config.minOpacity * 100)
const opacityPercent = computed(() => Math.round(state.value.opacity * 100))
const popStyle = computed(() => ({ top: `${popPos.value.top}px`, left: `${popPos.value.left}px`, width: `${POP_WIDTH}px` }))

function placePop() {
  const r = opacityBtn.value?.getBoundingClientRect()
  if (!r) return
  const vw = document.documentElement.clientWidth
  popPos.value = {
    top: Math.round(r.bottom + 6),
    left: Math.round(Math.min(Math.max(8, r.right - POP_WIDTH), Math.max(8, vw - POP_WIDTH - 8))),
  }
}
function onOpacityInput(e: Event) {
  panel.setOpacity(Number((e.target as HTMLInputElement).value) / 100)
}
function onOutside(e: Event) {
  const target = e.target as Node
  if (popEl.value?.contains(target) || opacityBtn.value?.contains(target)) return
  closeOpacity()
}
function onKeyEsc(e: KeyboardEvent) {
  if (e.key === 'Escape') closeOpacity(true)
}
function openOpacity() {
  placePop()
  opacityOpen.value = true
  document.addEventListener('pointerdown', onOutside, true)
  document.addEventListener('keydown', onKeyEsc, true)
  window.addEventListener('resize', onWindowResize)
  void nextTick(() => popEl.value?.querySelector('input')?.focus({ preventScroll: true }))
}
function closeOpacity(refocus = false) {
  if (!opacityOpen.value) return
  opacityOpen.value = false
  document.removeEventListener('pointerdown', onOutside, true)
  document.removeEventListener('keydown', onKeyEsc, true)
  window.removeEventListener('resize', onWindowResize)
  if (refocus) opacityBtn.value?.focus()
}
const toggleOpacity = () => (opacityOpen.value ? closeOpacity() : openOpacity())
const onWindowResize = () => closeOpacity()

// The popover follows the window when it moves (keys, other windows making room), and closes when it hides or drags.
watch(
  () => [state.value.x, state.value.y, state.value.width, state.value.height, state.value.collapsed] as const,
  () => opacityOpen.value && void nextTick(placePop),
)
watch(
  () => [state.value.visible, state.value.dragging, state.value.collapsed] as const,
  ([visible, dragging, collapsed]) => {
    if (!visible || dragging || collapsed) closeOpacity()
  },
)
onBeforeUnmount(() => {
  cancelLeave()
  closeOpacity()
  clearTimeout(bumpTimer)
  clearTimeout(edgeTimer)
  offRefused()
  offDismissed()
  offs.forEach((off) => off())
})

defineExpose({ panel, state, el: rootEl })
</script>

<style>
/* Not scoped: the `actions` slot's buttons (m-float__btn) and the app's own rules reach the window's parts. Plain CSS
   (no preprocessor) so a consumer needs nothing but Vite. Theme variables only: --foreground --muted --card --accent
   --border --ring --muted-foreground --popover --popover-foreground --chart-2 --chart-4 --destructive. */
.m-float {
  /* Sizes. */
  --mf-radius: 16px;
  --mf-bar: 36px;
  --mf-bar-pad: 10px;
  --mf-btn: 32px;
  --mf-title: 13px;
  --mf-sub: 12px;
  --mf-gap: 6px;
  /* One set of glass variables, from the theme. An app may set --glass-filter / --glass-shadow (per theme). */
  --mf-glass-muted: color-mix(in srgb, var(--muted) 52%, transparent);
  --mf-glass-card: color-mix(in srgb, var(--card) 40%, transparent);
  --mf-glass-accent: color-mix(in srgb, var(--accent) 68%, transparent);
  --mf-glass: color-mix(in srgb, var(--card) 58%, transparent);
  --mf-shadow: var(--glass-shadow, 0 12px 32px rgb(0 0 0 / 0.38), inset 0 1px 0 rgb(255 255 255 / 0.07));
  --mf-shadow-lifted: var(--glass-shadow-lifted, 0 16px 40px rgb(0 0 0 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.07));

  position: absolute;
  top: 0;
  left: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-width: calc(100% - 16px);
  max-height: calc(100% - 16px);
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-radius: var(--mf-radius);
  background: var(--mf-glass);
  color: var(--foreground);
  box-shadow: var(--mf-shadow);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  /* The host overlay may let clicks through; windows catch them. */
  pointer-events: auto;
  /* Nothing shows before gesture-os has measured and placed it: no flash at the top left. */
  visibility: hidden;
}

.m-float--md {
  --mf-radius: 18px;
  --mf-bar: 40px;
  --mf-bar-pad: 13px;
  --mf-btn: 36px;
  --mf-title: 14px;
  --mf-sub: 13px;
  --mf-gap: 7px;
}

.m-float--lg {
  --mf-radius: 20px;
  --mf-bar: 48px;
  --mf-bar-pad: 16px;
  --mf-btn: 40px;
  --mf-title: 15px;
  --mf-sub: 13px;
  --mf-gap: 8px;
}

/* Compact (asked for, a fine pointer only). The same specificity as the size classes above, and after them. */
@media (pointer: fine) {
  .m-float:where([data-m-density='compact']) {
    --mf-bar: 28px;
    --mf-bar-pad: 9px;
    --mf-btn: 22px;
    --mf-title: 12px;
    --mf-sub: 11px;
    --mf-gap: 6px;
  }
}

.m-float[data-gos-ready] {
  visibility: visible;
  /* Fades in once placed. Only `from`: it ends on whatever opacity the user chose. */
  animation: m-float-in 0.18s ease-out;
}

@keyframes m-float-in {
  from {
    opacity: 0;
  }
}

/* Closing: fades out where it is (gesture-os leaves the root's inline position alone while it leaves). Only `to`:
   it starts from whatever opacity the user chose. */
.m-float.m-float--leaving {
  animation: m-float-out 0.18s ease-in forwards;
  pointer-events: none;
}

@keyframes m-float-out {
  to {
    opacity: 0;
  }
}

/* A window that moves to make room glides; never while dragged or resized by hand, nor on its first placement
   (data-gos-animate comes two frames after the measure). */
.m-float[data-gos-animate]:not([data-gos-dragging]):not([data-gos-resizing]):not([data-gos-out]) {
  transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.m-float[data-gos-dragging],
.m-float[data-gos-resizing] {
  box-shadow: var(--mf-shadow-lifted);
}

.m-float[data-gos-resizing],
.m-float[data-gos-resizing] * {
  user-select: none;
  -webkit-user-select: none;
}

/* Out of its host (`place`): an element of the page, which places the frame and measures its content. Same glass, shadow and
   corners; nothing ties its size to the host any more, and gesture-os writes no transform nor z-index. */
.m-float[data-gos-out] {
  position: relative;
  top: auto;
  left: auto;
  max-width: none;
  max-height: none;
  transition: none;
}

/* Heights: a chosen height is only a ceiling (the inline max-height from MFloat), the window follows its content. */
.m-float--max {
  height: auto !important;
}

/* Without backdrop blur (old browsers) a translucent ground would make text unreadable over a busy view. */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .m-float {
    --mf-glass-muted: var(--muted);
    --mf-glass-card: var(--card);
    --mf-glass-accent: var(--accent);
    --mf-glass: var(--card);
  }
}

/* ---- Title bar ---- */
.m-float__bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: var(--mf-gap);
  min-height: var(--mf-bar);
  padding: 0 4px 0 var(--mf-bar-pad);
  transition: padding-right 0.25s ease;
  border-bottom: 1px solid color-mix(in srgb, var(--foreground) 8%, transparent);
  background: var(--mf-glass-muted);
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  /* Without it a touch browser reads the drag as a page scroll. */
  touch-action: none;
}

.m-float__bar:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}

.m-float[data-gos-pinned] .m-float__bar {
  cursor: default;
}

.m-float[data-gos-dragging] .m-float__bar {
  cursor: grabbing;
}

.m-float__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
}

.m-float__heading {
  /* Its text never counts in the window's min-content width (the bar's min-content is its buttons): a stored width
     can then never be pushed up by a long title. `flex-basis: 0` + `contain: inline-size` make the heading contribute
     nothing to intrinsic sizing; it takes whatever the buttons leave. Not for `fit` windows, below. */
  flex: 1 1 0;
  min-width: 0;
  contain: inline-size;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

/* A `fit` window is as wide as its content (width: max-content): the heading keeps its natural width there. */
.m-float--fit .m-float__heading {
  flex: 1 1 auto;
  contain: none;
}

.m-float__title {
  /* The title keeps its room (up to --mf-title-max of the heading); the subtitle gives way first. */
  flex: 0 0 auto;
  max-width: var(--mf-title-max, 100%);
  min-width: 0;
  overflow: hidden;
  font-size: var(--mf-title);
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--foreground);
}

.m-float__sub {
  flex: 0 100 auto;
  min-width: 0;
  overflow: hidden;
  font-size: var(--mf-sub);
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: opacity 0.2s ease;
}

.m-float__sub--off {
  opacity: 0;
}

.m-float__actions {
  flex: none;
  display: flex;
  align-items: center;
}

.m-float__btn {
  flex: none;
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--mf-btn);
  height: var(--mf-btn);
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted-foreground);
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.m-float--md .m-float__btn {
  border-radius: 9px;
}

.m-float--lg .m-float__btn {
  border-radius: 12px;
}

.m-float__btn:hover,
.m-float__btn[data-gos-air] {
  background: var(--mf-glass-accent);
  color: var(--foreground);
}

.m-float__btn:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}

.m-float__btn[aria-pressed='true'] {
  color: var(--foreground);
}

.m-float__svg {
  display: block;
}

.m-float__chev {
  transition: transform 0.28s cubic-bezier(0.3, 0.8, 0.25, 1);
}

.m-float[data-gos-collapsed] .m-float__chev {
  transform: rotate(-90deg);
}

/* A header button that comes and goes (↶): its room opens and closes while it fades, so its neighbours slide. */
.m-float__reveal {
  display: grid;
  grid-template-columns: 0fr;
  opacity: 0;
  transition:
    grid-template-columns 0.2s ease,
    opacity 0.2s ease;
}

.m-float__reveal--on {
  grid-template-columns: 1fr;
  opacity: 1;
}

.m-float__reveal-in {
  min-width: 0;
  overflow: hidden;
}

/* ---- Body: collapse without measuring ---- */
.m-float__body {
  display: grid;
  flex: 1 1 auto;
  grid-template-rows: 1fr;
  min-height: 0;
  transition: grid-template-rows 0.2s ease;
}

.m-float[data-gos-collapsed] .m-float__body {
  grid-template-rows: 0fr;
}

.m-float__content {
  /* A flex column: its only child (`__inner`) takes at least the height the window gives it. */
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  transition: visibility 0s;
}

/* Out of the tab order (and hidden) once the fold has finished. */
.m-float[data-gos-collapsed] .m-float__content {
  visibility: hidden;
  transition: visibility 0s linear 0.2s;
}

.m-float__inner {
  /* Panels paint with var(--muted) / var(--card) / var(--accent) (and .bg-muted, which reads --muted): redefined here
     as translucent, they let the glass through instead of making opaque slabs. */
  --muted: var(--mf-glass-muted);
  --card: var(--mf-glass-card);
  --accent: var(--mf-glass-accent);
}

.m-float__inner {
  flex: 1 0 auto;
}

/* A child that fills the window's chosen height: `class="m-float__fill"` on the slot's root (padded windows). */
.m-float__inner:has(> .m-float__fill) {
  display: flex;
  flex-direction: column;
}

.m-float__inner > .m-float__fill {
  flex: 1 1 auto;
  min-height: 0;
}

.m-float__inner--padded {
  /* Room at the bottom so the grip stays off the content. */
  padding: 10px 10px 16px;
}

/* Content with its own padding and scroll: the window clips, the child scrolls. */
.m-float--bare .m-float__content {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.m-float--bare .m-float__inner {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.m-float--bare .m-float__inner > * {
  flex: 0 1 auto;
  min-height: 0;
}

/* Unpadded content: a single child, or the one marked `.m-float__fill`, fills the height. */
.m-float--bare .m-float__inner > :only-child,
.m-float--bare .m-float__inner > .m-float__fill {
  flex: 1 1 auto;
}

/* ---- Refused: an edge cue while a drag is held against the host's edge (the bump itself is a Web Animation of
   `translate` in the script: it composes with the inline `transform` gesture-os writes, ends at 0, and does not touch the
   window's CSS animations). Border tokens only, no glow. */
.m-float[data-mf-edge='left'] { border-left-color: color-mix(in srgb, var(--ring) 80%, transparent); }
.m-float[data-mf-edge='right'] { border-right-color: color-mix(in srgb, var(--ring) 80%, transparent); }
.m-float[data-mf-edge='top'] { border-top-color: color-mix(in srgb, var(--ring) 80%, transparent); }
.m-float[data-mf-edge='bottom'] { border-bottom-color: color-mix(in srgb, var(--ring) 80%, transparent); }

/* Collapsed: the grip is a bar on the right edge. Its width is kept free in the title bar (the buttons slide left by it),
   so it never covers lock / collapse / close. */
.m-float--grip-edge > .m-float__bar {
  padding-right: calc(4px + 16px);
}

.m-float-grip-enter-from,
.m-float-grip-leave-to {
  opacity: 0 !important;
}

/* The grip shows a little more while the window is hovered. */
.m-float:hover > .m-resize:not(:hover):not([data-gos-air]):not(.m-resize--active),
.m-float[data-gos-air] > .m-resize:not(:hover):not([data-gos-air]):not(.m-resize--active) {
  opacity: 0.8;
}

/* ---- Opacity popover (teleported to the body) ---- */
.m-float__pop {
  position: fixed;
  z-index: var(--m-float-popover-z, 2000000);
  box-sizing: border-box;
  padding: 12px 16px;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-radius: 12px;
  background: var(--popover);
  color: var(--popover-foreground);
  box-shadow: var(--glass-shadow, 0 12px 32px rgb(0 0 0 / 0.38));
  touch-action: none;
}

.m-float__pop-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 8px;
  align-items: center;
  font-size: 13px;
}

.m-float__pop-label {
  color: var(--muted-foreground);
}

.m-float__range {
  grid-column: 1 / -1;
  width: 100%;
  height: 32px;
  margin: 0;
  accent-color: var(--foreground);
  cursor: pointer;
  touch-action: pan-y;
}

@media (prefers-reduced-motion: reduce) {
  .m-float,
  .m-float[data-gos-ready],
  .m-float.m-float--leaving,
  .m-float[data-gos-animate]:not([data-gos-dragging]):not([data-gos-resizing]):not([data-gos-out]),
  .m-float__body,
  .m-float__content,
  .m-float__chev,
  .m-float__sub,
  .m-float__reveal,
  .m-float__bar {
    animation: none;
    transition: none;
  }
}
</style>

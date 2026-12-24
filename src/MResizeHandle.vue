<!--
  MResizeHandle — the resize grip of Mastok windows: an arc concentric with the window's rounded corner (same centre,
  as on iPadOS), a 44 px touch target, discreet at rest, full on hover and while dragged, firmer on touch screens.
  Put it in a positioned parent that does the resizing. It is not an icon: it is the shape of the corner.

  Props
  - corner   'r' (bottom right, default) or 'l' (bottom left, mirrored)
  - radius   the parent's corner radius in px. Left out, the arc follows the corner of its parent element by itself: it reads
             the parent's computed radius and border (again whenever the parent is resized, or on `measure()`). A parent
             with no radius of its own leaves it to the CSS variables `--m-resize-radius`, then `--mf-radius` (20px
             without one). `--m-resize-radius`, set from outside, wins over what is read.

  The shape of the arc is the parent's too: where its computed `corner-shape` is a squircle or another superellipse, the
  arc is the curve parallel to that edge instead of a circle (`corner-arc.ts`), whatever gave the radius.

  Exposes `measure()`: reads the parent again (after a change of its radius that does not resize it).
  - label    name read by screen readers, and tooltip
  - active   while it is being dragged (fully visible)
  - axis     what the grip changes: 'xy' (default), 'x' (width only) or 'y' (height only); sets the cursor
  - edge     draws the grip as a short vertical bar centred on the parent's right edge (a collapsed window is only its
             title bar: no corner to follow). The target shrinks to `--mf-edge-w` wide (16 px) by `--mf-edge-h` high
             (default 40 px); the arc and the bar cross-fade and the target glides, no pop. Reduced motion: at once.
  - keyboard arrows call `nudge` (default). MFloat turns it off: gesture-os/panels already handles pointer and arrows.

  Events
  - pointerdown (native, falls through): the drag starts
  - nudge(dx, dy): arrow keys, in px (Shift = bigger step), only with `keyboard`

  ```vue
  <MResizeHandle label="Resize" @pointerdown="start" @nudge="resizeBy" />
  ```
-->
<template>
  <button
    ref="el"
    type="button"
    class="m-resize"
    :class="[`m-resize--${corner}`, { 'm-resize--active': active, 'm-resize--edge': edge, 'm-resize--x': axis === 'x', 'm-resize--y': axis === 'y' }]"
    :style="gripStyle"
    :aria-label="label"
    :title="label"
    v-bind="NO_DRAG"
    :aria-keyshortcuts="keyboard ? 'ArrowLeft ArrowRight ArrowUp ArrowDown' : undefined"
    @click.stop.prevent
    @contextmenu.prevent
    @keydown="onKey"
  >
    <!-- A quarter circle drawn once and sized by CSS; the stroke keeps its width whatever the radius. -->
    <svg ref="arc" class="m-resize__arc" viewBox="0 0 100 100" aria-hidden="true">
      <path :d="path" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    </svg>
    <span class="m-resize__bar" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { cornerArcPath, cornerExponent } from './corner-arc'
import { NO_DRAG } from './types'

const props = withDefaults(
  defineProps<{ corner?: 'l' | 'r'; radius?: number; label?: string; active?: boolean; keyboard?: boolean; axis?: 'xy' | 'x' | 'y'; edge?: boolean }>(),
  { corner: 'r', radius: undefined, label: 'Redimensionner', active: false, keyboard: true, axis: 'xy', edge: false },
)
const emit = defineEmits<{ nudge: [dx: number, dy: number] }>()

/** The quarter circle, in the arc's `viewBox`: the shape of a round corner. */
const CIRCLE = 'M 100 0 A 100 100 0 0 1 0 100'
/** How far the arc runs from the parent's padding edge, px (the `right` / `bottom` of `.m-resize__arc`). */
const EDGE = 4

const el = ref<HTMLElement | null>(null)
const arc = ref<SVGElement | null>(null)
/** What was read on the parent: the radius to give the CSS (as `radius` would be), `null` when the parent has no corner of its own. */
const seen = ref<number | null>(null)
const path = ref(CIRCLE)

const gripStyle = computed<Record<string, string> | undefined>(() => {
  const style: Record<string, string> = {}
  if (props.radius !== undefined) style['--m-resize-radius'] = `${props.radius}px`
  else if (seen.value !== null) style['--m-resize-seen'] = `${seen.value}px`
  else return undefined
  return style
})

const px = (value: string | undefined): number => {
  const m = /^\s*(-?[0-9]*\.?[0-9]+)px/.exec(value ?? '')
  return m ? Number(m[1]) : 0
}

/**
 * Reads the parent's corner (radius, border, shape) and shapes the arc on it. The radius only counts without the `radius` prop; the shape always does.
 * The box of the arc is `radius − 5` px, 4 px from the padding edge: given the outer radius minus the border plus 1, its top left corner is the corner's centre.
 */
async function measure() {
  const parent = el.value?.parentElement
  if (!parent || typeof getComputedStyle !== 'function') return
  const cs = getComputedStyle(parent)
  const left = props.corner === 'l'
  // a radius larger than half the box is drawn smaller
  const most = Math.min(parent.offsetWidth, parent.offsetHeight) / 2
  const raw = px(left ? cs.borderBottomLeftRadius : cs.borderBottomRightRadius)
  const outer = most > 0 ? Math.min(raw, most) : raw
  const border = outer > 0 ? px(left ? cs.borderLeftWidth : cs.borderRightWidth) : 1
  seen.value = outer > 0 ? Math.round((outer - border + 1) * 100) / 100 : null
  const read = (name: string): string => (typeof cs.getPropertyValue === 'function' ? cs.getPropertyValue(name) : '')
  const shape = read(`corner-bottom-${left ? 'left' : 'right'}-shape`) || read('corner-shape')
  const exponent = cornerExponent(shape)
  if (exponent === 2) {
    path.value = CIRCLE
    return
  }
  // the box follows the style just given: read it once applied
  await nextTick()
  const box = arc.value ? px(getComputedStyle(arc.value).width) : 0
  const inset = EDGE + border
  path.value = (box > EDGE && cornerArcPath({ radius: box + inset, inset, exponent, scale: 100 / box })) || CIRCLE
}
defineExpose({ measure })

let observer: ResizeObserver | null = null
onMounted(() => {
  void measure()
  const parent = el.value?.parentElement
  if (parent && typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => void measure())
    observer.observe(parent)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(
  () => [props.radius, props.corner],
  () => void measure(),
  { flush: 'post' },
)

const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
function onKey(e: KeyboardEvent) {
  if (!props.keyboard) return
  const a = ARROWS[e.key]
  if (!a || (props.axis === 'x' && a[0] === 0) || (props.axis === 'y' && a[1] === 0)) return
  e.preventDefault()
  const step = e.shiftKey ? 64 : 16
  emit('nudge', a[0] * step, a[1] * step)
}
</script>

<style>
/* Not scoped: the window styles it too (hover, size). Discreet at rest, full on hover and while dragged. */
.m-resize {
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 3;
  width: var(--mf-grip, 44px);
  height: var(--mf-grip, 44px);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--foreground);
  cursor: nwse-resize;
  opacity: 0.4;
  /* A finger on the grip drags it: no page scroll, no selection. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity 0.15s ease,
    width 0.25s ease,
    height 0.25s ease;
}

.m-resize:hover,
.m-resize--active,
.m-resize[data-gos-air] {
  opacity: 1;
}

.m-resize:focus-visible {
  opacity: 1;
  outline: 2px solid var(--ring, var(--foreground));
  outline-offset: -4px;
  border-radius: 12px;
  corner-shape: round;
}

.m-resize--l {
  right: auto;
  left: 0;
  cursor: nesw-resize;
}

.m-resize--x,
.m-resize--l.m-resize--x {
  cursor: ew-resize;
}

.m-resize--y,
.m-resize--l.m-resize--y {
  cursor: ns-resize;
}

/* 4 px from the window's edge and centred on its corner's centre: the radius is the corner's, minus its 1 px border and
   those 4 px. `--m-resize-seen` is what the grip read on its parent. */
.m-resize__arc {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: max(4px, calc(var(--m-resize-radius, var(--m-resize-seen, var(--mf-radius, 20px))) - 5px));
  height: max(4px, calc(var(--m-resize-radius, var(--m-resize-seen, var(--mf-radius, 20px))) - 5px));
  overflow: visible;
  pointer-events: none;
}

.m-resize__arc {
  transition: opacity 0.2s ease;
}

/* Edge variant: a short vertical bar on the right edge. */
.m-resize__bar {
  position: absolute;
  top: 50%;
  right: 5px;
  width: 3px;
  height: 18px;
  border-radius: 2px;
  background: currentColor;
  opacity: 0;
  transform: translateY(-50%);
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.m-resize--edge {
  width: var(--mf-edge-w, 16px);
  height: var(--mf-edge-h, 40px);
}

.m-resize--edge .m-resize__arc {
  opacity: 0;
}

.m-resize--edge .m-resize__bar {
  opacity: 1;
}

.m-resize--l .m-resize__arc {
  right: auto;
  left: 4px;
  transform: scaleX(-1);
}

@media (hover: none) {
  .m-resize {
    opacity: 0.6;
  }
}

@media (prefers-reduced-motion: reduce) {
  .m-resize,
  .m-resize__arc,
  .m-resize__bar {
    transition: none;
  }
}
</style>

<!--
  MResizeHandle — the resize grip of Mastok windows: an arc concentric with the window's rounded corner (same centre,
  as on iPadOS), a 44 px touch target, discreet at rest, full on hover and while dragged, firmer on touch screens.
  Put it in a positioned parent that does the resizing. It is not an icon: it is the shape of the corner.

  Props
  - corner   'r' (bottom right, default) or 'l' (bottom left, mirrored)
  - radius   the parent's corner radius in px. Left out, the arc follows the CSS variable `--mf-radius` it inherits (20px
             without one), so a theme that rounds the windows more or less, live, moves the arc with them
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
    type="button"
    class="m-resize"
    :class="[`m-resize--${corner}`, { 'm-resize--active': active, 'm-resize--edge': edge, 'm-resize--x': axis === 'x', 'm-resize--y': axis === 'y' }]"
    :style="radius === undefined ? undefined : { '--m-resize-radius': `${radius}px` }"
    :aria-label="label"
    :title="label"
    v-bind="NO_DRAG"
    :aria-keyshortcuts="keyboard ? 'ArrowLeft ArrowRight ArrowUp ArrowDown' : undefined"
    @click.stop.prevent
    @contextmenu.prevent
    @keydown="onKey"
  >
    <!-- A quarter circle drawn once and sized by CSS; the stroke keeps its width whatever the radius. -->
    <svg class="m-resize__arc" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M 100 0 A 100 100 0 0 1 0 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    </svg>
    <span class="m-resize__bar" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { NO_DRAG } from './types'

const props = withDefaults(
  defineProps<{ corner?: 'l' | 'r'; radius?: number; label?: string; active?: boolean; keyboard?: boolean; axis?: 'xy' | 'x' | 'y'; edge?: boolean }>(),
  { corner: 'r', radius: undefined, label: 'Redimensionner', active: false, keyboard: true, axis: 'xy', edge: false },
)
const emit = defineEmits<{ nudge: [dx: number, dy: number] }>()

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
   those 4 px. */
.m-resize__arc {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: max(4px, calc(var(--m-resize-radius, var(--mf-radius, 20px)) - 5px));
  height: max(4px, calc(var(--m-resize-radius, var(--mf-radius, 20px)) - 5px));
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

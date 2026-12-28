<!--
  MLayoutPlace — the wrapper of a zone that may leave its window (`"place": "page"` or `"view"` in the layout, `createLayout(host, spec,
  { place: ctx.place })`). Internal: MLayout puts it only around the zones that have a `place`; the others are drawn as they always were.

  The zone is drawn through a `<Teleport>` to the element the page gives (`useLayoutPlace(id).el`) while it is out, and in its own place
  while it is not (`disabled`): Vue moves the nodes, so the zone's component is never unmounted nor made again (a focused button, a running
  transition, the element registered with `layout.zone` all stay). Inside the window the wrapper is `display: contents`; outside it carries
  `ml-place--out` and gives the zone what it had from `.ml` (the `--ml-*` defaults, the colour and the font, the pointer) and a size of its
  content. It also gives the handle (`MLayoutGrip`) the place by injection.
-->
<template>
  <Teleport :to="place.el.value" :disabled="!place.el.value">
    <div
      class="ml-place"
      :class="{ 'ml-place--out': out }"
      v-bind="attrs"
    >
      <slot />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, provide } from 'vue'
import type { ZoneView } from 'gesture-os/layout'
import { useLayoutPlace } from 'gesture-os/layout/vue'
import { zonePlaceKey } from './shared'
import { densityAttr, useMastokDensity } from '../density'

const props = defineProps<{ zone: ZoneView }>()
const place = useLayoutPlace(() => props.zone.id)
const density = useMastokDensity()
/** Out when the page gave an element (the layout's own `out` follows the same place). */
const out = computed(() => place.el.value !== null)
const attrs = computed(() => ({
  'data-ml-place': props.zone.id,
  // out of the window, the zone has no `.ml` above it to say the density
  'data-m-density': out.value ? densityAttr(density.value) : undefined,
  'data-ml-place-at': out.value ? 'out' : 'home',
  'data-ml-place-gone': out.value && !props.zone.visible ? '' : undefined,
}))
provide(zonePlaceKey, { place, zone: () => props.zone })
</script>

<style>
/* In the window: no box of its own, the zone keeps its place in its lane or on its side. */
.ml-place {
  display: contents;
}
/* Out: what `.ml` gave the zone (variables, colour, font, a pointer that is not let through), at the size of its content. */
.ml-place--out {
  --ml-edge: 8px;
  --ml-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  display: block;
  position: relative;
  box-sizing: border-box;
  width: max-content;
  max-width: 100%;
  color: var(--foreground);
  font-family: inherit;
  pointer-events: auto;
}
/* A dock out of its window is sized by its content: its columns keep their label (they shared the window's width, with an ellipsis). */
.ml-place--out .ml-item--dock {
  flex: 1 0 auto;
  min-width: 48px;
  padding: 0 6px;
}
/* Out, nothing around the block to keep the shadow from: the reveal only clips while it opens or closes (its shadow was cut flat 16 px below). */
.ml-place--out .ml-reveal.is-open > .ml-reveal__in {
  overflow-y: visible;
}
/* The rail and the launcher are placed on a side of the window: out, they are in the flow of their frame. */
.ml-place--out > .ml-rail,
.ml-place--out > .ml-launcher {
  position: relative;
  inset: auto;
  z-index: auto;
  transform: none;
}
.ml-place--out > .ml-rail.is-hidden,
.ml-place--out > .ml-launcher.is-hidden {
  transform: none;
}
</style>

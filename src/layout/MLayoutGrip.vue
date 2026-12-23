<!--
  MLayoutGrip — the handle that takes a zone out of its window. Internal: drawn by the dock and the strip (at the start of their row,
  in their glass), the rail and the launcher (a small glass tile at their head). It reads the zone's place from MLayoutPlace (injected),
  so no prop comes down through the renderers, and draws nothing for a zone without `place`, while the page would not take it
  (`can` false: another profile, a full page) or while the zone is out (the page's frame carries the handle there).

  A press (main button, a touch, a pen) starts the grab with the pointer's id (`grab`); the page then captures that pointer and carries
  the zone itself, so no `pointermove` or `pointerup` is listened to here. A click that does not move does nothing, and the keyboard
  does not take the zone out (the grab needs a pointer). It opens and closes its room with a fade, as the rail's tiles do.
-->
<template>
  <Transition name="ml-grip" :css="!quiet">
    <div v-if="shown" class="ml-grip-slot" :class="`ml-grip-slot--${axis}`">
      <div class="ml-grip-slot__in">
        <button
          type="button"
          class="ml-grip"
          :class="[`ml-grip--${axis}`, { 'ml-glass': tile, 'ml-grip--tile': tile }]"
          :aria-label="label"
          :title="t.detach"
          v-bind="attrs"
          @pointerdown="onDown"
        >
          <MFloatIcon :name="axis === 'x' ? 'grip-vertical' : 'grip-horizontal'" :size="18" />
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue'
import { MFloatIcon } from '../icons'
import { zonePlaceKey } from './shared'
import { fillLayoutText, useMLayoutTexts } from './texts'

defineProps<{
  /** `x`: the zone is a row (dock, strip), the handle is a column at its start. `y`: the zone is a column, the handle a tile at its head. */
  axis: 'x' | 'y'
  /** A tile of glass of its own (rail, launcher), not a part of the zone's glass. */
  tile?: boolean
}>()

const given = inject(zonePlaceKey, null)
const t = useMLayoutTexts()
const place = given?.place
const out = computed(() => place?.el.value != null)
const shown = computed(() => !!place && !out.value && place.can.value)
const attrs = computed(() => ({ 'data-ml-grip': given?.zone().id ?? '' }))
const label = computed(() => {
  const zone = given?.zone()
  const name = zone?.label ? zone.label.charAt(0).toLocaleLowerCase() + zone.label.slice(1) : t.value.zone
  return fillLayoutText(t.value.detachLabel, { zone: name })
})

// Going out or coming back moves the whole zone: its handle does not open or close its room on top of that.
const quiet = ref(false)
watch(out, () => {
  quiet.value = true
  void nextTick(() => setTimeout(() => { quiet.value = false }, 0))
}, { flush: 'sync' })

function onDown(e: PointerEvent) {
  if (!place) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  const taken = place.grab({ clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId })
  if (taken) {
    e.preventDefault()
    e.stopPropagation()
  }
}
</script>

<style>
.ml-grip-slot {
  display: grid;
  flex: none;
  pointer-events: none;
}
.ml-grip-slot__in {
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: stretch;
  justify-content: stretch;
}
.ml-grip {
  pointer-events: auto;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  margin: 0;
  padding: 0;
  color: var(--muted-foreground);
  font: inherit;
  cursor: grab;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.ml-grip:focus-visible {
  outline: 2px solid var(--foreground);
  outline-offset: -2px;
}
.ml-grip:active,
.ml-grip[data-gos-air="down"] {
  cursor: grabbing;
}
@media (hover: hover) {
  .ml-grip:hover {
    background: color-mix(in srgb, var(--foreground) 8%, transparent);
    color: var(--foreground);
  }
}
.ml-grip[data-gos-air] {
  background: color-mix(in srgb, var(--foreground) 8%, transparent);
  color: var(--foreground);
}

/* A row (dock, strip): a column of the zone's own height at its start. */
.ml-grip-slot--x {
  grid-template-columns: 1fr;
  align-self: stretch;
}
.ml-grip--x {
  width: 32px;
  min-height: 32px;
  border: 0;
  border-radius: 12px;
  background: transparent;
}
/* A column (rail, launcher): a small tile of glass the width of the column. */
.ml-grip-slot--y {
  grid-template-rows: 1fr;
  align-self: stretch;
  margin-bottom: var(--ml-rail-gap, 8px);
}
.ml-grip--y {
  width: 100%;
  height: 32px;
  border-radius: 12px;
}
.ml-grip--tile {
  pointer-events: auto;
}
@media (pointer: coarse) {
  .ml-grip--x {
    width: 44px;
  }
  .ml-grip--y {
    height: 44px;
  }
}

/* Its room opens and closes while it fades (no jump of what is next to it). */
.ml-grip-enter-active,
.ml-grip-leave-active {
  transition:
    grid-template-columns var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    grid-template-rows var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    margin-bottom var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    opacity calc(var(--ml-motion, 0.3s) * 0.7) ease;
}
.ml-grip-enter-active > .ml-grip-slot__in,
.ml-grip-leave-active > .ml-grip-slot__in {
  overflow: clip;
}
.ml-grip-slot--x.ml-grip-enter-from,
.ml-grip-slot--x.ml-grip-leave-to {
  grid-template-columns: 0fr;
  opacity: 0;
}
.ml-grip-slot--y.ml-grip-enter-from,
.ml-grip-slot--y.ml-grip-leave-to {
  grid-template-rows: 0fr;
  margin-bottom: 0;
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .ml-grip-enter-active,
  .ml-grip-leave-active,
  .ml-grip {
    transition: none;
  }
}
</style>

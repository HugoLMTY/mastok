<!--
  MLayoutDock — the bottom bar: a glass bar of equal columns, icon over label, the active one on a solid fill, a
  dot for a changed setting, a badge for a count, a hairline between the groups of the layout (`"|"`). The set of buttons
  cross-fades when a mode (or a `show` condition) changes it. Drawn by MLayout in the lane of its side (`top` / `bottom`).
-->
<template>
  <MLayoutReveal :show="zone.visible || arrange.taking.value" :class="{ 'ml-reveal--top': zone.side === 'top' }" class="ml-dock-wrap">
    <nav
      ref="el"
      class="ml-dock ml-glass"
      :class="{ 'is-focused': zone.focused, 'ml-dock--placeable': placeable, 'is-mla-taking': arrange.taking.value, 'is-mla-settling': arrange.settling.value }"
      role="toolbar"
      :aria-label="zone.label ?? undefined"
      v-bind="{ ...zoneAttrs, ...arrange.attrs.value }"
    >
      <MLayoutGrip v-if="placeable" axis="x" />
      <!-- While the user may arrange it, each tile comes and goes alone (the others glide), and a dashed place opens. -->
      <TransitionGroup v-if="arrange.on.value" tag="div" name="mla" class="ml-dock__row">
        <template v-for="row in arrange.rows(zone.entries, keyOf)" :key="row.key">
          <i v-if="row.place" class="mla-place mla-place--dock" :class="{ 'is-over': row.over }" aria-hidden="true" />
          <i v-else-if="row.entry.type === 'separator'" class="ml-dock__sep" aria-hidden="true" />
          <MLayoutItem v-else-if="row.entry.type === 'item'" :item="row.entry.item" :zone="zone.id" variant="dock" grouped :icons="icons" />
          <span v-else class="ml-dock__group" role="group">
            <MLayoutItem v-for="item in row.entry.items" :key="item.id" :item="item" :zone="zone.id" variant="dock" grouped :icons="icons" />
          </span>
        </template>
      </TransitionGroup>
      <Transition v-else name="ml-swap" mode="out-in">
        <div v-if="rows.length > 0" :key="signature" class="ml-dock__row">
          <template v-for="(entry, i) in rows" :key="keyOf(entry, i)">
            <i v-if="entry.type === 'separator'" class="ml-dock__sep" aria-hidden="true" />
            <MLayoutItem v-else-if="entry.type === 'item'" :item="entry.item" :zone="zone.id" variant="dock" grouped :icons="icons" />
            <span v-else class="ml-dock__group" role="group">
              <MLayoutItem v-for="item in entry.items" :key="item.id" :item="item" :zone="zone.id" variant="dock" grouped :icons="icons" />
            </span>
          </template>
        </div>
      </Transition>
    </nav>
  </MLayoutReveal>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { EntryView, LayoutCore, ZoneView } from 'gesture-os/layout'
import { layoutKey, useLayoutZone } from 'gesture-os/layout/vue'
import MLayoutGrip from './MLayoutGrip.vue'
import MLayoutItem from './MLayoutItem.vue'
import MLayoutReveal from './MLayoutReveal.vue'
import type { MLayoutIconResolver } from './icons'
import { useZoneArrange } from './useZoneArrange'
import { entriesSignature, useRetainedEntries, zonePlaceKey } from './shared'

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
/** The zone may leave its window (`place` key): a handle is drawn at the start of its row. */
const placeable = inject(zonePlaceKey, null) !== null
const el = ref<HTMLElement | null>(null)
useLayoutZone(() => props.zone.id, el)
const arrange = useZoneArrange(inject(layoutKey, null) as LayoutCore | null, () => props.zone)
/** The buttons stay drawn while the dock closes, and are there when it opens again (no empty dock in between). */
const rows = useRetainedEntries(() => props.zone.entries)
const signature = computed(() => entriesSignature(rows.value))
const keyOf = (e: EntryView, i: number) => (e.type === 'item' ? e.item.id : e.type === 'group' ? `g${e.items[0]?.id ?? i}` : `s${i}`)
</script>

<style>
.ml-dock-wrap {
  max-width: var(--ml-dock-max, 480px);
}
.ml-dock {
  pointer-events: auto;
  box-sizing: border-box;
  width: 100%;
  max-width: var(--ml-dock-max, 480px);
  padding: var(--ml-dock-pad, 4px);
  border-radius: 18px;
  transition: box-shadow 0.2s ease;
}
.ml-dock.is-focused {
  box-shadow: var(--glass-shadow, none), 0 0 0 2px color-mix(in srgb, var(--ring) 60%, transparent);
}
.ml-dock--placeable {
  display: flex;
  align-items: center;
}
.ml-dock--placeable > .ml-dock__row {
  flex: 1 1 auto;
  min-width: 0;
}
.ml-dock--placeable > .ml-grip-slot {
  margin-right: var(--ml-dock-gap, 2px);
}
.ml-dock__row {
  display: flex;
  align-items: center;
  gap: var(--ml-dock-gap, 2px);
}
.ml-dock__group {
  display: contents;
}
/* Between two sorts of buttons (tools, then switches). */
.ml-dock__sep {
  flex: none;
  align-self: center;
  width: 1px;
  height: var(--ml-dock-sep-h, 28px);
  margin: 0 var(--ml-dock-sep-gap, 3px);
  background: var(--border);
}

.ml-swap-enter-active,
.ml-swap-leave-active {
  transition: opacity 0.14s ease, transform 0.16s ease;
}
.ml-swap-enter-from {
  opacity: 0;
  transform: scale(0.96);
}
.ml-swap-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
@media (prefers-reduced-motion: reduce) {
  .ml-swap-enter-active,
  .ml-swap-leave-active,
  .ml-dock {
    transition: none;
  }
  .ml-swap-enter-from,
  .ml-swap-leave-to {
    transform: none;
  }
}
</style>

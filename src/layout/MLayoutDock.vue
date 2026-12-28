<!--
  MLayoutDock — the bottom bar: a glass bar of equal columns, icon over label, the active one on a solid fill, a
  dot for a changed setting, a badge for a count, a hairline between the groups of the layout (`"|"`). The set of buttons
  cross-fades when a mode (or a `show` condition) changes it. Drawn by MLayout in the lane of its side (`top` / `bottom`).
-->
<template>
  <MLayoutReveal :show="zone.visible || arrange.taking.value" :class="{ 'ml-reveal--top': zone.side === 'top' }" class="ml-dock-wrap">
    <nav
      ref="el"
      class="ml-dock"
      :class="{ 'ml-glass': !capsules, 'is-focused': zone.focused, 'ml-dock--placeable': placeable, 'ml-dock--caps': capsules, 'is-mla-taking': arrange.taking.value, 'is-mla-settling': arrange.settling.value }"
      role="toolbar"
      :aria-label="zone.label ?? undefined"
      v-bind="{ ...zoneAttrs, ...arrange.attrs.value }"
    >
      <MLayoutGrip v-if="placeable" axis="x" />
      <!-- A zone that accepts items draws each entry in a wrapper (its piece of a capsule), so that the glass can be cut at
           a spacer; one that does not keeps its tiles side by side in the dock's own glass. While the user may arrange it,
           each tile comes and goes alone (the others glide), and a dashed place opens. -->
      <TransitionGroup v-if="arrange.on.value" tag="div" name="mla" class="ml-dock__row" :class="{ 'ml-dock__row--caps': capsules }">
        <div v-for="(row, i) in arranged" :key="row.key" :class="pieceClasses(arranged, i)">
            <i v-if="row.place" class="mla-place mla-place--dock" :class="[{ 'is-over': row.over }, row.mark ? `mla-place--mark-${row.mark}` : '']" aria-hidden="true" />
            <template v-else-if="row.entry.type === 'separator' || row.entry.type === 'spacer'">
              <i v-if="row.entry.type === 'separator' && !hiddenLine(arranged, i)" class="ml-dock__sep" aria-hidden="true" />
              <MLayoutMarkHandle v-if="!hiddenLine(arranged, i)" :zone="zone.id" :entry="row.entry" />
            </template>
            <MLayoutItem v-else-if="row.entry.type === 'item'" :item="row.entry.item" :zone="zone.id" variant="dock" grouped :icons="icons" />
            <span v-else class="ml-dock__group" role="group">
              <MLayoutItem v-for="item in row.entry.items" :key="item.id" :item="item" :zone="zone.id" variant="dock" grouped :icons="icons" />
            </span>
        </div>
      </TransitionGroup>
      <Transition v-else name="ml-swap" mode="out-in">
        <div v-if="rows.length > 0" :key="signature" class="ml-dock__row" :class="{ 'ml-dock__row--caps': capsules }">
          <template v-for="(entry, i) in rows" :key="keys[i]">
            <div v-if="accepts" :class="pieceClasses(shownRows, i)">
              <i v-if="entry.type === 'separator' && !hiddenLine(shownRows, i)" class="ml-dock__sep" aria-hidden="true" />
              <template v-else-if="entry.type === 'separator' || entry.type === 'spacer'" />
              <MLayoutItem v-else-if="entry.type === 'item'" :item="entry.item" :zone="zone.id" variant="dock" grouped :icons="icons" />
              <span v-else class="ml-dock__group" role="group">
                <MLayoutItem v-for="item in entry.items" :key="item.id" :item="item" :zone="zone.id" variant="dock" grouped :icons="icons" />
              </span>
            </div>
            <i v-else-if="entry.type === 'separator'" class="ml-dock__sep" aria-hidden="true" />
            <i v-else-if="entry.type === 'spacer'" class="ml-dock__break" aria-hidden="true" />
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
import MLayoutMarkHandle from './MLayoutMarkHandle.vue'
import MLayoutReveal from './MLayoutReveal.vue'
import type { MLayoutIconResolver } from './icons'
import { useZoneArrange, type ArrangeRow } from './useZoneArrange'
import { capClasses, entriesSignature, entryKeys, isBreak, useRetainedEntries, zonePlaceKey } from './shared'
import './capsules.css'

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
/** The zone may leave its window (`place` key): a handle is drawn at the start of its row. */
const placeable = inject(zonePlaceKey, null) !== null
const el = ref<HTMLElement | null>(null)
useLayoutZone(() => props.zone.id, el)
const layout = inject(layoutKey, null) as LayoutCore | null
const arrange = useZoneArrange(layout, () => props.zone)
/** A zone that accepts items is drawn as capsules; a dock with a handle keeps its single glass (the handle is in it). */
const accepts = computed(() => layout?.spec.zones[props.zone.id]?.accepts !== undefined)
const capsules = computed(() => accepts.value && !placeable)
/** The buttons stay drawn while the dock closes, and are there when it opens again (no empty dock in between). */
const rows = useRetainedEntries(() => props.zone.entries)
const signature = computed(() => entriesSignature(rows.value))
const keys = computed(() => entryKeys(rows.value))
const shownRows = computed(() => rows.value.map((entry) => ({ entry })))
const arranged = computed<ArrangeRow[]>(() => arrange.rows(props.zone.entries))
type Drawn = readonly { place?: boolean; mark?: string; entry?: EntryView }[]
/** The wrapper of an entry: a piece of glass (none for a break, and for a zone that draws its own glass). */
function pieceClasses(list: Drawn, i: number): (string | Record<string, boolean> | null)[] {
  const row = list[i]!
  const brk = isBreak(row)
  const tile = !!row.place ? row.mark === undefined : row.entry?.type === 'item' || row.entry?.type === 'group'
  const cap = capsules.value ? capClasses(list, i) : null
  return [brk ? 'ml-dock__break' : 'ml-cap--dock', { 'ml-cap--tile': tile }, cap]
}
/** A separator at the edge of its capsule has nothing to separate. */
function hiddenLine(list: Drawn, i: number): boolean {
  const row = list[i]!
  if (row.entry?.type !== 'separator' || !capsules.value) return false
  const at = capClasses(list, i)
  return !!at && (at['is-first']! || at['is-last']!)
}
</script>

<style>
.ml-dock-wrap {
  max-width: var(--ml-dock-max, 480px);
}
.ml-dock.ml-dock--caps {
  padding: 0;
  pointer-events: none;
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

<!--
  MLayoutRail — the side column: glass tiles with an icon over a small label, the items of a group in one glass
  block with a hairline between them (undo / redo), a gap where the layout has a separator. It sits at the top of its
  side (`--ml-rail-top`), under the app's own bar, and shrinks to what it holds.
-->
<template>
  <div
    ref="el"
    class="ml-rail"
    :class="[`ml-rail--${side}`, { 'ml-rail--caps': capsules, 'is-hidden': !shown, 'is-focused': zone.focused, 'is-mla-taking': arrange.taking.value, 'is-mla-settling': arrange.settling.value }]"
    :inert="!shown"
    role="toolbar"
    aria-orientation="vertical"
    :aria-label="zone.label ?? undefined"
    v-bind="{ ...zoneAttrs, ...arrange.attrs.value }"
  >
    <MLayoutGrip v-if="placeable" axis="y" tile />
    <!-- Each entry sits in a slot that opens and closes its room (rows 0fr <-> 1fr, its gap with it), so when a tile comes or
         goes (a mode, `hideBelow`, `fit`) the column's length glides instead of stepping. -->
    <TransitionGroup tag="div" name="ml-slot" class="ml-rail__col">
      <div v-for="(row, i) in slots" :key="row.key" class="ml-rail__slot" :class="{ 'ml-rail__slot--break': isBreak(row) }">
        <div class="ml-rail__slot-in" :class="capsules ? capClasses(slots, i) : null">
          <i v-if="row.place" class="mla-place mla-place--rail" :class="[{ 'is-over': row.over }, row.mark ? `mla-place--mark-${row.mark}` : '']" aria-hidden="true" />
          <template v-else-if="row.entry.type === 'separator'">
            <template v-if="!hiddenLine(i)">
              <i :class="capsules ? 'ml-cap__line' : 'ml-rail__gap'" aria-hidden="true" />
              <MLayoutMarkHandle :zone="zone.id" :entry="row.entry" />
            </template>
          </template>
          <template v-else-if="row.entry.type === 'spacer'">
            <i class="ml-rail__break" aria-hidden="true" />
            <MLayoutMarkHandle :zone="zone.id" :entry="row.entry" />
          </template>
          <MLayoutItem v-else-if="row.entry.type === 'item'" :item="row.entry.item" :zone="zone.id" variant="rail" :grouped="capsules" :icons="icons" />
          <div v-else class="ml-rail__group" :class="{ 'ml-glass': !capsules }" role="group">
            <MLayoutItem v-for="item in row.entry.items" :key="item.id" :item="item" :zone="zone.id" variant="rail" grouped :icons="icons" />
          </div>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, ref } from 'vue'
import type { LayoutCore, ZoneView } from 'gesture-os/layout'
import { layoutKey, useLayoutZone } from 'gesture-os/layout/vue'
import MLayoutGrip from './MLayoutGrip.vue'
import MLayoutItem from './MLayoutItem.vue'
import MLayoutMarkHandle from './MLayoutMarkHandle.vue'
import type { MLayoutIconResolver } from './icons'
import { useZoneArrange } from './useZoneArrange'
import { capClasses, isBreak, useRetainedEntries, zonePlaceKey } from './shared'
import './capsules.css'

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
/** The zone may leave its window (`place` key): a handle tile heads the column. */
const placeable = inject(zonePlaceKey, null) !== null
const el = ref<HTMLElement | null>(null)
useLayoutZone(() => props.zone.id, el)
const side = computed(() => (props.zone.side === 'left' ? 'left' : 'right'))
/** The tiles stay drawn while the rail fades out, and are there when it comes back. */
const rows = useRetainedEntries(() => props.zone.entries)

// `fit: "end"`: the core leaves out the last items that do not fit, from the lengths measured here (it measures nothing
// itself). What is not drawn cannot be measured, so the core keeps the last length of an item that was left out.
const layout = inject(layoutKey, null) as LayoutCore | null
const arrange = useZoneArrange(layout, () => props.zone)
const shown = computed(() => props.zone.visible || arrange.taking.value)
const slots = computed(() => arrange.rows(arrange.on.value ? props.zone.entries : rows.value))
/** A rail that accepts items is drawn as capsules; another one as a column of tiles, each with its own glass. */
const capsules = computed(() => layout?.spec.zones[props.zone.id]?.accepts !== undefined && !placeable)
/** A separator at the edge of its capsule has nothing to separate. */
function hiddenLine(i: number): boolean {
  if (!capsules.value) return false
  const at = capClasses(slots.value, i)
  return !!at && (at['is-first']! || at['is-last']!)
}
/** The 1 px between the items of a group (`.ml-rail__group > .ml-item + .ml-item`) and the group's own 1 px borders. */
const GROUP_GAP = 1
const GROUP_BORDER = 2
const fits = () => layout?.spec.zones[props.zone.id]?.fit === 'end'
/** The space the slots keep between two entries: the margin of one that is not opening or closing (it animates), else the variable. */
function gapOf(col: HTMLElement): number {
  const settled = Array.from(col.children).find((c) => !/\bml-slot-(enter|leave)|\bml-rail__slot--break/.test(c.className)) as HTMLElement | undefined
  const margin = settled ? Number.parseFloat(getComputedStyle(settled).marginBottom) : Number.NaN
  return Number.isFinite(margin) ? margin : Number.parseFloat(getComputedStyle(col).getPropertyValue('--ml-rail-gap')) || 0
}
function reportExtents() {
  const rail = el.value
  const col = rail?.querySelector<HTMLElement>('.ml-rail__col')
  const root = rail?.closest<HTMLElement>('[data-ml-root]')
  if (!layout || !rail || !col || !root || !fits()) return
  const extents: Record<string, number> = {}
  // The item's own layout size (offsetHeight), never its slot's nor a bounding box: a slot that opens or closes is 0 to
  // its full length, and a tile measured at 10 px would look like it fits and be brought back (a flicker).
  for (const item of col.querySelectorAll<HTMLElement>('[data-ml-item]')) extents[item.dataset.mlItem ?? ''] = item.offsetHeight
  const style = getComputedStyle(col)
  // the separator is a 6 px box with a -2 px margin on each side (`--ml-rail-sep`)
  const separator = Math.max(0, (Number.parseFloat(style.getPropertyValue('--ml-rail-sep')) || 6) - 4)
  const edge = Number.parseFloat(getComputedStyle(root).getPropertyValue('--ml-edge')) || 8
  // The core counts the room from the host's edges minus the zones and obstacles over it: add what the rail itself keeps
  // from the top (its offset beyond what covers the top already) and the margin at the bottom.
  const padding = Math.max(0, rail.offsetTop - layout.insets().top) + edge
  // a break is the whole distance between its neighbours, whatever it is drawn with
  const spacer = Number.parseFloat(style.getPropertyValue('--ml-break')) || 22
  // capsules: the tiles touch, a separator is its line, and each capsule keeps 1px of border at both ends
  const marks = { gap: gapOf(col), groupGap: GROUP_GAP, groupPadding: GROUP_BORDER, separator, padding }
  if (capsules.value) {
    const count = 1 + slots.value.filter((r) => isBreak(r)).length
    Object.assign(marks, { gap: 0, groupPadding: 0, separator: 1, padding: padding + 2 * count })
  }
  layout.setItemExtents(props.zone.id, extents, { ...marks, spacer })
}
let observer: ResizeObserver | null = null
onMounted(() => {
  reportExtents()
  if (typeof ResizeObserver !== 'undefined' && el.value && fits()) {
    observer = new ResizeObserver(reportExtents)
    observer.observe(el.value)
  }
})
onUpdated(reportExtents)
onBeforeUnmount(() => observer?.disconnect())
</script>

<style>
.ml-rail {
  position: absolute;
  top: var(--ml-rail-top, calc(var(--ml-inset-top, 0px) + var(--ml-edge, 8px)));
  z-index: 4;
  width: max-content;
  border-radius: 18px;
  pointer-events: none;
  transition:
    opacity 0.24s ease,
    transform 0.3s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    visibility 0s linear 0s,
    box-shadow 0.2s ease;
}
.ml-rail--right {
  right: calc(var(--ml-inset-right, 0px) + var(--ml-rail-edge, 10px));
}
.ml-rail--left {
  left: calc(var(--ml-inset-left, 0px) + var(--ml-rail-edge, 10px));
}
.ml-rail.is-hidden {
  opacity: 0;
  visibility: hidden;
  transition-delay: 0s, 0s, 0.3s, 0s;
}
.ml-rail--right.is-hidden {
  transform: translateX(14px);
}
.ml-rail--left.is-hidden {
  transform: translateX(-14px);
}
.ml-rail.is-focused {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ring) 60%, transparent), 0 0 0 8px color-mix(in srgb, var(--ring) 14%, transparent);
}
.ml-rail__col {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  /* the gap between two entries is each slot's margin, so it opens and closes with the slot; the last one's is taken back */
  margin-bottom: calc(var(--ml-rail-gap, 8px) * -1);
}
.ml-rail__slot {
  display: grid;
  grid-template-rows: 1fr;
  margin-bottom: var(--ml-rail-gap, 8px);
  opacity: 1;
  transition:
    grid-template-rows var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    margin-bottom var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    opacity calc(var(--ml-motion, 0.3s) * 0.7) ease;
}
/* min-height 0 lets the row shrink to nothing. The clip only holds while a slot opens or closes: at rest a clip, even 16 px
   past the tile (the padding and the negative margin cancel out), cut the glass shadow (`0 12px 32px` reaches about 20 px
   above and 44 px below), which drew hard horizontal bands beside the column. */
.ml-rail__slot-in {
  min-height: 0;
  min-width: 0;
  padding: 16px 16px;
  margin: -16px -16px;
  overflow: visible;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}
.ml-slot-enter-active > .ml-rail__slot-in,
.ml-slot-leave-active > .ml-rail__slot-in {
  overflow-y: clip;
  overflow-x: visible;
}
.ml-slot-enter-from,
.ml-slot-leave-to {
  grid-template-rows: 0fr;
  margin-bottom: 0;
  opacity: 0;
}
.ml-slot-leave-active {
  pointer-events: none;
}
.ml-rail__gap {
  height: var(--ml-rail-sep, 6px);
  margin: -2px 0;
}
/* Undo / redo: one block of glass, a hairline between. */
.ml-rail__group {
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  pointer-events: auto;
}
.ml-rail__group > .ml-item {
  width: var(--ml-rail-group-w, var(--ml-rail-w, 56px));
  min-height: var(--ml-rail-group-h, 43px);
  border-radius: 0;
}
.ml-rail__group > .ml-item:first-child {
  border-radius: 13px 13px 0 0;
}
.ml-rail__group > .ml-item:last-child {
  border-radius: 0 0 13px 13px;
}
.ml-rail__group > .ml-item + .ml-item {
  margin-top: 1px;
}
.ml-rail__group > .ml-item + .ml-item::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 10px;
  right: 10px;
  height: 1px;
  background: color-mix(in srgb, var(--foreground) 12%, transparent);
}
/* Compact (asked for, a fine pointer only): the blocks of undo / redo too. */
@media (pointer: fine) {
  [data-m-density='compact'] .ml-rail__group > .ml-item {
    width: var(--ml-rail-group-w, var(--ml-rail-w, 44px));
    min-height: var(--ml-rail-group-h, 34px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ml-rail {
    transition: none;
    transform: none !important;
  }
  .ml-rail__slot {
    transition: none;
  }
}
</style>

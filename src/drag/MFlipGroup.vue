<!--
  MFlipGroup — a list or a grid whose items glide instead of jumping: a wrapper of Vue's `TransitionGroup`. When an item
  leaves (dropped in a folder, taken away) or arrives (dropped here, a folder opens), **its room closes or opens smoothly while
  it fades**, and the others slide to their new place (FLIP). Nothing pops in or out; ~300 ms on the `--mfg-ease` token
  (default `--ease-in-out`). With `prefers-reduced-motion` nothing moves, nothing fades: an item is there or it is not.

  - `mode="list"` (default): the items stack in a column (block flow, or a flex / grid column with a `gap`). A leaver keeps its
    place in the flow and folds (height, padding, border and the parent's gap close together); the following items follow it
    frame by frame, with no jump at the start or the end. An arriver does the opposite. A reorder glides (FLIP).
  - `mode="grid"`: the items wrap (CSS grid, flex-wrap). A leaver is taken out of the flow where it stands and fades; the
    others glide to their new cell, as an arriver's room opens (FLIP). The container is `position: relative`.
  - **Keys must be stable** (`:key="item.id"`): a moved item keeps its DOM node. Keep the DOM order = the order of the data
    (Vue then moves nothing); a browser cuts the transition of a node that is moved in the DOM, so do not rely on re-inserting
    nodes to reorder big groups: change the data order and let the group glide (it does a FLIP with `transform`, which a move
    does not cut).
  - Give the gap with CSS `gap` on the group, not with margins on the items (the gap opens and closes with the item).
  - A drag in progress: the dragged element is never re-created by the group (same key, same node).

  Props    tag (div) · mode ('list' | 'grid') · ms (300; sets `--mfg-ms`)
  Slot     default: the items (direct children, each with a `key`)
  CSS      --mfg-ms · --mfg-ease
-->
<template>
  <TransitionGroup
    :tag="tag"
    :css="false"
    :move-class="'mfg-move'"
    class="mfg"
    :class="`mfg--${mode}`"
    :style="{ '--mfg-ms': `${ms}ms` }"
    @before-enter="onBeforeEnter"
    @enter="onEnter"
    @enter-cancelled="resetMotion"
    @leave="onLeave"
    @leave-cancelled="resetMotion"
  >
    <slot />
  </TransitionGroup>
</template>

<script setup lang="ts">
import { TransitionGroup } from 'vue'
import { gridBeforeEnter, gridEnter, gridLeave, listBeforeEnter, listEnter, listLeave, resetMotion } from './flip'

const props = withDefaults(defineProps<{ tag?: string; mode?: 'list' | 'grid'; ms?: number }>(), { tag: 'div', mode: 'list', ms: 300 })

const onBeforeEnter = (el: Element) => (props.mode === 'grid' ? gridBeforeEnter(el as HTMLElement) : listBeforeEnter(el as HTMLElement))
const onEnter = (el: Element, done: () => void) => (props.mode === 'grid' ? gridEnter(el as HTMLElement, props.ms, done) : listEnter(el as HTMLElement, props.ms, done))
const onLeave = (el: Element, done: () => void) => (props.mode === 'grid' ? gridLeave(el as HTMLElement, props.ms, done) : listLeave(el as HTMLElement, props.ms, done))
</script>

<style>
.mfg--grid {
  position: relative;
}
/* The others glide to their new place (Vue measures them before and after, puts them back with a transform, then plays it). */
.mfg-move {
  transition: transform var(--mfg-ms, 300ms) var(--mfg-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
@media (prefers-reduced-motion: reduce) {
  .mfg-move {
    transition: none;
  }
}
</style>

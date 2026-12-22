<!--
  MGridView — a grid of tiles, read only: no pointer gesture, nothing is edited here (gesture-os's `createGrid` edits, mastok only
  draws). The grid fills its parent. Each tile is placed by CSS alone from its cell: `--c`, `--r` (column and row, from 0), `--w`, `--h`
  (width and height, in cells), with no measure in JavaScript:
    left = (100% + gap) / columns × c,  width = (100% + gap) / columns × w − gap  (the same for rows).
  - **A tile is its own container** (`container-type: size`): what it holds sets itself on the tile with `cqw`, `cqh` and `@container`.
  - **The key is `tile.id`**: a tile that moves keeps its DOM node, so a canvas, a scene or a player inside it is never rebuilt.
    **It also keeps its place among its siblings**, whatever the order of `tiles` becomes (a new tile goes last): a browser cuts the
    transition of a node that is moved in the DOM, so a tile whose place in the list changed would jump instead of gliding.
  - **Motion**: a moved or resized tile glides (`--mhm-ms`, 300 ms; the `ms` prop sets it on the grid, else any ancestor may); a tile
    that arrives or leaves fades and steps by a hair. The grid settling on another size (the screen turned: columns and rows swap)
    puts the tiles in place with no glide. Reduced motion: nothing moves, nothing fades.
-->
<template>
  <TransitionGroup
    tag="div"
    name="mhm-tile"
    class="mhm-grid"
    :class="{ 'mhm-grid--still': still }"
    :style="{ '--mhm-cols': limits.columns, '--mhm-rows': limits.rows, '--mhm-gap': gap, ...(ms === undefined ? {} : { '--mhm-ms': `${ms}ms` }) }"
  >
    <div
      v-for="tile in ordered"
      :key="tile.id"
      class="mhm-grid__tile"
      v-bind="{ ...attrsOf(tile), 'data-mhm-tile': tile.id }"
      :style="{ '--c': tile.col, '--r': tile.row, '--w': tile.width, '--h': tile.height }"
    >
      <slot name="tile" :tile="tile" />
    </div>
  </TransitionGroup>
</template>

<script setup lang="ts" generic="T extends GridTile">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { GridTile } from 'gesture-os/grid'

const props = withDefaults(
  defineProps<{
    /** The tiles, in cells. */
    tiles: readonly T[]
    /** The size of the grid, in cells. */
    limits: { columns: number; rows: number }
    /** The gap between tiles: any CSS length. */
    gap?: string
    /** Attributes (and `class`) put on each tile's element. `data-mhm-tile` and the placement variables are always set. */
    tileAttrs?: (tile: T) => Record<string, string | undefined>
    /** Duration of the glide, in ms: sets `--mhm-ms` on the grid. Not given, the variable is read from the ancestors (300 ms without one). */
    ms?: number
  }>(),
  { gap: '8px', tileAttrs: undefined, ms: undefined },
)

defineSlots<{
  /** What a tile holds. */
  tile(props: { tile: T }): unknown
}>()

const attrsOf = (tile: T): Record<string, string | undefined> => props.tileAttrs?.(tile) ?? {}

// The nodes keep their order: the tiles that stay are drawn in the order they had, the new ones after them. (The place of a tile is
// its cell, never its rank; a node moved among its siblings would lose its transition and jump.)
let rank: string[] = []
const ordered = computed<readonly T[]>(() => {
  const byId = new Map(props.tiles.map((tile) => [tile.id, tile]))
  if (byId.size !== props.tiles.length) return props.tiles   // ids in double: nothing to keep, drawn as given
  const ids = rank.filter((id) => byId.has(id))
  const known = new Set(ids)
  for (const tile of props.tiles) if (!known.has(tile.id)) ids.push(tile.id)
  rank = ids
  return ids.map((id) => byId.get(id)!)
})

// The grid changes size (the screen was turned): the tiles take their new places with no glide.
const still = ref(false)
let frame = 0
watch(
  () => `${props.limits.columns}x${props.limits.rows}`,
  async () => {
    still.value = true
    await nextTick()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (still.value = false))))
  },
)
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<style>
.mhm-grid {
  position: relative;
  width: 100%;
  height: 100%;
}
.mhm-grid__tile {
  position: absolute;
  box-sizing: border-box;
  left: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-cols, 1) * var(--c, 0));
  top: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-rows, 1) * var(--r, 0));
  width: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-cols, 1) * var(--w, 1) - var(--mhm-gap, 8px));
  height: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-rows, 1) * var(--h, 1) - var(--mhm-gap, 8px));
  container-type: size;
  transition:
    left var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    top var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    width var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    height var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    transform var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-grid--still .mhm-grid__tile {
  transition: none;
}
/* Arrives or leaves: it fades and steps by a hair; the place it had stays its own (a leaving tile does not slide). */
.mhm-tile-enter-from,
.mhm-tile-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
.mhm-tile-leave-active {
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .mhm-grid__tile {
    transition: none;
  }
  /* Nothing fades either: a tile is there, or it is not. */
  .mhm-tile-enter-from,
  .mhm-tile-leave-to {
    opacity: 1;
    transform: none;
  }
}
</style>

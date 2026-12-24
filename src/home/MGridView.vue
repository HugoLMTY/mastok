<!--
  MGridView — a grid of tiles. It only draws: no pointer gesture is read here (gesture-os's `createGrid` edits, see `edit` below). The grid fills its parent. Each tile is placed by CSS alone from its cell: `--c`, `--r` (column and row, from 0), `--w`, `--h`
  (width and height, in cells), with no measure in JavaScript:
    left = (100% + gap) / columns × c,  width = (100% + gap) / columns × w − gap  (the same for rows).
  - **A tile is its own container** (`container-type: size`): what it holds sets itself on the tile with `cqw`, `cqh` and `@container`.
  - **The key is `tile.id`**: a tile that moves keeps its DOM node, so a canvas, a scene or a player inside it is never rebuilt.
    **It also keeps its place among its siblings**, whatever the order of `tiles` becomes (a new tile goes last): a browser cuts the
    transition of a node that is moved in the DOM, so a tile whose place in the list changed would jump instead of gliding.
  - **Motion**: a moved or resized tile glides (`--mhm-ms`, 300 ms; the `ms` prop sets it on the grid, else any ancestor may); a tile
    that arrives or leaves fades and steps by a hair. The grid settling on another size (the screen turned: columns and rows swap)
    puts the tiles in place with no glide. Reduced motion: nothing moves, nothing fades.
  - **`edit`** draws what an editor needs on each tile, and still reads no gesture: a veil over the tile (`data-mhm-grip`: the
    content takes no pointer, the whole tile is the handle), a corner (`data-mhm-resize`), a button that emits `remove` and, for
    the tiles `editOptions` accepts, one at the other top corner that emits `options`. Whoever
    edits gives those elements to its `createGrid` (`grid.mount`), draws the plan it previews as `tiles`, and passes the tile that
    follows the pointer as `held` (its box in px of the grid: that tile is drawn there, with no glide).
-->
<template>
  <TransitionGroup
    tag="div"
    name="mhm-tile"
    class="mhm-grid"
    move-class="mhm-tile--placed"
    :class="{ 'mhm-grid--still': still, 'mhm-grid--edit': edit }"
    :style="{ '--mhm-cols': limits.columns, '--mhm-rows': limits.rows, '--mhm-gap': gap, ...(ms === undefined ? {} : { '--mhm-ms': `${ms}ms` }) }"
  >
    <div
      v-for="tile in ordered"
      :key="tile.id"
      class="mhm-grid__tile"
      :class="{ 'mhm-grid__tile--held': held?.id === tile.id }"
      v-bind="{ ...attrsOf(tile), 'data-mhm-tile': tile.id }"
      :style="styleOf(tile)"
    >
      <slot name="tile" :tile="tile" />
      <Transition name="mhm-edit">
        <div v-if="edit" class="mhm-edit__veil" v-bind="{ 'data-mhm-grip': '' }" :aria-label="textOf('move', tile)" />
      </Transition>
      <Transition name="mhm-edit">
        <button v-if="edit" type="button" class="mhm-edit__remove" :aria-label="textOf('remove', tile)" @click="emit('remove', tile)">
          <slot name="remove-icon"><span class="mhm-edit__cross" aria-hidden="true" /></slot>
        </button>
      </Transition>
      <Transition name="mhm-edit">
        <button v-if="edit && editOptions?.(tile)" type="button" class="mhm-edit__options" :aria-label="textOf('options', tile)" @click="emit('options', tile)">
          <slot name="options-icon"><span class="mhm-edit__dots" aria-hidden="true" /></slot>
        </button>
      </Transition>
      <Transition name="mhm-edit">
        <MResizeHandle v-if="edit" class="mhm-edit__corner" v-bind="{ 'data-mhm-resize': '' }" :keyboard="false" :active="held?.id === tile.id" :label="textOf('resize', tile)" />
      </Transition>
    </div>
    <!-- Something dragged in from outside: the cells it would take (none while it is over a place that does not fit), and the ghost that follows the pointer. -->
    <div v-if="drop && drop.inside && drop.valid" key="mhm:spot" class="mhm-grid__spot" :style="{ '--c': drop.col, '--r': drop.row, '--w': drop.width, '--h': drop.height }" aria-hidden="true" />
    <div v-if="drop" key="mhm:ghost" class="mhm-grid__ghost" :style="{ left: `${drop.box.x}px`, top: `${drop.box.y}px`, width: `${drop.box.width}px`, height: `${drop.box.height}px` }" aria-hidden="true">
      <slot name="ghost" />
    </div>
  </TransitionGroup>
</template>

<script setup lang="ts" generic="T extends GridTile">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { GridTile } from 'gesture-os/grid'
import MResizeHandle from '../MResizeHandle.vue'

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
    /** Draws the editing handles on every tile (see the header). */
    edit?: boolean
    /** The tile that follows the pointer: drawn at this box (px from the grid's top left), with no glide. */
    held?: { id: string; box: { x: number; y: number; width: number; height: number } } | null
    /** Something dragged in from outside (`createGrid`'s `track` of kind `place`): its ghost's box in px of the grid, the cells it would take. */
    drop?: { box: { x: number; y: number; width: number; height: number }; col: number; row: number; width: number; height: number; valid: boolean; inside: boolean } | null
    /** `aria-label` of a tile's handles. */
    editLabel?: (part: 'move' | 'resize' | 'remove' | 'options', tile: T) => string
    /** While `edit` is on, a tile this says `true` for has a second button, at its top right, which emits `options`. */
    editOptions?: (tile: T) => boolean
  }>(),
  { gap: '8px', tileAttrs: undefined, ms: undefined, edit: false, held: null, drop: null, editLabel: undefined, editOptions: undefined },
)

const emit = defineEmits<{ remove: [tile: T]; options: [tile: T] }>()

defineSlots<{
  /** What a tile holds. */
  tile(props: { tile: T }): unknown
  /** The picture of the button that removes a tile (`edit`). Default: a drawn cross. */
  'remove-icon'(props: Record<string, never>): unknown
  /** The picture of the settings button of a tile (`editOptions`). Default: three dots. */
  'options-icon'(props: Record<string, never>): unknown
  /** What the ghost of `drop` shows. */
  ghost(props: Record<string, never>): unknown
}>()

const textOf = (part: 'move' | 'resize' | 'remove' | 'options', tile: T): string | undefined => props.editLabel?.(part, tile)
function styleOf(tile: T): Record<string, string | number> {
  const cell = { '--c': tile.col, '--r': tile.row, '--w': tile.width, '--h': tile.height }
  const h = props.held
  if (!h || h.id !== tile.id) return cell
  return { ...cell, left: `${h.box.x}px`, top: `${h.box.y}px`, width: `${h.box.width}px`, height: `${h.box.height}px` }
}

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
/* The tiles are placed by their cells: Vue's TransitionGroup must not move them too (its FLIP writes `style.transform`). This is
   the group's `move-class`, which Vue only reads on a clone to decide: with no transform transition it leaves the tiles alone. */
.mhm-grid__tile.mhm-tile--placed {
  transition-property: opacity;
}
/* Editing. The tile that follows the pointer: above the others, with no glide and a shadow. */
.mhm-grid__tile--held {
  z-index: 2;
  transition: none;
}
.mhm-grid--edit .mhm-grid__tile {
  --_edit-target: max(44px, calc(var(--mhm-u, 8px) * 4));
}
.mhm-edit__veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: var(--mhm-edit-radius, calc(var(--mhm-u, 8px) * 2));
  outline: 2px dashed color-mix(in srgb, var(--foreground, CanvasText) 35%, transparent);
  outline-offset: -2px;
  cursor: grab;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}
.mhm-grid__tile--held .mhm-edit__veil,
.mhm-grid__tile[data-gos-lifted] .mhm-edit__veil {
  outline-style: solid;
  outline-color: var(--primary, Highlight);
  cursor: grabbing;
  box-shadow: var(--glass-shadow, 0 8px 24px color-mix(in srgb, CanvasText 20%, transparent));
}
.mhm-edit__remove,
.mhm-edit__options {
  position: absolute;
  top: 0;
  z-index: 4;
  display: grid;
  place-items: center;
  width: var(--_edit-target);
  height: var(--_edit-target);
  max-width: 50cqw;
  max-height: 50cqh;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  color: var(--foreground, CanvasText);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.mhm-edit__remove {
  left: 0;
}
.mhm-edit__options {
  right: 0;
}
/* The disc is smaller than the target: the finger gets the whole corner, the eye a small button. */
.mhm-edit__remove::before,
.mhm-edit__options::before {
  content: '';
  position: absolute;
  width: min(62%, 28px);
  height: min(62%, 28px);
  /* 22 px at least, but never over its half of a narrow tile: the two discs do not touch. */
  min-width: min(22px, 44cqw);
  min-height: min(22px, 44cqw);
  border-radius: 50%;
  corner-shape: round;
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  background: var(--card, Canvas);
  box-shadow: 0 1px 4px color-mix(in srgb, CanvasText 25%, transparent);
}
.mhm-edit__remove > *,
.mhm-edit__options > * {
  position: relative;
}
.mhm-edit__cross {
  position: relative;
  width: 10px;
  height: 10px;
}
.mhm-edit__cross::before,
.mhm-edit__cross::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 12px;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
  transform: translate(-50%, -50%) rotate(45deg);
}
.mhm-edit__cross::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}
.mhm-edit__dots {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  corner-shape: round;
  background: currentColor;
  box-shadow: -6px 0 currentColor, 6px 0 currentColor;
}
.mhm-edit__remove:focus-visible,
.mhm-edit__options:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: -4px;
}
/* The resize grip is Mastok's own (MResizeHandle): an arc that follows the tile's rounded corner (`--mhm-edit-radius`). */
.mhm-grid--edit .mhm-grid__tile {
  --m-resize-radius: var(--mhm-edit-radius, calc(var(--mhm-u, 8px) * 2));
  --mf-grip: var(--_edit-target);
}
.mhm-edit__corner.m-resize {
  z-index: 4;
  max-width: 50cqw;
  max-height: 50cqh;
  opacity: 0.75;
}
.mhm-edit__corner.m-resize:hover,
.mhm-edit__corner.m-resize[data-gos-air],
.mhm-edit__corner.m-resize--active,
.mhm-grid__tile[data-gos-resizing] .mhm-edit__corner.m-resize {
  opacity: 1;
}
.mhm-edit__corner .m-resize__arc {
  filter: drop-shadow(0 0 2px color-mix(in srgb, Canvas 80%, transparent));
}
/* Dragged in from outside. The spot is placed by its cells like a tile, and glides from one to the next. */
.mhm-grid__spot {
  position: absolute;
  z-index: 1;
  box-sizing: border-box;
  left: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-cols, 1) * var(--c, 0));
  top: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-rows, 1) * var(--r, 0));
  width: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-cols, 1) * var(--w, 1) - var(--mhm-gap, 8px));
  height: calc((100% + var(--mhm-gap, 8px)) / var(--mhm-rows, 1) * var(--h, 1) - var(--mhm-gap, 8px));
  border-radius: var(--mhm-edit-radius, calc(var(--mhm-u, 8px) * 2));
  background: color-mix(in srgb, var(--primary, Highlight) 16%, transparent);
  outline: 2px solid var(--primary, Highlight);
  outline-offset: -2px;
  pointer-events: none;
  transition:
    left var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    top var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-grid__ghost {
  position: absolute;
  z-index: 5;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: var(--mhm-edit-radius, calc(var(--mhm-u, 8px) * 2));
  background: var(--glass-card, color-mix(in srgb, var(--card, Canvas) 78%, transparent));
  box-shadow: var(--glass-shadow, 0 8px 24px color-mix(in srgb, CanvasText 20%, transparent));
  color: var(--foreground, inherit);
  opacity: 0.9;
  pointer-events: none;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-grid__spot.mhm-tile-enter-from,
.mhm-grid__spot.mhm-tile-leave-to,
.mhm-grid__ghost.mhm-tile-enter-from,
.mhm-grid__ghost.mhm-tile-leave-to {
  opacity: 0;
  transform: none;
}
.mhm-edit-enter-active,
.mhm-edit-leave-active {
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-edit-enter-from,
.mhm-edit-leave-to {
  opacity: 0;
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
  .mhm-grid__tile,
  .mhm-grid__spot,
  .mhm-grid__ghost {
    transition: none;
  }
  /* Nothing fades either: a tile is there, or it is not. */
  .mhm-tile-enter-from,
  .mhm-tile-leave-to {
    opacity: 1;
    transform: none;
  }
  .mhm-edit-enter-active,
  .mhm-edit-leave-active {
    transition: none;
  }
}
</style>

<!--
  MContextMenuPanel — one level of MContextMenu (internal): a glass panel at a fixed place, clamped inside the viewport.
  The first level sits at the point where the menu was asked (flipped left / up when it would overflow), or hangs from the
  button that opened it (`opener`); a submenu sits against its row (to the right, flipped to the left when there is no room). Not exported.
-->
<template>
  <div
    ref="el"
    class="mcm"
    :class="{ 'mcm--sub': level > 0, 'mcm--ready': ready }"
    :style="{ left: `${pos.x}px`, top: `${pos.y}px` }"
    role="menu"
    :aria-label="label"
    :aria-activedescendant="focusId ? domId(focusId) : undefined"
    tabindex="-1"
    v-bind="{ 'data-mcm-level': level }"
    @contextmenu.prevent
  >
    <div v-if="title" class="mcm__title" role="presentation"><span v-if="swatch" class="mcm__title-dot" :style="{ background: swatch }" />{{ title }}</div>
    <MContextMenuList :entries="entries" :level="level" :focus-id="focusId" :focus-swatch="focusSwatch" :dom-id="domId" :icons="icons" @pick="$emit('pick', $event)" @hover="(it, l) => $emit('hover', it, l)" @picker-start="$emit('picker-start')" @picker-end="$emit('picker-end')" @value="(it, v) => $emit('value', it, v)" />
  </div>
</template>

<script lang="ts">
/** The side of the button a menu opens on. */
export type OpenerSide = 'top' | 'bottom' | 'left' | 'right'
/** The button a menu hangs from: its rect in the viewport, and the side to open on. */
export interface MenuOpener { x: number; y: number; width: number; height: number; side: OpenerSide }
</script>

<script setup lang="ts">
import { nextTick, onMounted, reactive, ref, watch } from 'vue'
import type { ItemView, MenuEntry } from 'gesture-os/layout'
import MContextMenuList from './MContextMenuList.vue'
import type { MLayoutIconResolver } from './icons'

const props = defineProps<{
  entries: readonly MenuEntry[]
  level: number
  /** The first level: where the menu was asked. A submenu: finds the rect of its row. */
  at?: { x: number; y: number }
  anchor?: () => DOMRect | null
  /** The first level of a menu opened from an item. */
  opener?: MenuOpener
  title?: string | null
  swatch?: string | null
  label?: string
  focusId?: string | null
  focusSwatch?: number | null
  uid: string
  icons?: MLayoutIconResolver
}>()
defineEmits<{ pick: [item: ItemView]; hover: [item: ItemView, level: number]; 'picker-start': []; 'picker-end': []; value: [item: ItemView, value: string] }>()

const MARGIN = 8
const el = ref<HTMLElement | null>(null)
const pos = reactive({ x: 0, y: 0 })
const ready = ref(false)
const domId = (id: string): string => `mcm-${props.uid}-${id}`

/** Where a menu of `w` × `h` hangs from its button: on its side, on the other one when only that one has the room. */
function hang(o: MenuOpener, w: number, h: number, gap: number): { x: number; y: number } {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pick = (first: number, fits: boolean, other: number, otherFits: boolean): number => (!fits && otherFits ? other : first)
  if (o.side === 'top' || o.side === 'bottom') {
    const below = o.y + o.height + gap
    const above = o.y - gap - h
    const down = o.side === 'bottom'
    const fitsBelow = below + h <= vh - MARGIN
    const fitsAbove = above >= MARGIN
    return { x: o.x, y: down ? pick(below, fitsBelow, above, fitsAbove) : pick(above, fitsAbove, below, fitsBelow) }
  }
  const after = o.x + o.width + gap
  const before = o.x - gap - w
  const right = o.side === 'right'
  const fitsAfter = after + w <= vw - MARGIN
  const fitsBefore = before >= MARGIN
  return { x: right ? pick(after, fitsAfter, before, fitsBefore) : pick(before, fitsBefore, after, fitsAfter), y: o.y }
}

function place(): void {
  const node = el.value
  if (!node) return
  const w = node.offsetWidth
  const h = node.offsetHeight
  const vw = window.innerWidth
  const vh = window.innerHeight
  let x: number
  let y: number
  const rect = props.level > 0 ? props.anchor?.() ?? null : null
  if (props.level === 0 && props.opener) {
    const gap = Number.parseFloat(getComputedStyle(node).getPropertyValue('--mcm-anchor-gap'))
    ;({ x, y } = hang(props.opener, w, h, Number.isFinite(gap) ? gap : 6))
  } else if (rect) {
    // against the row: to its right, else to its left; its first row lines up with the parent's row.
    x = rect.right + 2 + w <= vw - MARGIN ? rect.right + 2 : rect.left - 2 - w
    y = rect.top - 7
    if (y + h > vh - MARGIN) y = vh - MARGIN - h
  } else {
    const at = props.at ?? { x: 0, y: 0 }
    x = at.x + w > vw - MARGIN ? at.x - w : at.x
    y = at.y + h > vh - MARGIN ? at.y - h : at.y
  }
  // A hung menu stays aligned with a button nearer to the screen's edge than the margin (a menu bar's first title).
  const o = props.level === 0 ? props.opener : undefined
  const vertical = o?.side === 'top' || o?.side === 'bottom'
  const minX = o && vertical ? Math.min(MARGIN, Math.max(0, o.x)) : MARGIN
  const minY = o && !vertical ? Math.min(MARGIN, Math.max(0, o.y)) : MARGIN
  pos.x = Math.max(minX, Math.min(x, Math.max(minX, vw - MARGIN - w)))
  pos.y = Math.max(minY, Math.min(y, Math.max(minY, vh - MARGIN - h)))
  ready.value = true
}

onMounted(place)
watch(
  () => [props.at?.x, props.at?.y, props.entries.length, props.opener?.x, props.opener?.y, props.opener?.width, props.opener?.height, props.opener?.side].join(' '),
  () => { void nextTick(place) },
)
</script>

<style>
.mcm {
  position: fixed;
  z-index: var(--mcm-z, 2000010);
  box-sizing: border-box;
  min-width: var(--mcm-min-width, var(--_mcm-min-width, 220px));
  max-width: min(var(--mcm-max-width, 360px), calc(100vw - 16px));
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px;
  border: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
  border-radius: 14px;
  color: var(--foreground);
  background: color-mix(in srgb, var(--card) var(--mcm-opacity, 74%), transparent);
  box-shadow: var(--mcm-shadow, 0 16px 40px rgb(0 0 0 / 0.42), inset 0 1px 0 rgb(255 255 255 / 0.06));
  -webkit-backdrop-filter: var(--mcm-filter, blur(24px) saturate(160%));
  backdrop-filter: var(--mcm-filter, blur(24px) saturate(160%));
  font-size: 15px;
  line-height: 1.25;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  outline: none;
  visibility: hidden;
}
.mcm--ready {
  visibility: visible;
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .mcm {
    background: var(--card);
  }
}
.mcm__title {
  padding: 6px 10px 4px;
  color: var(--muted-foreground);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.mcm__title-dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 8px;
  vertical-align: -1px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--foreground) 28%, transparent);
  box-sizing: border-box;
}
/* Compact (asked for, a fine pointer only). The app's `--mcm-row-h` / `--mcm-min-width` still win: compact only moves
   the fallbacks. */
@media (pointer: fine) {
  [data-m-density='compact'] .mcm {
    --_mcm-row-h: 26px;
    --_mcm-min-width: 210px;
    padding: 4px;
    border-radius: 8px;
    font-size: 12px;
  }
  [data-m-density='compact'] .mcm__title {
    padding: 4px 8px 2px;
    font-size: 11px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .mcm--ready {
    animation: mcm-in 0.12s ease-out;
  }
  @keyframes mcm-in {
    from { opacity: 0; transform: scale(0.98); }
  }
}
</style>

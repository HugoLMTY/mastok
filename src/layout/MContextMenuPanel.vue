<!--
  MContextMenuPanel — one level of MContextMenu (internal): a glass panel at a fixed place, clamped inside the viewport.
  The first level sits at the point where the menu was asked (flipped left / up when it would overflow); a submenu sits
  against its row (to the right, flipped to the left when there is no room). Not exported.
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
  if (rect) {
    // against the row: to its right, else to its left; its first row lines up with the parent's row.
    x = rect.right + 2 + w <= vw - MARGIN ? rect.right + 2 : rect.left - 2 - w
    y = rect.top - 7
    if (y + h > vh - MARGIN) y = vh - MARGIN - h
  } else {
    const at = props.at ?? { x: 0, y: 0 }
    x = at.x + w > vw - MARGIN ? at.x - w : at.x
    y = at.y + h > vh - MARGIN ? at.y - h : at.y
  }
  pos.x = Math.max(MARGIN, Math.min(x, Math.max(MARGIN, vw - MARGIN - w)))
  pos.y = Math.max(MARGIN, Math.min(y, Math.max(MARGIN, vh - MARGIN - h)))
  ready.value = true
}

onMounted(place)
watch(() => [props.at?.x, props.at?.y, props.entries.length], () => { void nextTick(place) })
</script>

<style>
.mcm {
  position: fixed;
  z-index: var(--mcm-z, 2000010);
  box-sizing: border-box;
  min-width: var(--mcm-min-width, 220px);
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
@media (prefers-reduced-motion: no-preference) {
  .mcm--ready {
    animation: mcm-in 0.12s ease-out;
  }
  @keyframes mcm-in {
    from { opacity: 0; transform: scale(0.98); }
  }
}
</style>

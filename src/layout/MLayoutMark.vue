<!--
  MLayoutMark — a source of new separators or spacers: drag it into any zone that accepts items, or press it to add one.
  A press puts it between the last two tiles of the zone (a mark at the very end would not show): of `zone`, else of the
  zone the person arranged last, else of the first that has a place. It is disabled when no zone has one.

  Props  mark (`separator` | `spacer`) · zone (a zone id) · layout (default: the provided one) · texts
-->
<template>
  <button type="button" class="ml-mark" :disabled="!move" :aria-label="label" :title="label" v-bind="attrs" @pointerdown="onDown" @click="press">
    <MFloatIcon :name="MARK_ICONS[mark]" :size="16" />
    <span class="ml-mark__name">{{ mark === 'spacer' ? t.markSpacer : t.markSeparator }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed, inject, onScopeDispose, shallowRef } from 'vue'
import type { LayoutCore, LayoutMark } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { MFloatIcon } from '../icons'
import { arrangeOf, MARK_ICONS, newMarkMove } from './arrange'
import { useMLayoutTexts, type MLayoutTexts } from './texts'

const props = defineProps<{
  /** Which of the two it adds. */
  mark: LayoutMark
  /** The zone a press adds to. Default: the zone the person arranged last, else the first that has a place. */
  zone?: string
  /** Default: the provided layout. */
  layout?: LayoutCore
  texts?: Partial<MLayoutTexts>
}>()

const layout: LayoutCore = props.layout ?? (inject(layoutKey, null) as LayoutCore)
if (!layout) throw new Error('mastok/layout: give MLayoutMark a layout (prop) or call provideLayout() in an ancestor')
const t = useMLayoutTexts(() => props.texts)
const label = computed(() => (props.mark === 'spacer' ? t.value.addSpacer : t.value.addSeparator))

// `canPlaceMark` and the zones are not reactive: every change of the layout reads them again.
const version = shallowRef(0)
onScopeDispose(layout.subscribe(() => { version.value++ }))
onScopeDispose(layout.subscribeItems(() => { version.value++ }))

const arrange = computed(() => arrangeOf(layout))
const move = computed(() => {
  void version.value
  if (arrange.value && !arrange.value.marks) return null
  return newMarkMove(layout, props.mark, props.zone)
})
const attrs = computed(() => arrange.value?.markAttrs(props.mark, null) ?? {})

let down: { x: number; y: number } | null = null
function onDown(e: PointerEvent): void {
  down = { x: e.clientX, y: e.clientY }
}
function press(e: MouseEvent): void {
  // a drag that ends on its own source still sends a click
  if (e.detail !== 0 && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return
  // the zone arranged last is not reactive: ask again now
  const next = move.value ? newMarkMove(layout, props.mark, props.zone) : null
  if (!next) return
  if (arrange.value) arrange.value.apply(next)
  else layout.addMark(next.mark, next.to!, next.index)
}
</script>

<style>
.ml-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--ml-mark-h, 36px);
  min-width: 0;
  padding: 0 12px;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--foreground) 6%, transparent);
  color: var(--foreground);
  font: inherit;
  font-size: 13px;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.ml-mark:disabled {
  opacity: 0.4;
  cursor: default;
}
@media (hover: hover) {
  .ml-mark:not(:disabled):hover {
    background: color-mix(in srgb, var(--foreground) 12%, transparent);
  }
}
.ml-mark:not(:disabled)[data-gos-air] {
  background: color-mix(in srgb, var(--foreground) 12%, transparent);
}
.ml-mark:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
.ml-mark__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (pointer: coarse) {
  .ml-mark {
    min-height: var(--ml-mark-h, 44px);
  }
}
</style>

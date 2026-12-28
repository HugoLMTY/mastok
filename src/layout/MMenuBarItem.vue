<!--
  MMenuBarItem — one title of MMenuBar (internal). Registered with gesture-os as its item, so a mouse or touch tap is read
  there and a `click` with a pointer behind it emits nothing here. Not exported.
-->
<template>
  <button
    ref="el"
    type="button"
    class="mmb__item"
    :class="{ 'is-active': item.active, 'is-focused': item.focused }"
    role="menuitem"
    aria-haspopup="menu"
    :aria-expanded="item.active ? 'true' : 'false'"
    :aria-label="ariaLabel"
    :aria-keyshortcuts="item.key ? keyAria(item.key) : undefined"
    :title="item.title || item.short || item.key ? itemTitle(item) : undefined"
    :disabled="!item.enabled"
    :tabindex="tabbable ? 0 : -1"
    v-bind="dataAttrs"
    @click="onClick"
    @keydown="onKey"
    @pointerenter="onEnter"
    @focus="$emit('focus')"
  >
    <span class="mmb__label">{{ item.short ?? item.label }}<b v-if="item.badge !== null" class="mmb__badge">{{ item.badge }}</b></span>
  </button>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { ItemView } from 'gesture-os/layout'
import { layoutKey, useLayoutItem } from 'gesture-os/layout/vue'
import { arrangeOf } from './arrange'
import { itemTitle, keyAria } from './shared'

const props = defineProps<{ item: ItemView; zone: string; tabbable: boolean }>()
const emit = defineEmits<{ enter: [item: ItemView, button: HTMLElement]; focus: [] }>()

const el = ref<HTMLElement | null>(null)
const layout = inject(layoutKey)!
useLayoutItem(() => props.item.id, el, () => props.zone)

const ariaLabel = computed(() => {
  const label = props.item.ariaLabel ?? props.item.label
  return props.item.badge !== null ? `${label}, ${props.item.badge}` : label
})
const dataAttrs = computed(() => ({
  'data-ml-item': props.item.id,
  'data-ml-zone': props.zone,
  'data-active': props.item.active ? '' : undefined,
  'data-focused': props.item.focused ? '' : undefined,
  ...arrangeOf(layout)?.sourceAttrs(props.item.id, props.zone),
}))

/** A tap from the keyboard: the layout opens (or closes) the menu, against this button. */
function tapByKey(): void {
  const r = el.value?.getBoundingClientRect()
  layout.emit(props.item.id, 'tap', {
    source: 'key',
    zone: props.zone,
    ...(r ? { at: { x: r.left, y: r.bottom }, anchor: { x: r.left, y: r.top, width: r.width, height: r.height } } : {}),
  })
}
/** Enter or Space: a `click` with no pointer behind it. */
function onClick(e: MouseEvent): void {
  if (e.detail === 0) tapByKey()
}
/** ArrowDown opens. While a menu is open its own listener takes the key before it gets here. */
function onKey(e: KeyboardEvent): void {
  if (e.key !== 'ArrowDown' || e.ctrlKey || e.metaKey || e.altKey || layout.menu.view()) return
  e.preventDefault()
  e.stopPropagation()
  tapByKey()
}
function onEnter(e: PointerEvent): void {
  if (e.pointerType === 'mouse' && el.value) emit('enter', props.item, el.value)
}
</script>

<style>
/* The whole height of the bar is the target; the ground that lights up is inside it. */
.mmb__item {
  flex: none;
  display: flex;
  align-items: center;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  outline: none;
}
.mmb__label {
  padding: 7px 12px;
  border-radius: var(--mmb-radius, var(--_mmb-radius, 8px));
  line-height: 1.25;
  white-space: nowrap;
  transition: background-color 0.08s ease;
}
.mmb__item:not(:disabled):hover .mmb__label {
  background: color-mix(in srgb, var(--foreground) 9%, transparent);
}
.mmb__item:not(:disabled)[data-gos-air] .mmb__label {
  background: color-mix(in srgb, var(--foreground) 9%, transparent);
}
.mmb__item:not(:disabled):active .mmb__label {
  background: color-mix(in srgb, var(--foreground) 16%, transparent);
}
.mmb__item:not(:disabled)[data-gos-air="down"] .mmb__label {
  background: color-mix(in srgb, var(--foreground) 16%, transparent);
}
/* Its menu is open. */
.mmb__item.is-active:not(:disabled) .mmb__label {
  background: color-mix(in srgb, var(--foreground) 16%, transparent);
}
.mmb__item:focus-visible .mmb__label,
.mmb__item.is-focused .mmb__label {
  box-shadow: inset 0 0 0 2px var(--ring, var(--foreground));
}
.mmb__item:disabled {
  opacity: 0.4;
  cursor: default;
}
.mmb__badge {
  margin-left: 6px;
  color: var(--muted-foreground);
  font-size: 0.85em;
}
@media (prefers-reduced-motion: reduce) {
  .mmb__label {
    transition: none;
  }
}
@media (pointer: fine) {
  [data-m-density='compact'] .mmb__label {
    padding: 3px 9px;
  }
}
</style>

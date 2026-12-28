<!--
  MContextMenuRow — one row of MContextMenu (internal): icon column, label, shortcut or chevron, then the app's `row-end`
  slot (read by injection), whose clicks stay in it. Not exported.
-->
<template>
  <div
    :id="domId"
    class="mcm-row"
    :class="{ 'is-focused': focused, 'is-disabled': !item.enabled, 'is-armed': item.armed, 'is-active': item.active, 'is-open': submenu && entry.type === 'submenu' && entry.open, 'is-danger': danger, 'has-swatch': dotted, 'has-input': hasInput, 'has-swatches': isSwatches, 'is-inline': inline }"
    :role="role"
    :aria-label="isSwatches ? item.label : undefined"
    tabindex="-1"
    :aria-disabled="item.enabled ? undefined : 'true'"
    :aria-checked="role === 'menuitemcheckbox' ? (item.active ? 'true' : 'false') : undefined"
    :aria-haspopup="submenu && !inline ? 'menu' : undefined"
    :aria-expanded="submenu ? (entry.type === 'submenu' && entry.open ? 'true' : 'false') : undefined"
    :aria-keyshortcuts="item.key ? keyAria(item.key) : undefined"
    :style="tintStyle"
    v-bind="rowAttrs"
    @click.stop="onClick"
    @pointerenter="onEnter"
    @contextmenu.prevent
  >
    <span class="mcm-row__icon" aria-hidden="true">
      <span v-if="dotted" class="mcm-row__dot" :style="{ background: item.swatch ?? undefined }" />
      <MLayoutIcon v-else-if="item.icon" :name="item.icon" :label="item.label" :size="18" :stroke-width="1.8" :icons="icons" />
      <svg v-if="dotted ? item.active : !item.icon && item.active" class="mcm-row__check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
    </span>
    <span class="mcm-row__label">{{ item.label }}</span>
    <span v-if="hasInput" class="mcm-row__pick" aria-hidden="true">
      <span class="mcm-row__pick-dot" :style="{ background: item.swatch ?? '#000000' }" />
      <input ref="picker" class="mcm-row__color" type="color" tabindex="-1" :value="pickerValue" @click.stop @change="onChange" @blur="emit('picker-end')" />
    </span>
    <span v-if="isSwatches" class="mcm-row__swatches">
      <button
        v-for="(c, i) in item.swatches"
        :key="c.value + i"
        type="button"
        class="mcm-row__sw"
        :class="{ 'is-current': isCurrent(c.value), 'is-kbd': focused && focusSwatch === i }"
        tabindex="-1"
        :disabled="!item.enabled"
        :aria-label="c.label ?? c.value"
        :aria-pressed="isCurrent(c.value) ? 'true' : 'false'"
        :title="c.label ?? undefined"
        :style="{ background: c.value }"
        @click.stop="onSwatch(c.value)"
      />
    </span>
    <svg v-if="submenu && inline" class="mcm-row__chevron mcm-row__chevron--down" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    <svg v-else-if="submenu" class="mcm-row__chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
    <span v-else-if="item.keyLabel" class="mcm-row__key" aria-hidden="true">{{ item.keyLabel }}</span>
    <span v-if="(endSlot || pin) && endMenu" class="mcm-row__end" @click.stop @contextmenu.stop.prevent>
      <SlotRender v-if="endSlot" :slot="endSlot" :args="{ item, entry, menu: endMenu, focused }" />
      <MLayoutPin v-if="pin" :item="item.id" :zone="pin" :layout="layout ?? undefined" />
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { ItemView, MenuEntry } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { arrangeOf } from './arrange'
import { MLayoutIcon, type MLayoutIconResolver } from './icons'
import MLayoutPin from './MLayoutPin.vue'
import SlotRender from './SlotRender'
import { keyAria, menuRowEndKey, tintOf } from './shared'

const props = defineProps<{
  entry: Extract<MenuEntry, { type: 'item' | 'submenu' }>
  focused: boolean
  /** On a swatches row: the index of the colour under the keyboard. */
  focusSwatch?: number | null
  domId: string
  icons?: MLayoutIconResolver
}>()
const emit = defineEmits<{
  pick: [item: ItemView]
  hover: [item: ItemView]
  /** The native colour picker is about to open (the menu must not close while it is). */
  'picker-start': []
  /** The picker closed (blur of its input). */
  'picker-end': []
  /** A colour was chosen in the picker. */
  value: [item: ItemView, value: string]
}>()

const item = computed(() => props.entry.item)
const rowEnd = inject(menuRowEndKey, null)
const endSlot = computed(() => rowEnd?.slot())
const endMenu = computed(() => rowEnd?.menu() ?? null)
const pin = computed(() => rowEnd?.pin())
const layout = inject(layoutKey, null)
const rowAttrs = computed(() => ({ 'data-mcm-id': item.value.id, ...(layout ? arrangeOf(layout)?.sourceAttrs(item.value.id, null) : {}) }))
const submenu = computed(() => props.entry.type === 'submenu')
const isSwatches = computed(() => item.value.input === 'swatches' && !!item.value.swatches)
const inline = computed(() => props.entry.type === 'submenu' && props.entry.mode === 'inline')
const role = computed(() => (isSwatches.value ? 'group' : submenu.value ? 'menuitem' : item.value.type === 'toggle' || (item.value.active && !item.value.icon) ? 'menuitemcheckbox' : 'menuitem'))

const isCurrent = (value: string): boolean => item.value.swatch !== null && item.value.swatch.toLowerCase() === value.toLowerCase()
function onSwatch(value: string): void {
  if (item.value.enabled) emit('value', item.value, value)
}

/** The icon column shows the item's swatch as a dot (not on a colour input or a swatches row, where it is the current colour). */
const dotted = computed(() => !!item.value.swatch && item.value.input === null)

const picker = ref<HTMLInputElement | null>(null)
const hasInput = computed(() => item.value.input === 'color')
const HEX = /^#[0-9a-f]{6}$/i
const pickerValue = computed(() => (item.value.swatch && HEX.test(item.value.swatch) ? item.value.swatch : '#000000'))
const danger = computed(() => item.value.color === 'danger' || item.value.color === 'destructive')
/** A colour name tints the icon only (`danger` also the label, in CSS); no colour: the menu's own inks. */
const tintStyle = computed(() => (item.value.color ? { '--mcm-tint': tintOf(item.value.color).fill } : undefined))

/** Opens the native picker (a click on the row, Enter / Space on the focused one). */
function openPicker(): void {
  const input = picker.value
  if (!input) return
  emit('picker-start')
  input.click()
}
function onChange(ev: Event): void {
  emit('value', item.value, (ev.target as HTMLInputElement).value)
}
defineExpose({ openPicker })

function onClick(ev: MouseEvent): void {
  if (!item.value.enabled || ev.target === picker.value || isSwatches.value) return
  if (hasInput.value) openPicker()
  else emit('pick', item.value)
}
function onEnter(ev: PointerEvent): void {
  if (ev.pointerType === 'touch') return
  emit('hover', item.value)
}
</script>

<style>
.mcm-row {
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  min-height: var(--mcm-row-h, var(--_mcm-row-h, 44px));
  padding: 0 10px;
  border-radius: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.08s ease;
}
.mcm-row:not(.is-disabled):hover,
.mcm-row.is-focused,
.mcm-row.is-open,
.mcm-row:not(.is-disabled)[data-gos-air] {
  background: color-mix(in srgb, var(--foreground) 11%, transparent);
}
.mcm-row.is-focused {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ring, var(--foreground)) 55%, transparent);
}
.mcm-row.is-disabled {
  opacity: 0.4;
  cursor: default;
}
.mcm-row__icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  color: var(--foreground);
}
.mcm-row.is-active .mcm-row__icon {
  color: var(--primary, var(--foreground));
}
.mcm-row[style*='--mcm-tint'] .mcm-row__icon,
.mcm-row[style*='--mcm-tint'].is-active .mcm-row__icon {
  color: var(--mcm-tint);
}
.mcm-row__icon {
  position: relative;
}
.mcm-row__dot {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--foreground) 28%, transparent);
}
.mcm-row.has-swatch .mcm-row__check {
  position: absolute;
  color: #fff;
  filter: drop-shadow(0 0 1.5px rgb(0 0 0 / 0.75));
}
.mcm-row__pick {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
}
.mcm-row__pick-dot {
  width: 16px;
  height: 16px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--foreground) 28%, transparent);
}
.mcm-row__color {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  pointer-events: none;
}
.mcm-row.is-danger .mcm-row__label {
  color: var(--destructive);
}
.mcm-row__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mcm-row__key {
  flex: none;
  margin-left: 24px;
  color: var(--muted-foreground);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.mcm-row__chevron {
  flex: none;
  margin-right: -2px;
  color: var(--muted-foreground);
}
.mcm-row.has-swatches {
  min-height: var(--mcm-row-h, var(--_mcm-row-h, 44px));
  padding-top: 6px;
  padding-bottom: 6px;
  cursor: default;
}
.mcm-row.has-swatches .mcm-row__label {
  flex: 0 0 auto;
  max-width: 55%;
}
.mcm-row__swatches {
  flex: 1 1 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  padding: 3px;
}
.mcm-row__sw {
  flex: none;
  box-sizing: border-box;
  width: 18px;
  height: 18px;
  margin: 0;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--foreground) 28%, transparent);
  border-radius: 50%;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.mcm-row__sw.is-current {
  outline: 2px solid var(--foreground);
  outline-offset: 2px;
}
.mcm-row__sw.is-kbd {
  outline: 2px solid var(--ring, var(--foreground));
  outline-offset: 2px;
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--ring, var(--foreground)) 30%, transparent);
}
.mcm-row__sw:disabled {
  cursor: default;
}
.mcm-row__chevron--down {
  transition: transform 0.15s ease;
}
.mcm-row.is-open .mcm-row__chevron--down {
  transform: rotate(180deg);
}
.mcm-row.is-armed,
.mcm-row.is-armed .mcm-row__icon,
.mcm-row.is-armed .mcm-row__key {
  color: var(--destructive);
}
/* The end slot. Empty (the slot drew nothing for this row): no room taken. */
.mcm-row__end {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
  margin-right: -4px;
  cursor: default;
}
.mcm-row__end:empty {
  display: none;
}
/* With a fine pointer: on the hovered or focused row, or when its content asks to stay (`data-keep`). The room is kept. */
@media (pointer: fine) {
  .mcm-row:not(.is-focused):not(:hover):not([data-gos-air]):not(:focus-within):not(:has([data-gos-air])) > .mcm-row__end:not(:has([data-keep])) {
    opacity: 0;
  }
}
@media (pointer: fine) {
  [data-m-density='compact'] .mcm-row {
    gap: 8px;
    padding: 0 8px;
    border-radius: 5px;
  }
  [data-m-density='compact'] .mcm-row.has-swatches {
    padding-top: 2px;
    padding-bottom: 2px;
  }
  [data-m-density='compact'] .mcm-row__icon {
    width: 16px;
    height: 16px;
  }
  [data-m-density='compact'] .mcm-row__icon svg {
    width: 15px;
    height: 15px;
  }
  [data-m-density='compact'] .mcm-row__key {
    font-size: 11px;
  }
  [data-m-density='compact'] .mcm-row__sw {
    width: 22px;
    height: 22px;
  }
}
</style>

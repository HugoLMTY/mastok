<!--
  MContextMenuList — a list of entries of MContextMenu (internal): separators, headers, notes, rows, and, under an open
  inline (accordion) submenu, its own entries (this component again, indented). Not exported.
-->
<template>
  <template v-for="(entry, i) in entries" :key="keyOf(entry, i)">
    <div v-if="entry.type === 'separator'" class="mcm__sep" role="separator" />
    <div v-else-if="entry.type === 'header'" class="mcm__header" role="presentation" v-bind="{ 'data-mcm-header': entry.id }">{{ entry.label }}</div>
    <div v-else-if="entry.type === 'note'" class="mcm__note" role="note" v-bind="{ 'data-mcm-note': entry.id }">
      <span class="mcm__note-icon" aria-hidden="true"><MLayoutIcon v-if="entry.icon" :name="entry.icon" :label="entry.label" :size="16" :stroke-width="1.8" :icons="icons" /></span>
      <span class="mcm__note-text">{{ entry.label }}</span>
    </div>
    <template v-else-if="entry.type === 'group'">
      <MContextMenuRow v-for="item in entry.items" :key="item.id" :entry="{ type: 'item', item }" :focused="focusId === item.id" :focus-swatch="focusId === item.id ? focusSwatch : null" :dom-id="domId(item.id)" :icons="icons" v-on="relay" />
    </template>
    <template v-else>
      <MContextMenuRow :entry="entry" :focused="focusId === entry.item.id" :focus-swatch="focusId === entry.item.id ? focusSwatch : null" :dom-id="domId(entry.item.id)" :icons="icons" v-on="relay" />
      <div v-if="entry.type === 'submenu' && entry.mode === 'inline' && entry.open && entry.entries" class="mcm__inline" role="group" :aria-label="entry.item.label" v-bind="{ 'data-mcm-inline': entry.item.id }">
        <MContextMenuList :entries="entry.entries" :level="level" :focus-id="focusId" :focus-swatch="focusSwatch" :dom-id="domId" :icons="icons" @pick="$emit('pick', $event)" @hover="(it, l) => $emit('hover', it, l)" @picker-start="$emit('picker-start')" @picker-end="$emit('picker-end')" @value="(it, v) => $emit('value', it, v)" />
      </div>
    </template>
  </template>
</template>

<script setup lang="ts">
import type { ItemView, MenuEntry } from 'gesture-os/layout'
import MContextMenuRow from './MContextMenuRow.vue'
import { MLayoutIcon, type MLayoutIconResolver } from './icons'

const props = defineProps<{
  entries: readonly MenuEntry[]
  level: number
  focusId?: string | null
  focusSwatch?: number | null
  domId: (id: string) => string
  icons?: MLayoutIconResolver
}>()
const emit = defineEmits<{ pick: [item: ItemView]; hover: [item: ItemView, level: number]; 'picker-start': []; 'picker-end': []; value: [item: ItemView, value: string] }>()

const relay = {
  pick: (it: ItemView) => emit('pick', it),
  hover: (it: ItemView) => emit('hover', it, props.level),
  'picker-start': () => emit('picker-start'),
  'picker-end': () => emit('picker-end'),
  value: (it: ItemView, v: string) => emit('value', it, v),
}
const keyOf = (e: MenuEntry, i: number): string =>
  e.type === 'separator' ? `sep${i}` : e.type === 'group' ? `grp${i}` : e.type === 'header' ? `hdr${i}:${e.id}` : e.type === 'note' ? `note${i}:${e.id}` : e.item.id
</script>

<style>
.mcm__header {
  padding: 8px 10px 2px;
  color: var(--muted-foreground);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: default;
  pointer-events: none;
}
.mcm__note {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  box-sizing: border-box;
  max-width: 100%;
  padding: 6px 10px;
  color: var(--muted-foreground);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.35;
  cursor: default;
  pointer-events: none;
}
.mcm__note-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 1.35em;
}
.mcm__note-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  white-space: normal;
}
.mcm__sep {
  height: 1px;
  margin: 6px 10px;
  background: color-mix(in srgb, var(--foreground) 12%, transparent);
}
.mcm__inline {
  margin: 2px 0 4px 12px;
  padding: 2px 0 2px 4px;
  border-left: 2px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-radius: 4px 0 0 4px;
  background: color-mix(in srgb, var(--foreground) 4%, transparent);
}
@media (pointer: fine) {
  [data-m-density='compact'] .mcm__header {
    padding: 5px 8px 1px;
    font-size: 10px;
  }
  [data-m-density='compact'] .mcm__note {
    gap: 8px;
    padding: 4px 8px;
    font-size: 11px;
  }
  [data-m-density='compact'] .mcm__note-icon {
    width: 16px;
  }
  [data-m-density='compact'] .mcm__sep {
    margin: 3px 8px;
  }
}
</style>

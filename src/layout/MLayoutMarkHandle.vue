<!--
  MLayoutMarkHandle — what a separator or a spacer is picked up by while its zone is being arranged: an invisible button
  over the mark, wider than the mark itself, that the keyboard can focus (Delete or Backspace takes the mark out).
  Internal to the zone renderers.
-->
<template>
  <button
    v-if="arrange && arrange.marks && entry.at !== undefined && layout.spec.zones[zone]?.accepts !== undefined"
    type="button"
    class="mla-mark"
    :class="`mla-mark--${entry.type}`"
    :aria-label="name"
    aria-keyshortcuts="Delete"
    :title="name"
    v-bind="{ 'aria-description': t.markRemove, ...arrange.markAttrs(entry.type, zone, entry.at) }"
    @keydown.delete.prevent.stop="remove"
  />
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import type { LayoutCore } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { arrangeOf } from './arrange'
import { useMLayoutTexts } from './texts'

const props = defineProps<{ zone: string; entry: { type: 'separator' | 'spacer'; at?: number } }>()
const layout = inject(layoutKey, null) as LayoutCore
const arrange = computed(() => arrangeOf(layout))
const t = useMLayoutTexts()
const name = computed(() => (props.entry.type === 'spacer' ? t.value.markSpacer : t.value.markSeparator))

function remove(): void {
  const at = props.entry.at
  if (at !== undefined) arrange.value?.apply({ mark: props.entry.type, at, from: props.zone, to: null, index: -1 })
}
</script>

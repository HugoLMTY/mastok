<!--
  MAppGlyph — the picture of an application with no ground: its Lucide icon (`app.icon`, resolved by `provideMLayoutIcons` or the
  `icons` prop) or, with no icon, the initials of its name. Shared by MAppIcon and the cards of MAppSwitcher. Internal.
  With no `size` it sets none: what holds it sizes `.ma-glyph__icon` (the Lucide icon) and `.ma-glyph` (the initials) in CSS.
-->
<template>
  <component :is="comp" v-if="comp" class="ma-glyph__icon" :size="size" :stroke-width="1.9" aria-hidden="true" />
  <span v-else class="ma-glyph" :style="size === undefined ? undefined : { fontSize: `${Math.max(10, Math.round(size * 0.68))}px` }" aria-hidden="true">{{ initialsOf(app.name || app.id) }}</span>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import { initialsOf, useMLayoutIcons } from '../layout/icons'

const props = withDefaults(
  defineProps<{
    app: { id: string; name: string; icon?: string }
    icons?: (name: string) => Component | undefined
    /** Size of the icon in px; the initials follow it. Absent: left to the CSS of what holds it. */
    size?: number
  }>(),
  { icons: undefined, size: undefined },
)
const provided = useMLayoutIcons(() => props.icons)
const comp = computed<Component | undefined>(() => (props.app.icon ? provided.value?.(props.app.icon) : undefined))
</script>

<style>
.ma-glyph {
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
}
</style>

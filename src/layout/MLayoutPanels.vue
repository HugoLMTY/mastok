<!--
  MLayoutPanels — the floating windows of a `panels` zone: one MFloat per panel item (`id` = the item's `panel`, title =
  its label, icon from the resolver, content from the `#panel-<id>` slot). Where and whether they show is gesture-os's
  (`attachPanels`): this draws nothing of its own. The zone has no box, so it registers no keep-out rectangle.
-->
<template>
  <div class="ml-panels" v-bind="zoneAttrs" :hidden="!zone.visible">
    <template v-if="panels">
      <MLayoutWindow v-for="item in panelItems" :key="item.panel ?? item.id" :item="item" :zone="zone.id" :icons="icons" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { panelsKey } from 'gesture-os/panels/vue'
import type { ItemView, ZoneView } from 'gesture-os/layout'
import MLayoutWindow from './MLayoutWindow.vue'
import type { MLayoutIconResolver } from './icons'
import { itemsOfEntries } from './shared'

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
/** The windows need the app's panels controller (`providePanels`); without one nothing is drawn. */
const panels = inject(panelsKey, null)
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
/** The panel items, once each (two items may share a panel). */
const panelItems = computed<ItemView[]>(() => {
  const seen = new Set<string>()
  return itemsOfEntries(props.zone.entries).filter((i) => {
    if (i.type !== 'panel') return false
    const id = i.panel ?? i.id
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
})
</script>

<style>
.ml-panels {
  display: contents;
}
.ml-panels[hidden] {
  display: none;
}
</style>

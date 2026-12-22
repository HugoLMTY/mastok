<!--
  The « Outils » application of the Space demo: a small drawing board whose interface is an `MLayout`, with a dock of tools at the bottom
  (`"place": "page"`) and a column of edits at the right (`"place": "view"`). Both zones may leave the window: drag the grip at the start of
  the dock (or at the head of the column) out of the window, and they are drawn on the page, where their buttons keep working. The body of the
  application writes the tool in hand and the state of the grid, so one can see that the buttons act the same inside and outside.
  The app owns the layout (`createLayout(host, spec, { place: ctx.place })`): see `SpaceDemo.vue` for its `mount`.
  A « Calques » `MFloat` (`place="page"`) does the same for a floating window: drag it by its bar past the edge of the window and it is drawn on
  the page; the application provides the panels' controller with the same place (`providePanels({ place })`). Its three boxes write the count of
  visible layers in the body, so one sees that the panel acts the same inside and outside.
-->
<template>
  <div class="tools">
    <div class="tools__body" aria-live="polite">
      <span class="tools__label">Outil en main</span>
      <strong class="tools__tool" v-bind="{ 'data-tools': 'tool' }">{{ tool }}</strong>
      <span class="tools__label">Grille</span>
      <strong class="tools__tool" v-bind="{ 'data-tools': 'grid' }">{{ model.grid ? 'affichée' : 'cachée' }}</strong>
      <span class="tools__label">Modifications</span>
      <strong class="tools__tool" v-bind="{ 'data-tools': 'edits' }">{{ model.edits }} annulée{{ model.edits === 1 ? '' : 's' }} · {{ model.redos }} rétablie{{ model.redos === 1 ? '' : 's' }}</strong>
      <span class="tools__label">Calques visibles</span>
      <strong class="tools__tool" v-bind="{ 'data-tools': 'layers' }">{{ visibleLayers }}</strong>
    </div>
    <MFloat id="layers" title="Calques" :icon="Layers" place="page" :closable="false" :width="200" :default-position="{ anchor: 'top-left', x: 8, y: 8 }">
      <label v-for="l in LAYERS" :key="l.id" class="tools__layer">
        <input v-model="model.layers[l.id]" type="checkbox" :data-layer="l.id" />
        <span>{{ l.label }}</span>
      </label>
    </MFloat>
    <MLayout :layout="layout" :icons="icons" />
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { Component } from 'vue'
import type { LayoutCore } from 'gesture-os/layout'
import { Layers } from '@lucide/vue'
import { providePanels } from 'gesture-os/panels/vue'
import type { PanelPlace } from 'gesture-os/panels'
import { MFloat } from 'mastok'
import { MLayout } from 'mastok/layout'

export interface ToolsModel {
  grid: boolean
  edits: number
  redos: number
  layers: Record<'fond' | 'trace' | 'reperes', boolean>
}
const props = defineProps<{ layout: LayoutCore; model: ToolsModel; icons: (name: string) => Component | undefined; place?: (zone: string) => PanelPlace | null }>()

// The application's own panels: its window's place lets a panel with `place` leave the window (without one, none does).
providePanels({ autosave: false, ...(props.place ? { place: props.place } : {}) })
const LAYERS = [
  { id: 'fond', label: 'Fond' },
  { id: 'trace', label: 'Tracé' },
  { id: 'reperes', label: 'Repères' },
] as const
const visibleLayers = computed(() => String(Object.values(props.model.layers).filter(Boolean).length))

const view = shallowRef(props.layout.view())
props.layout.subscribe((v) => { view.value = v })
/** The label of the tool that is active in the dock, whichever place the dock is drawn in. */
const tool = computed(() => {
  for (const z of view.value.zones) for (const e of z.entries) if (e.type === 'item' && e.item.active && e.item.type === 'tool') return e.item.label
  return 'aucun'
})
</script>

<style>
.tools {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: color-mix(in srgb, var(--chart-5) 12%, var(--card));
  color: var(--foreground);
}
.tools__body {
  position: absolute;
  inset: 0 72px 84px 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}
.tools__layer {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 32px;
  font-size: 14px;
  cursor: pointer;
}
.tools__label {
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted-foreground);
}
.tools__tool {
  font-size: 17px;
  font-weight: 600;
}
</style>

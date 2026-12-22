<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import * as lucide from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MLayout, pascalCase } from 'mastok/layout'
import { createLayout, type Layout } from 'gesture-os/layout'
import { watchLayoutState } from 'gesture-os/layout/vue'
import { providePanels } from 'gesture-os/panels/vue'
import Model from './data/Model.vue'
import { spec } from './data/spec'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)

// The app's state: the layout's conditions read it, the taps change it.
const state = reactive({ xray: false, grid: true, exploded: true })
const explode = ref(0.55)
const view = ref({ yaw: -32, pitch: 32 })
const parts = reactive({ roof: true, walls: true, furniture: true, floor: true })
const VIEWS = [
  { name: () => tr('Corner', '3/4'), yaw: -32, pitch: 32 },
  { name: () => tr('Front', 'Face'), yaw: 0, pitch: 8 },
  { name: () => tr('Top', 'Dessus'), yaw: 0, pitch: 90 },
]

const host = ref<HTMLElement>()
const layout = shallowRef<Layout>()
const panels = providePanels({ autosave: false, escape: false })
const icons = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]

onMounted(() => {
  // The layout's windows sit in a box-less wrapper: tell the controller which element bounds them.
  panels.setHost(host.value!)
  panels.define({ id: 'details', initial: { visible: false } })
  const made = createLayout(host.value!, spec, { state: () => ({ ...state }), panels, lang: locale.value })
  // Toggles and actions are the app's. Returning false leaves the rest (tools, panels) to the layout.
  made.on('*:tap', ({ item }) => {
    if (item === 'xray' || item === 'grid') state[item] = !state[item]
    else if (item === 'left' || item === 'right') view.value = { ...view.value, yaw: view.value.yaw + (item === 'left' ? -45 : 45) }
    else if (item === 'reset') { view.value = { yaw: -32, pitch: 32 }; explode.value = 0.55 }
    else return false
    return true
  })
  watchLayoutState(() => ({ ...state }), made)
  layout.value = made
})
watch(locale, (lang) => layout.value?.setLang(lang))
watch(explode, (v) => (state.exploded = v > 0))
onBeforeUnmount(() => layout.value?.destroy())
</script>

<template>
  <div ref="host" class="scene">
    <Model :view="view" :explode="explode" :parts="parts" :grid="state.grid" :xray="state.xray" @orbit="(yaw, pitch) => (view = { yaw, pitch })" />

    <MLayout v-if="layout" :layout="layout" :icons="icons" :panel-defaults="{ size: 'md', opacity: false }"
      :panel-props="{ layers: { width: 228 }, details: { width: 240, defaultPosition: { anchor: 'top-left', x: 8, y: 220 } } }">
      <!-- The strip of the open tool -->
      <template #strip-strip="{ owner }">
        <template v-if="owner === 'views'">
          <button v-for="v in VIEWS" :key="v.yaw + v.pitch" type="button" class="pill" @click="view = { yaw: v.yaw, pitch: v.pitch }">{{ v.name() }}</button>
        </template>
        <input v-else v-model.number="explode" type="range" class="range" min="0" max="1" step="0.01" :aria-label="tr('Explode', 'Éclaté')" />
      </template>

      <template #panel-layers>
        <label v-for="(name, key) in { roof: tr('Roof', 'Toit'), walls: tr('Walls', 'Murs'), furniture: tr('Furniture', 'Mobilier'), floor: tr('Floor', 'Sol') }" :key="key" class="row">
          {{ name }}
          <input v-model="parts[key]" type="checkbox" />
        </label>
      </template>

      <template #panel-details>
        <dl class="facts">
          <dt>{{ tr('Project', 'Projet') }}</dt><dd>{{ tr('Garden studio', 'Atelier de jardin') }}</dd>
          <dt>{{ tr('Floor area', 'Surface') }}</dt><dd>48 m²</dd>
          <dt>{{ tr('Roof', 'Toit') }}</dt><dd>{{ tr('2 skylights', '2 lucarnes') }}</dd>
        </dl>
      </template>
    </MLayout>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  width: 100%;
  height: var(--demo-h, min(100vh, 560px));
  overflow: hidden;
  isolation: isolate;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 45%, var(--muted), var(--background) 75%);
}
.pill { flex: 1; min-width: 72px; height: 40px; border: 0; border-radius: 12px; background: var(--muted); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.range { flex: 1; min-width: 160px; margin: 0 10px; accent-color: var(--primary); }
.row { display: flex; justify-content: space-between; align-items: center; min-height: 32px; font-size: 13px; cursor: pointer; }
.row input { width: 16px; height: 16px; accent-color: var(--primary); }
.facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 0; font-size: 13px; }
.facts dt { color: var(--muted-foreground); }
.facts dd { margin: 0; text-align: right; }
</style>

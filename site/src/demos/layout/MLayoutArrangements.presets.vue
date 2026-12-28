<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { MLayout, MLayoutArrangements } from 'mastok/layout'
import * as gos from 'gesture-os/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout, type DemoLayout } from './data/use-newer-layout'

// The `arrangements` of the layout file are presets: they come first, and can be chosen but not changed.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['move', 'rotate'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: ['layers'] },
  },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    extrude: act(t('Extrude', 'Extruder'), 'box'),
    bevel: act(t('Bevel', 'Biseau'), 'hexagon'),
    layers: act(t('Layers', 'Calques'), 'layers'),
    ruler: act(t('Measure', 'Mesurer'), 'ruler'),
  },
  arrangements: {
    modelling: { label: t('Modelling', 'Modélisation'), zones: { bottom: ['extrude', 'bevel', 'move'], left: ['layers'] } },
    review: { label: t('Review', 'Relecture'), zones: { bottom: ['rotate'], left: ['layers', 'ruler'] } },
  },
}

type Arrangements = InstanceType<typeof MLayoutArrangements>['$props']['arrangements']
// Named arrangements are newer than the gesture-os this site may be built with: asked for by name at run time.
const create = Reflect.get(gos, 'createArrangements') as ((layout: DemoLayout) => Arrangements) | undefined

const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec)
const arrangements = shallowRef<Arrangements>()
watch(layout, (made) => { if (made && create) arrangements.value = create(made) })
</script>

<template>
  <div ref="host" class="mdemo g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" arrange />
      <MLayoutArrangements v-if="arrangements" class="named" :arrangements="arrangements" />
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

<style scoped>
.named { position: absolute; z-index: 5; top: 8px; left: 50%; transform: translateX(-50%); }
</style>

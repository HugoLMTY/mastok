<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { MLayout, MLayoutArrangements } from 'mastok/layout'
import * as gos from 'gesture-os/layout'
import type { Layout } from 'gesture-os/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['move', 'rotate', '~', 'copy'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: ['undo', '~', 'redo'] },
  },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy'),
    undo: act(t('Undo', 'Annuler'), 'undo-2'),
    redo: act(t('Redo', 'Rétablir'), 'redo-2'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec, {}, 'canPlaceMark')
// Named arrangements are newer than the gesture-os this site may be built with: asked for by name at run time.
type Arrangements = InstanceType<typeof MLayoutArrangements>['$props']['arrangements']
const createArrangements = Reflect.get(gos, 'createArrangements') as ((layout: Layout) => Arrangements) | undefined
const arrangements = shallowRef<Arrangements>()
watch(layout, (made) => {
  if (made && createArrangements) arrangements.value = createArrangements(made as unknown as Layout)
})
</script>

<template>
  <div ref="host" class="mdemo marks g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" arrange />
      <!-- `layout` gives the panel its "Add: Separator, Space" row. -->
      <MLayoutArrangements v-if="arrangements" class="named" :arrangements="arrangements" :layout="layout" />
    </template>
    <p class="mdemo__note">{{ unsupported ? needsNewer() : tr('Open the panel at the top right, then drag Separator or Space onto a bar.', 'Ouvrez le panneau en haut à droite, puis glissez Séparateur ou Espace sur une barre.') }}</p>
  </div>
</template>

<style scoped>
.marks { height: 440px; }
.named { position: absolute; z-index: 5; top: 8px; right: 8px; }
</style>

<script setup lang="ts">
import { ref } from 'vue'
import { MLayout, type LayoutMove } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

// `accepts` is what lets a zone take what the person drops; the right rail starts empty.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['move', 'rotate', 'scale', 'ruler'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: ['layers', 'grid'] },
    right: { kind: 'rail', side: 'right', accepts: true, items: [] },
  },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    scale: act(t('Scale', 'Échelle'), 'scaling'),
    ruler: act(t('Measure', 'Mesurer'), 'ruler'),
    layers: act(t('Layers', 'Calques'), 'layers'),
    grid: act(t('Grid', 'Grille'), 'grid-3x3'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)
const last = ref('')
function moved(move: LayoutMove) {
  // A separator or a spacer moved: nothing to name here.
  if (move.mark !== undefined) return
  last.value = `${move.item} → ${move.to ?? tr('removed', 'retiré')}`
}
const reset = () => (layout.value as unknown as { resetItems(): void }).resetItems()
</script>

<template>
  <div ref="host" class="mdemo g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" arrange @arranged="moved" />
      <div class="mdemo__tools">
        <button type="button" class="mdemo__btn" @click="reset(); last = ''">{{ tr('Start again', 'Recommencer') }}</button>
      </div>
    </template>
    <p class="mdemo__note" role="status">{{ unsupported ? needsNewer() : last }}</p>
  </div>
</template>

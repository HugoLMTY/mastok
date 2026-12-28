<script setup lang="ts">
import { ref } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['file'] },
    bottom: { kind: 'dock', items: ['move', 'rotate', 'scale'] },
    left: { kind: 'rail', side: 'left', items: ['layers', 'grid'] },
  },
  items: {
    file: { type: 'menu', label: t('File', 'Fichier'), items: ['move'] },
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    scale: act(t('Scale', 'Échelle'), 'scaling'),
    layers: act(t('Layers', 'Calques'), 'layers'),
    grid: act(t('Grid', 'Grille'), 'grid-3x3'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)
const compact = ref(true)
</script>

<template>
  <div ref="host" class="mdemo g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" :density="compact ? 'compact' : 'comfortable'" />
      <div class="mdemo__tools">
        <button type="button" class="mdemo__btn" :aria-pressed="compact" @click="compact = !compact">{{ tr('Compact', 'Compact') }}</button>
      </div>
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

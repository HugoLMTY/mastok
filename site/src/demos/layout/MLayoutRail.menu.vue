<script setup lang="ts">
import { ref } from 'vue'
import { MContextMenu, MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

// `short` is the name under the icon; `label` stays in the tooltip and for screen readers.
const spec = {
  version: 1,
  zones: { left: { kind: 'rail', side: 'left', items: ['move', 'rotate', 'add'] } },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    add: { type: 'menu', icon: 'plus', label: t('Add a shape', 'Ajouter une forme'), short: t('Add', 'Ajouter'), items: ['cube', 'ball'] },
    cube: act(t('Cube', 'Cube'), 'box'),
    ball: act(t('Sphere', 'Sphère'), 'circle'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec)
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" />
      <MContextMenu :layout="layout" :icons="icons" />
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

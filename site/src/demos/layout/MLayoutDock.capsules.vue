<script setup lang="ts">
import { ref } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

// "|" is a separator, a line inside a capsule. "~" is a spacer, the break between two capsules.
// The capsules are drawn because the zone `accepts` items.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['undo', 'redo', '~', 'select', '|', 'draw', '|', 'measure', '~', 'photo'] },
  },
  items: {
    undo: act(t('Undo', 'Annuler'), 'undo-2'),
    redo: act(t('Redo', 'Rétablir'), 'redo-2'),
    select: act(t('Select', 'Choisir'), 'mouse-pointer-2'),
    draw: act(t('Draw', 'Dessiner'), 'pencil'),
    measure: act(t('Measure', 'Mesurer'), 'ruler'),
    photo: act(t('Photo', 'Photo'), 'camera'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec, {}, 'canPlaceMark')
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { MContextMenu, MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['edit'] },
    bottom: { kind: 'dock', accepts: true, items: ['move'] },
  },
  items: {
    edit: { type: 'menu', label: t('Edit', 'Édition'), items: ['undo', 'redo', 'copy'] },
    move: act(t('Move', 'Déplacer'), 'move'),
    undo: act(t('Undo', 'Annuler'), 'undo-2'),
    redo: act(t('Redo', 'Rétablir'), 'redo-2'),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec)
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" />
      <MContextMenu :layout="layout" :icons="icons" pin="bottom" />
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { MContextMenu, MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

// `key` is written on the item, and every menu that lists the item shows it at the end of the row.
const spec = {
  version: 1,
  zones: { bar: { kind: 'menubar', items: ['edit', 'view'] } },
  items: {
    edit: { type: 'menu', label: t('Edit', 'Édition'), items: ['undo', 'redo', '|', 'copy', 'remove'] },
    view: { type: 'menu', label: t('View', 'Affichage'), items: ['grid', 'fit'] },
    undo: act(t('Undo', 'Annuler'), 'undo-2', { key: 'Mod+Z' }),
    redo: act(t('Redo', 'Rétablir'), 'redo-2', { key: 'Shift+Mod+Z' }),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy', { key: 'Mod+D' }),
    remove: act(t('Delete', 'Supprimer'), 'trash-2', { key: 'Delete', color: 'danger' }),
    grid: { type: 'toggle', icon: 'grid-3x3', label: t('Grid', 'Grille'), key: 'G', active: 'grid' },
    fit: act(t('Fit the view', 'Cadrer la vue'), 'focus', { key: 'F' }),
  },
}

const state = reactive({ grid: true })
const done = ref('')
const chose = (id: string) => { done.value = id; return true }
const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec, {
  state: () => ({ ...state }),
  actions: {
    grid: () => { state.grid = !state.grid; return true },
    undo: () => chose('undo'),
    redo: () => chose('redo'),
    copy: () => chose('copy'),
    remove: () => chose('remove'),
    fit: () => chose('fit'),
  },
})
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" />
      <MContextMenu :layout="layout" :icons="icons" />
    </template>
    <p class="mdemo__note" role="status">{{ unsupported ? needsNewer() : done }}</p>
  </div>
</template>

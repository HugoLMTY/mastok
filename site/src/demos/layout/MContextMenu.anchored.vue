<script setup lang="ts">
import { ref } from 'vue'
import { MContextMenu, MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const menu = (icon: string, label: ReturnType<typeof t>, items: string[]) => ({ type: 'menu', icon, label, items })
const spec = {
  version: 1,
  zones: {
    top: { kind: 'dock', side: 'top', items: ['file'] },
    bottom: { kind: 'dock', items: ['add'] },
    left: { kind: 'rail', side: 'left', items: ['view'] },
  },
  items: {
    file: menu('file', t('File', 'Fichier'), ['save', 'share']),
    add: menu('plus', t('Add', 'Ajouter'), ['cube', 'ball']),
    view: menu('eye', t('View', 'Vue'), ['grid', 'fit']),
    save: act(t('Save', 'Enregistrer'), 'save'),
    share: act(t('Share', 'Partager'), 'share-2'),
    cube: act(t('Cube', 'Cube'), 'box'),
    ball: act(t('Sphere', 'Sphère'), 'circle'),
    grid: act(t('Grid', 'Grille'), 'grid-3x3'),
    fit: act(t('Fit the view', 'Cadrer la vue'), 'focus'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec)
</script>

<template>
  <div ref="host" class="mdemo g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" />
      <MContextMenu :layout="layout" :icons="icons" />
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

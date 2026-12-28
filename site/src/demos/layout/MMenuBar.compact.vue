<script setup lang="ts">
import { ref } from 'vue'
import { MContextMenu, MLayout } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: { bar: { kind: 'menubar', items: ['file', 'edit'] } },
  items: {
    file: { type: 'menu', label: t('File', 'Fichier'), items: ['save', 'share'] },
    edit: { type: 'menu', label: t('Edit', 'Édition'), items: ['undo', 'redo', '|', 'copy'] },
    save: act(t('Save', 'Enregistrer'), 'save', { key: 'Mod+S' }),
    share: act(t('Share', 'Partager'), 'share-2'),
    undo: act(t('Undo', 'Annuler'), 'undo-2', { key: 'Mod+Z' }),
    redo: act(t('Redo', 'Rétablir'), 'redo-2', { key: 'Shift+Mod+Z' }),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy', { key: 'Mod+D' }),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)
const density = ref<'comfortable' | 'compact'>('compact')
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" :density="density" />
      <MContextMenu :layout="layout" :icons="icons" :density="density" />
      <div class="mdemo__tools">
        <button type="button" class="mdemo__btn" :aria-pressed="density === 'comfortable'" @click="density = 'comfortable'">{{ tr('Comfortable', 'Confortable') }}</button>
        <button type="button" class="mdemo__btn" :aria-pressed="density === 'compact'" @click="density = 'compact'">{{ tr('Compact', 'Compact') }}</button>
      </div>
    </template>
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

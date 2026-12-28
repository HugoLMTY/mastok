<script setup lang="ts">
import { ref } from 'vue'
import { MContextMenu, MLayout, MMenuBar } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: {
    // The bar is drawn above the layout's host, so it covers nothing of the view.
    bar: { kind: 'menubar', insets: false, keepOut: false, items: ['file', 'view'] },
    bottom: { kind: 'dock', items: ['fit'] },
  },
  items: {
    file: { type: 'menu', label: t('File', 'Fichier'), items: ['save', 'share'] },
    view: { type: 'menu', label: t('View', 'Affichage'), items: ['fit'] },
    save: act(t('Save', 'Enregistrer'), 'save', { key: 'Mod+S' }),
    share: act(t('Share', 'Partager'), 'share-2'),
    fit: act(t('Fit the view', 'Cadrer la vue'), 'focus'),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)
</script>

<template>
  <div class="app">
    <header>
      <strong>{{ tr('Model viewer', 'Visionneuse 3D') }}</strong>
      <MMenuBar v-if="layout" zone="bar" :layout="layout" />
    </header>
    <div ref="host" class="mdemo mdemo--short g-dots">
      <template v-if="layout">
        <MLayout :layout="layout" :icons="icons" :menubar="false" />
        <MContextMenu :layout="layout" :icons="icons" />
      </template>
      <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
    </div>
  </div>
</template>

<style scoped>
.app { width: 100%; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; color: var(--foreground); background: var(--card); }
header { display: flex; align-items: center; gap: 14px; min-height: 46px; padding: 0 0 0 14px; font-size: 14px; }
header strong { white-space: nowrap; }
header :deep(.mmb) { flex: 1; border: 0; background: transparent; }
.app .mdemo { border-radius: 0; }
</style>

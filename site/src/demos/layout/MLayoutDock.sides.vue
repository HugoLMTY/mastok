<script setup lang="ts">
import { ref } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// Two docks: `side` puts one at the top. "|" draws a hairline between groups.
const spec = {
  version: 1,
  zones: {
    top: { kind: 'dock', side: 'top', label: t('File', 'Fichier'), items: ['save', 'share'] },
    bottom: { kind: 'dock', label: t('Tools', 'Outils'), items: ['select', 'draw', 'erase', '|', 'measure'] },
  },
  items: {
    save: { type: 'action', icon: 'save', label: t('Save', 'Sauver') },
    share: { type: 'action', icon: 'share-2', label: t('Share', 'Partager') },
    select: { type: 'tool', icon: 'mouse-pointer-2', label: t('Select', 'Choisir') },
    draw: { type: 'tool', icon: 'pencil', label: t('Draw', 'Dessiner') },
    erase: { type: 'tool', icon: 'eraser', label: t('Erase', 'Gommer') },
    measure: { type: 'tool', icon: 'ruler', label: t('Measure', 'Mesurer') },
  },
}

const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec)
</script>

<template>
  <div ref="host" class="box">
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 260px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>

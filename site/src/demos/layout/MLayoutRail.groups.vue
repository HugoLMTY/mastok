<script setup lang="ts">
import { reactive, ref } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'
import { useMastokLocale } from 'mastok'

const t = (en: string, fr: string) => ({ en, fr })
// A nested list is one glass block; "|" leaves a gap.
const spec = {
  version: 1,
  zones: {
    right: { kind: 'rail', items: [['undo', 'redo'], '|', 'layers', 'fit'] },
    left: { kind: 'rail', side: 'left', items: ['home'] },
  },
  items: {
    undo: { type: 'action', icon: 'undo-2', label: t('Undo', 'Annuler'), when: 'steps' },
    redo: { type: 'action', icon: 'redo-2', label: t('Redo', 'Rétablir'), when: 'undone' },
    layers: { type: 'toggle', icon: 'layers', label: t('Layers', 'Calques'), badge: 'layers' },
    fit: { type: 'action', icon: 'focus', label: t('Fit', 'Cadrer') },
    home: { type: 'action', icon: 'house', label: t('Home', 'Accueil') },
  },
}

const state = reactive({ steps: 2, undone: 0, layers: 4 })
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec, () => ({ ...state }))
const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
</script>

<template>
  <div ref="host" class="box">
    <p class="note">{{ tr('Undo steps left', 'Annulations possibles') }}: {{ state.steps }}
      <button type="button" class="more" @click="state.steps = state.steps ? 0 : 2">{{ tr('change', 'changer') }}</button></p>
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 320px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
.more { height: 28px; margin-left: 8px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

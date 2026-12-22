<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// Labelled rows, then a group of `compact` items as one row of small buttons.
const spec = {
  version: 1,
  zones: {
    stack: { kind: 'launcher', label: t('Windows', 'Fenêtres'), items: ['map', 'teams', 'log', '|', ['save', 'reset']] },
  },
  items: {
    map: { type: 'toggle', icon: 'map', label: t('Map', 'Carte'), active: 'map' },
    teams: { type: 'toggle', icon: 'users', label: t('Teams', 'Équipes'), active: 'teams', badge: 'players' },
    log: { type: 'toggle', icon: 'scroll-text', label: t('Log', 'Journal'), active: 'log' },
    save: { type: 'action', icon: 'save', label: t('Save', 'Enregistrer'), compact: true },
    reset: { type: 'action', icon: 'rotate-ccw', label: t('Reset', 'Réinitialiser'), activeLabel: t('Confirm?', 'Confirmer ?'), confirm: true, color: 'danger', compact: true },
  },
}

const state = reactive({ map: true, teams: false, log: false, players: 12 })
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec, () => ({ ...state }))

// Your commands change the state; the layout reads it back.
for (const key of ['map', 'teams', 'log'] as const) {
  watch(layout, (l) => l?.on(`${key}:tap`, () => { state[key] = !state[key]; return true }))
}
</script>

<template>
  <div ref="host" class="box">
    <!-- launcher-active="glass": a lit row stays glass, with a dot of its colour. -->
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
</style>

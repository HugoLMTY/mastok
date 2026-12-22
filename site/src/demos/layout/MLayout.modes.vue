<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as lucide from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MLayout, pascalCase } from 'mastok/layout'
import { createLayout, type Layout } from 'gesture-os/layout'
import { providePanels } from 'gesture-os/panels/vue'

const t = (en: string, fr: string) => ({ en, fr })
// What is shown is data. A mode replaces the items of some zones.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', label: t('Tools', 'Outils'), items: ['move', 'draw', '|', 'snap'] },
    right: { kind: 'rail', label: t('View', 'Vue'), items: [['zoom-in', 'zoom-out'], 'fit'] },
  },
  items: {
    move: { type: 'tool', icon: 'move', label: t('Move', 'Déplacer') },
    draw: { type: 'tool', icon: 'pencil', label: t('Draw', 'Dessiner') },
    snap: { type: 'toggle', icon: 'magnet', label: t('Snap', 'Aimant') },
    play: { type: 'action', icon: 'play', label: t('Play', 'Lancer') },
    'zoom-in': { type: 'action', icon: 'zoom-in', label: t('Closer', 'Zoom +') },
    'zoom-out': { type: 'action', icon: 'zoom-out', label: t('Farther', 'Zoom −') },
    fit: { type: 'action', icon: 'focus', label: t('Fit', 'Cadrer') },
  },
  modes: { edit: {}, present: { bottom: ['play'], right: ['fit'] } },
}

const locale = useMastokLocale()
const host = ref<HTMLElement>()
const layout = shallowRef<Layout>()
const panels = providePanels({ autosave: false, escape: false })
const mode = ref('edit')
const state = { snap: true }
const icons = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]

onMounted(() => {
  const made = createLayout(host.value!, spec, { state: () => state, panels, mode: mode.value, lang: locale.value })
  made.on('snap:tap', () => { state.snap = !state.snap; made.refresh(); return true })
  layout.value = made
})
watch(mode, (m) => layout.value?.setMode(m))
watch(locale, (lang) => layout.value?.setLang(lang))
onBeforeUnmount(() => layout.value?.destroy())
</script>

<template>
  <div ref="host" class="box">
    <p class="switch">
      <button v-for="m in ['edit', 'present']" :key="m" type="button" :aria-pressed="mode === m" @click="mode = m">{{ m === 'edit' ? (locale === 'fr' ? 'Édition' : 'Edit') : (locale === 'fr' ? 'Présentation' : 'Present') }}</button>
    </p>
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 340px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
.switch { position: absolute; top: 12px; left: 12px; display: flex; gap: 4px; margin: 0; }
.switch button { height: 32px; padding: 0 12px; border: 1px solid var(--border); border-radius: 9px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
.switch button[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); border-color: transparent; }
</style>

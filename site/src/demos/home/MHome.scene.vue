<script setup lang="ts">
import { onBeforeUnmount, reactive, watch } from 'vue'
import { createApps } from 'gesture-os/apps'
import { createHome } from 'gesture-os/home'
import { useMastokLocale } from 'mastok'
import { MAppStage, vueApp } from 'mastok/apps'
import { MHome } from 'mastok/home'
import AppScreen from './data/AppScreen.vue'
import HomeWidget from './data/HomeWidget.vue'
import { APPS, homeDoc } from './data/home'
import { icons } from './data/icons'
import { initialState } from './data/state'

const locale = useMastokLocale()
const state = reactive(initialState())

const apps = createApps()
for (const a of APPS) {
  apps.register(vueApp({
    id: a.id, name: a.name[locale.value], icon: a.icon, color: a.color, component: AppScreen,
    props: () => ({ name: a.name[locale.value], icon: a.icon, color: a.color, back: locale.value === 'fr' ? 'Accueil' : 'Home', onBack: () => apps.home() }),
  }))
}
const home = createHome({ rules: { limits: { columns: 6, rows: 10 } }, apps, doc: homeDoc(locale.value) })
home.on('commit', (e) => home.setDoc(e.doc))
watch(locale, (l) => {
  for (const a of APPS) apps.update(a.id, { name: a.name[l] })
  home.setDoc(homeDoc(l))
})
onBeforeUnmount(() => { home.destroy(); apps.destroy() })
</script>

<template>
  <div class="scene">
    <MHome :home="home" :apps="apps" :icons="icons" overview-button>
      <template #backdrop><div class="scene__glow" /></template>
      <template #widget="{ tile }">
        <HomeWidget :kind="tile.ref" :locale="locale" :state="state" />
      </template>
    </MHome>
    <MAppStage class="scene__apps" :apps="apps" />
  </div>
</template>

<style scoped>
.scene { position: relative; overflow: hidden; width: 100%; height: var(--demo-h, 560px); background: var(--background); --mhm-backdrop-opacity: 1; --ma-icon-ink: white; }
.scene__apps { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.scene__glow {
  position: absolute; inset: 0;
  background:
    radial-gradient(60% 70% at 12% 8%, color-mix(in srgb, var(--chart-5) 34%, transparent), transparent 70%),
    radial-gradient(55% 65% at 92% 20%, color-mix(in srgb, var(--chart-3) 30%, transparent), transparent 70%),
    radial-gradient(70% 70% at 55% 108%, color-mix(in srgb, var(--primary) 34%, transparent), transparent 70%);
}
</style>

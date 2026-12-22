<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { useMastokLocale } from 'mastok'
import { MAppStage, MAppSwitcher } from 'mastok/apps'
import { createDemoApps, icons } from './data/demoApps'

const locale = useMastokLocale()
const apps = createDemoApps()
// Two applications are running when the demo starts.
onMounted(async () => {
  await apps.open('paint')
  await apps.open('counter')
  apps.setSwitcher(true)
})
onBeforeUnmount(() => apps.destroy())
</script>

<template>
  <div class="demo">
    <MAppStage class="layer" :apps="apps" />
    <MAppSwitcher :apps="apps" :icons="icons" />
    <button type="button" class="toggle" @click="apps.setSwitcher(!apps.switcher)">{{ locale === 'fr' ? 'Sélecteur' : 'Switcher' }}</button>
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 360px; overflow: hidden; background: var(--muted); --ma-icon-ink: white; }
.layer { position: absolute; inset: 0; }
.toggle { position: absolute; top: 10px; left: 10px; z-index: 50; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

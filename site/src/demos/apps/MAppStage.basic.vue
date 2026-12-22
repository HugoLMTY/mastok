<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MAppIcon, MAppStage } from 'mastok/apps'
import { createDemoApps, icons } from './data/demoApps'

const locale = useMastokLocale()
const apps = createDemoApps()
// The controller is not reactive by itself: follow its list.
const list = shallowRef(apps.list())
apps.on('list', (l) => (list.value = l))
onBeforeUnmount(() => apps.destroy())
</script>

<template>
  <div class="demo">
    <div class="icons">
      <MAppIcon v-for="app in list" :key="app.id" :app="app" :icons="icons" @open="apps.open(app.id)" />
    </div>
    <!-- Over the icons: an application grows from its icon and shrinks back to it. -->
    <MAppStage class="stage" :apps="apps" />
    <button type="button" class="home" @click="apps.home()">{{ locale === 'fr' ? 'Accueil' : 'Home' }}</button>
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 360px; overflow: hidden; background: var(--muted); --ma-icon-ink: white; }
.icons { position: absolute; inset: 0; display: flex; justify-content: center; align-items: center; gap: 32px; }
.stage { position: absolute; inset: 0; pointer-events: none; }
.home { position: absolute; top: 10px; right: 10px; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

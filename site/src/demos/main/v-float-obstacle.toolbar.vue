<script setup lang="ts">
import { ref } from 'vue'
import { Layers } from '@lucide/vue'
import { MFloat, useMastokLocale, vFloatObstacle } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

providePanels({ autosave: false, escape: false })

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const drawer = ref(false)
</script>

<template>
  <div class="box">
    <!-- No window covers it: drag the window into it, it slides along and sticks. -->
    <nav v-float-obstacle="{ gap: 12 }" class="toolbar">
      <button type="button" :aria-pressed="drawer" @click="drawer = !drawer">{{ t('Drawer', 'Tiroir') }}</button>
    </nav>
    <!-- false: not an obstacle now. pass: false makes it a wall, never gone behind. -->
    <aside v-show="drawer" v-float-obstacle="drawer ? { pass: false } : false" class="drawer">{{ t('Drawer', 'Tiroir') }}</aside>
    <MFloat id="obstacle-layers" :title="t('Layers', 'Calques')" :icon="Layers" :width="230" :closable="false"
      :default-position="{ anchor: 'top-right', x: 8, y: 80 }">
      {{ t('Open the drawer: the window moves away, then comes back.', 'Ouvrez le tiroir : la fenêtre s’écarte, puis revient.') }}
    </MFloat>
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
  background:
    linear-gradient(var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(135deg, color-mix(in srgb, var(--chart-3) 28%, var(--background)), var(--background) 70%);
}
.toolbar { position: absolute; top: 10px; left: 10px; right: 10px; display: flex; align-items: center; height: 48px; padding: 0 8px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); z-index: 2000; }
.toolbar button { height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: var(--muted); color: var(--foreground); font: inherit; cursor: pointer; }
.toolbar button[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); }
.drawer { position: absolute; top: 70px; right: 0; bottom: 0; width: 38%; display: grid; place-items: center; border-left: 1px solid var(--border); background: var(--muted); color: var(--muted-foreground); z-index: 2000; }
</style>

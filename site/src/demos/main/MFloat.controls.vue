<script setup lang="ts">
import { ref } from 'vue'
import { RefreshCw, Radio } from '@lucide/vue'
import { MFloat, NO_DRAG, useMastokLocale } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

providePanels({ autosave: false, escape: false })

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const open = ref(true)
const count = ref(0)
</script>

<template>
  <div class="box">
    <p class="bar">
      <label><input v-model="open" type="checkbox" /> v-model:open</label>
      <span>{{ t('Opacity, lock and reset are in the title bar.', 'Opacité, verrou et remise en place sont dans la barre de titre.') }}</span>
    </p>
    <MFloat id="controls-radio" v-model:open="open" :title="t('Radio', 'Radio')" :icon="Radio" :width="300" :closable="false"
      :default-position="{ anchor: 'top-left', x: 24, y: 56 }">
      <!-- Your own buttons sit before the built-in ones. NO_DRAG: pressing them never drags the window. -->
      <template #actions>
        <button type="button" class="m-float__btn" v-bind="NO_DRAG" :aria-label="t('Refresh', 'Actualiser')" @click="count++">
          <RefreshCw :size="16" />
        </button>
      </template>
      {{ t('Refreshed', 'Actualisé') }}: {{ count }}
    </MFloat>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 300px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  background:
    linear-gradient(var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(135deg, color-mix(in srgb, var(--chart-3) 28%, var(--background)), var(--background) 70%);
}
.bar { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0; padding: 14px 24px; font-size: 13px; color: var(--muted-foreground); }
.bar label { color: var(--foreground); }
</style>

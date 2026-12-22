<script setup lang="ts">
import { ref } from 'vue'
import { Info } from '@lucide/vue'
import { MFloat, useMastokLocale } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

// One controller per host zone, in an ancestor of the windows.
const panels = providePanels({ autosave: false, escape: false })

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const open = ref(true)
// A closed window stays hidden in the controller: show() brings it back.
function reopen() {
  panels.get('basic-info')?.show()
  open.value = true
}
</script>

<template>
  <div class="box">
    <MFloat v-if="open" id="basic-info" :title="t('Station 12', 'Station 12')" :icon="Info" :width="260" :default-position="{ anchor: 'top-left', x: 24, y: 24 }" @close="open = false">
      {{ t('Drag me by the title bar. Double tap it to collapse.', 'Glissez-moi par la barre de titre. Touchez-la deux fois pour la replier.') }}
    </MFloat>
    <button v-else type="button" class="again" @click="reopen">{{ t('Open the window', 'Ouvrir la fenêtre') }}</button>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 240px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  background:
    linear-gradient(var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(135deg, color-mix(in srgb, var(--chart-3) 28%, var(--background)), var(--background) 70%);
}
.again { position: absolute; top: 24px; left: 24px; height: 36px; padding: 0 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

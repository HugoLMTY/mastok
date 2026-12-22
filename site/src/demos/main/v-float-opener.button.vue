<script setup lang="ts">
import { ref } from 'vue'
import { Layers } from '@lucide/vue'
import { MFloat, useMastokLocale, vFloatOpener } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

const root = ref<HTMLElement>()
// Escape only counts while the focus is in this box. An app usually keeps the default.
const panels = providePanels({ autosave: false, escape: (ev) => root.value!.contains(ev.target as Node) })

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const open = ref(true)
// A closed window stays hidden in the controller: show() brings it back.
function reopen() {
  panels.get('opener-layers')?.show()
  open.value = true
}
</script>

<template>
  <div ref="root" class="box">
    <button v-float-opener="'opener-layers'" type="button" class="open" :aria-expanded="open" @click="reopen">
      <Layers :size="16" /> {{ t('Layers', 'Calques') }}
    </button>
    <p class="hint">{{ t('With the focus on the button, press Escape twice quickly: the window collapses. A third time: it closes.', 'Le focus sur le bouton, appuyez deux fois vite sur Échap : la fenêtre se replie. Une troisième fois : elle se ferme.') }}</p>
    <MFloat v-if="open" id="opener-layers" :title="t('Layers', 'Calques')" :icon="Layers" :width="220"
      :default-position="{ anchor: 'bottom-left', x: 16, y: 16 }" @close="open = false">
      {{ t('I can be reopened.', 'On peut me rouvrir.') }}
    </MFloat>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 280px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  background:
    linear-gradient(var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(135deg, color-mix(in srgb, var(--chart-3) 28%, var(--background)), var(--background) 70%);
}
.open { position: absolute; top: 16px; left: 16px; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
.hint { position: absolute; top: 60px; left: 16px; right: 16px; margin: 0; font-size: 13px; color: var(--muted-foreground); }
</style>

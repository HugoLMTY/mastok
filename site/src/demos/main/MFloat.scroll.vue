<script setup lang="ts">
import { ref } from 'vue'
import { ListChecks, NotebookPen } from '@lucide/vue'
import { MFloat, useMastokLocale } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

const panels = providePanels({ autosave: false, escape: false })
// A starting height, so the list scrolls from the start.
panels.define({ id: 'scroll-list', initial: { height: 220 } })

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const rows = ref(3)
</script>

<template>
  <div class="box">
    <!-- scrollable: the grip sets the height too, the content scrolls. -->
    <MFloat id="scroll-list" :title="t('Parts', 'Pièces')" :icon="ListChecks" scrollable :width="220"
      :default-position="{ anchor: 'top-left', x: 16, y: 16 }" :opacity="false" :closable="false">
      <p v-for="n in 24" :key="n" class="line">{{ t('Part', 'Pièce') }} {{ String(n).padStart(2, '0') }}</p>
    </MFloat>

    <!-- heightMode="max": the chosen height is only a ceiling, the window follows its content. -->
    <MFloat id="scroll-notes" :title="t('Notes', 'Notes')" :icon="NotebookPen" height-mode="max" :width="220"
      :default-position="{ anchor: 'top-right', x: 16, y: 16 }" :opacity="false" :closable="false">
      <p v-for="n in rows" :key="n" class="line">{{ t('Note', 'Note') }} {{ n }}</p>
      <button type="button" class="add" @click="rows++">{{ t('Add a note', 'Ajouter une note') }}</button>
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
.line { margin: 0; padding: 6px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
.add { margin-top: 10px; width: 100%; height: 34px; border: 0; border-radius: 10px; background: var(--muted); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

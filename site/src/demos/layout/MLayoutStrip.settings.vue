<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// A tool that names a strip shows it while the tool is active. The content is yours.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', items: ['pen', 'text'] },
    options: { kind: 'strip', items: [] },
  },
  items: {
    pen: { type: 'tool', icon: 'pencil', label: t('Pen', 'Stylo'), strip: 'options' },
    text: { type: 'tool', icon: 'type', label: t('Text', 'Texte'), strip: 'options' },
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const width = ref(4)
const size = ref('M')
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec)
</script>

<template>
  <div ref="host" class="box">
    <p class="note">{{ tr('Tap Pen or Text.', 'Touchez Stylo ou Texte.') }}</p>
    <MLayout v-if="layout" :layout="layout" :icons="icons">
      <!-- #strip-<zoneId>, or #strip for every strip. -->
      <template #strip-options="{ owner }">
        <template v-if="owner === 'pen'">
          <span>{{ tr('Width', 'Épaisseur') }} {{ width }}</span>
          <input v-model.number="width" type="range" min="1" max="12" class="range" :aria-label="tr('Width', 'Épaisseur')" />
        </template>
        <template v-else>
          <button v-for="s in ['S', 'M', 'L']" :key="s" type="button" class="pill" :aria-pressed="size === s" @click="size = s">{{ s }}</button>
        </template>
      </template>
    </MLayout>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 260px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
.range { flex: 1; min-width: 120px; accent-color: var(--primary); }
.pill { flex: 1; height: 38px; min-width: 56px; border: 0; border-radius: 12px; background: var(--muted); color: var(--foreground); font: inherit; cursor: pointer; }
.pill[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); }
</style>

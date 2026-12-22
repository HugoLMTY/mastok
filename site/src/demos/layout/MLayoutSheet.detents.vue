<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// Here the windows are a sheet at any width. Usually: kind 'panels' with `narrow: { kind: 'sheet' }`.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', items: ['parts'] },
    // Stops: the header alone, half of the view, the content.
    drawer: { kind: 'sheet', items: ['parts'], detents: ['header', 0.6, 'content'], detent: 1 },
  },
  items: { parts: { type: 'panel', icon: 'list', label: t('Parts', 'Pièces') } },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const { layout, panels } = useDemoLayout(host, spec)
// The sheet starts hidden; show it for the demo.
watch(layout, () => nextTick(() => panels.get('parts')?.show()))
</script>

<template>
  <div ref="host" class="box">
    <p class="note">{{ tr('Drag the grab bar, or use the arrow keys on it.', 'Tirez la poignée, ou utilisez les flèches dessus.') }}</p>
    <MLayout v-if="layout" :layout="layout" :icons="icons">
      <template #panel-parts>
        <p v-for="n in 8" :key="n" class="line">{{ tr('Part', 'Pièce') }} {{ n }}</p>
      </template>
    </MLayout>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 440px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
.line { margin: 0; padding: 8px 16px; font-size: 14px; }
</style>

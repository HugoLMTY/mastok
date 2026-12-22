<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// A `panel` item is a button in one zone and a window in the `panels` zone, under the same id.
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', items: ['layers', 'info'] },
    windows: { kind: 'panels', items: ['layers', 'info'] },
  },
  items: {
    layers: { type: 'panel', icon: 'layers', label: t('Layers', 'Calques') },
    info: { type: 'panel', icon: 'info', label: t('Info', 'Infos') },
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec)
</script>

<template>
  <div ref="host" class="box">
    <!-- panel-props: MFloat props per panel id. panel-defaults: for all of them. -->
    <MLayout v-if="layout" :layout="layout" :icons="icons" :panel-defaults="{ width: 210, opacity: false }"
      :panel-props="{ info: { defaultPosition: { anchor: 'top-right', x: 8, y: 8 } } }">
      <template #panel-layers>{{ tr('Ground, walls, wires.', 'Sol, murs, fils.') }}</template>
      <template #panel-info>{{ tr('18 × 43 mm, 3.3 V.', '18 × 43 mm, 3,3 V.') }}</template>
    </MLayout>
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
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>

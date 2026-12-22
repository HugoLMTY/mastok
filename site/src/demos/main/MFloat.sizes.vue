<script setup lang="ts">
import { CircleCheck, OctagonAlert, TriangleAlert } from '@lucide/vue'
import { MFloat, useMastokLocale } from 'mastok'
import { providePanels } from 'gesture-os/panels/vue'

providePanels({ autosave: false, escape: false })
const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
</script>

<template>
  <div class="box">
    <!-- size: sm (36 px bar), md (40 px), lg (48 px). color tints the bar. -->
    <MFloat id="size-sm" title="sm" :subtitle="t('success', 'succès')" :icon="CircleCheck" size="sm" color="success" :width="250"
      :opacity="false" :default-position="{ anchor: 'top-left', x: 16, y: 16 }" :closable="false">
      {{ t('Uplink restored.', 'Liaison rétablie.') }}
    </MFloat>
    <MFloat id="size-md" title="md" :subtitle="t('warning', 'attention')" :icon="TriangleAlert" size="md" color="warning" :width="270"
      :opacity="false" :default-position="{ anchor: 'top-left', x: 40, y: 120 }" :closable="false">
      {{ t('Battery at 18 %.', 'Batterie à 18 %.') }}
    </MFloat>
    <MFloat id="size-lg" title="lg" :subtitle="t('danger', 'danger')" :icon="OctagonAlert" size="lg" color="danger" :width="290"
      :opacity="false" :default-position="{ anchor: 'top-left', x: 64, y: 232 }" :closable="false">
      {{ t('Zone B is closed.', 'La zone B est fermée.') }}
    </MFloat>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 360px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  background:
    linear-gradient(var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--border) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(135deg, color-mix(in srgb, var(--chart-3) 28%, var(--background)), var(--background) 70%);
}
</style>

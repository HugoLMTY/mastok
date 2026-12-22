<script setup lang="ts">
import { MResizeHandle, useMastokLocale } from 'mastok'

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
</script>

<template>
  <div class="box g-dots">
    <div class="card"><code>corner="r"</code><MResizeHandle :label="t('Resize', 'Redimensionner')" /></div>
    <div class="card"><code>corner="l"</code><MResizeHandle corner="l" :label="t('Resize', 'Redimensionner')" /></div>
    <div class="card"><code>edge axis="x"</code><MResizeHandle edge axis="x" :label="t('Width', 'Largeur')" /></div>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 150px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  background-color: var(--background);
}
.box { display: flex; flex-wrap: wrap; align-content: center; justify-content: center; gap: 16px; }
.card { position: relative; display: grid; place-items: center; width: 150px; height: 90px; border: 1px solid var(--border); border-radius: 20px; background: var(--card); color: var(--card-foreground); font-size: 12px; }
</style>

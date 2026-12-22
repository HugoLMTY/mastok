<script setup lang="ts">
import { ref } from 'vue'
import { MResizeHandle, useMastokLocale } from 'mastok'

const locale = useMastokLocale()
const t = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const size = ref({ w: 260, h: 160 })
const active = ref(false)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const resize = (w: number, h: number) => (size.value = { w: clamp(w, 180, 320), h: clamp(h, 100, 240) })

// The handle draws and reports arrows; the pointer drag is yours.
function start(e: PointerEvent) {
  const from = { x: e.clientX, y: e.clientY, ...size.value }
  const grip = e.currentTarget as HTMLElement
  grip.setPointerCapture(e.pointerId)
  active.value = true
  grip.onpointermove = (m) => resize(from.w + m.clientX - from.x, from.h + m.clientY - from.y)
  grip.onlostpointercapture = () => { active.value = false; grip.onpointermove = null }
}
</script>

<template>
  <div class="box">
    <div class="card" :style="{ width: `${size.w}px`, height: `${size.h}px` }">
      {{ Math.round(size.w) }} × {{ Math.round(size.h) }}
      <MResizeHandle :radius="20" :active="active" :label="t('Resize', 'Redimensionner')"
        v-bind="{ onPointerdown: start }" @nudge="(dx, dy) => resize(size.w + dx, size.h + dy)" />
    </div>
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
.card { position: absolute; top: 20px; left: 20px; display: grid; place-items: center; border: 1px solid var(--border); border-radius: 20px; background: var(--card); color: var(--card-foreground); font-variant-numeric: tabular-nums; }
</style>

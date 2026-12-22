<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandsAim } from 'mastok/hands'
import { fakeHands } from './data/fake'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const { hands, finder } = fakeHands()
Object.assign(finder, { active: true, x: 0.3, y: 0.45 })

const aim = ref<InstanceType<typeof MHandsAim>>()
const over = ref(true)
const label = computed(() => (over.value ? tr('Door', 'Porte') : undefined))

// Here the mouse plays the hand. With gesture-os the finder moves by itself.
function move(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  finder.x = (e.clientX - r.left) / r.width
  finder.y = (e.clientY - r.top) / r.height
  finder.two = e.shiftKey
  over.value = !!(e.target as Element).closest('.part')
}
</script>

<template>
  <div class="demo" @pointermove="move" @click="aim?.click(over ? 'hit' : 'miss')">
    <p>{{ tr('Move and click. Shift draws two fingers.', 'Déplacez et cliquez. Maj dessine deux doigts.') }}</p>
    <span class="part">{{ tr('Door', 'Porte') }}</span>
    <!-- fixed=false: over its parent instead of over the window. -->
    <MHandsAim ref="aim" :hands="hands" :over="over" :label="label" :fixed="false" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 260px; overflow: hidden; border: 1px solid var(--border); border-radius: 12px; background: var(--card); color: var(--foreground); cursor: crosshair; }
p { margin: 12px; font-size: 13px; color: var(--muted-foreground); }
.part { position: absolute; left: 22%; top: 34%; padding: 28px 34px; border-radius: 12px; background: var(--muted); font-weight: 600; }
</style>

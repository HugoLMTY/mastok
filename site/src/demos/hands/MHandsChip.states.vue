<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandsChip } from 'mastok/hands'
import { fakeHands, fakeSource } from './data/fake'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const { hands } = fakeHands()
const live = fakeSource('live').source
const starting = fakeSource('connecting').source
const refused = fakeSource('error', tr('Camera refused', 'Caméra refusée')).source
const pulse = ref(0)
</script>

<template>
  <div class="demo">
    <MHandsChip :source="live" :hands="hands" dominant :text="tr('Rotate', 'Rotation')" :pulse="pulse" />
    <MHandsChip :source="starting" />
    <MHandsChip :source="refused" />
    <button type="button" @click="pulse++">{{ tr('A gesture starts', 'Un geste commence') }}</button>
  </div>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; width: 100%; min-height: 250px; color: var(--foreground); }
.demo > button { height: 32px; padding: 0 12px; border: 1px solid var(--border); border-radius: 9px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

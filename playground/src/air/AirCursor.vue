<template>
  <MHandsAim class="air-aim" :hands="hands" :pointer="air" />
  <p class="air-pill" v-bind="{ 'data-gos-no-air': '' }">
    <b>air={{ mode }}</b>
    <span>{{ target || '—' }}</span>
  </p>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { MHandsAim, aimName, type HandsLike } from 'mastok/hands'
import type { AirPointer } from 'gesture-os'

const props = defineProps<{ mode: 'mouse' | 'hands'; hands: HandsLike; air: AirPointer }>()

const target = ref('')
const off = props.air.on('over', ({ control }) => { target.value = aimName(control) })
onBeforeUnmount(off)
</script>

<style>
/* Over everything the pages draw; the viewfinder takes no pointer. */
.air-aim.m-hands-aim {
  z-index: 2147483646;
}

.air-pill {
  position: fixed;
  left: 8px;
  bottom: 8px;
  z-index: 2147483646;
  display: flex;
  gap: 8px;
  max-width: 40ch;
  margin: 0;
  padding: 4px 10px;
  border: 1px solid var(--border, #888);
  border-radius: 999px;
  background: var(--card, #fff);
  color: var(--card-foreground, #000);
  font: 12px/1.6 ui-monospace, monospace;
  white-space: nowrap;
  overflow: hidden;
  pointer-events: none;
}
</style>

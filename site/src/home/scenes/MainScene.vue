<template>
  <MapArt />
  <div class="s-o s-zone" :class="{ on: is('v-float-obstacle', 'v-float-obstacle:2') }" :style="at(430, 34, 180, 150, { show: span('v-float-obstacle') })">
    <span>{{ fr ? 'à ne pas couvrir' : 'keep clear' }}</span>
  </div>
  <Win title="Log" :style="at(466, 236, 150, 112)">
    <p v-for="(w, i) in [84, 60, 72]" :key="i" class="s-row"><i class="s-ln" :style="{ width: `${w}%` }" /></p>
  </Win>
  <div class="s-o s-pill" :style="at(262, 354, 116, 34)">
    <i class="s-dot" /><i class="s-dot" :class="{ on: span('v-float-opener:2', 'v-float-opener:3'), pulse: is('v-float-opener:2') }" /><i class="s-dot" />
  </div>
  <Win hot :title="fr ? 'Relais du port' : 'Harbour relay'" :class="{ 's-lift': is('MFloat:2', 'MResizeHandle:2', 'v-float-obstacle:2') }" :style="win">
    <div class="s-score"><b>12</b><span>18:42</span><b>9</b></div>
    <i class="s-gauge"><i /></i>
    <p v-for="(w, i) in [70, 46]" :key="i" class="s-row"><i class="s-ln" :style="{ width: `${w}%` }" /></p>
    <svg class="s-grip" :class="{ on: is('MResizeHandle', 'MResizeHandle:2') }" viewBox="0 0 20 20"><path d="M17 4a13 13 0 0 1-13 13" /></svg>
  </Win>
  <Pointer :x="pointer[0]" :y="pointer[1]" :down="is('MFloat:2', 'MResizeHandle:2', 'v-float-obstacle:2', 'v-float-opener:2', 'v-float-opener:3')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MapArt from '../MapArt.vue'
import Pointer from '../Pointer.vue'
import Win from '../Win.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()

const win = computed(() => {
  if (is('MFloat')) return at(36, 44, 210, 128)
  if (is('MFloat:2')) return at(236, 92, 210, 128)
  if (is('MFloat:3')) return at(236, 92, 210, 30)
  if (is('MResizeHandle')) return at(236, 92, 210, 128)
  if (is('MResizeHandle:2')) return at(236, 92, 290, 176)
  if (is('v-float-obstacle')) return at(130, 92, 290, 176)
  if (is('v-float-obstacle:2')) return at(130, 150, 290, 176)
  if (is('v-float-opener')) return at(130, 150, 290, 176)
  if (is('v-float-opener:2')) return at(175, 283, 290, 176, { scale: 0.08, show: false })
  return at(130, 150, 290, 176)
})
const pointer = computed<[number, number]>(() => {
  if (is('MFloat')) return [120, 60]
  if (is('MFloat:2')) return [320, 108]
  if (is('MFloat:3')) return [404, 108]
  if (is('MResizeHandle')) return [440, 214]
  if (is('MResizeHandle:2')) return [520, 262]
  if (is('v-float-obstacle')) return [230, 108]
  if (is('v-float-obstacle:2')) return [230, 166]
  if (is('v-float-opener')) return [406, 166]
  return [320, 372]
})
</script>

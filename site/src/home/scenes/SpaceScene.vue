<template>
  <div class="s-o s-screen" :style="phone ? at(214, 14, 212, 372) : at(24, 20, 592, 360)">
    <div class="s-o s-wall g-dots" :style="at(0, 0, 592, 372)" />
    <Win v-for="w in wins" :key="w.title" :title="w.title" :tint="w.tint" :class="{ 's-lift': w.up }" :style="[w.box, { zIndex: w.z }]">
      <MapArt v-if="w.id === 'map'" />
      <div v-else-if="w.id === 'notes'" class="s-notes"><i v-for="(l, k) in [44, 88, 76, 84]" :key="k" class="s-ln" :style="{ width: `${l}%` }" /></div>
      <div v-else class="s-shots"><i v-for="k in 6" :key="k" :class="{ on: k === 3 }" /></div>
    </Win>
    <div class="s-o s-pill" :style="at(phone ? 56 : 246, phone ? 334 : 316, 100, 30)"><i class="s-dot on" /><i class="s-dot" /><i class="s-dot" /></div>
  </div>
  <Pointer :touch="phone" :x="pointer[0]" :y="pointer[1]" :down="is('MSpacePage:2', 'MSpacePage:3', 'MSpaceDrawer:2', 'MSpaceDrawer:3')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MapArt from '../MapArt.vue'
import Pointer from '../Pointer.vue'
import Win from '../Win.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const phone = computed(() => span('MSpaceDrawer'))
const wins = computed(() => {
  const drawer = is('MSpaceDrawer:2')
  const chosen = is('MSpaceDrawer:3')
  const max = is('MSpacePage:3')
  const full = at(8, 10, 194, 312)
  const under = at(8, 10, 194, 312, { show: false })
  return [
    { id: 'notes', title: 'Notes', tint: 'var(--s-coral)', up: false, z: drawer ? 1 : 2, box: phone.value ? (drawer ? at(16, 40, 178, 96) : under) : at(30, 170, 200, 130) },
    { id: 'map', title: fr.value ? 'Carte' : 'Map', tint: 'var(--primary)', up: is('MSpacePage:2'), z: chosen ? 2 : 4,
      box: phone.value ? (drawer ? at(16, 126, 178, 96) : chosen ? under : full) : max ? at(10, 10, 570, 290) : is('MSpacePage') ? at(60, 30, 250, 170) : at(250, 60, 250, 170) },
    { id: 'photos', title: 'Photos', tint: 'var(--s-blue)', up: false, z: chosen ? 5 : 3,
      box: phone.value ? (drawer ? at(16, 212, 178, 96) : chosen ? full : under) : at(370, 24, 190, 130, { show: !is('MSpacePage:2') || !phone.value }) },
  ]
})
const pointer = computed<[number, number]>(() => {
  if (is('MSpacePage')) return [160, 66]
  if (is('MSpacePage:2')) return [350, 96]
  if (is('MSpacePage:3')) return [574, 46]
  return is('MSpaceDrawer') ? [320, 362] : is('MSpaceDrawer:2') ? [320, 300] : [320, 262]
})
</script>

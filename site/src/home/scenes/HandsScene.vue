<template>
  <div class="s-o s-grid3" :style="at(0, 0, 640, 400)" />
  <div v-for="(s, i) in SHAPES" :key="i" class="s-o s-shape" :class="[s.kind, { on: i === 1 && span('MHandsAim:2') }]" :style="[at(s.x, i === 1 && is('MHandsHud:3') ? s.y - 34 : s.y, 92, 92, { scale: i === 1 && span('MHandsHud') ? 1.1 : 1 })]" />

  <div class="s-o s-pill s-status" :class="{ on: span('MHandsChip:2') }" :style="at(20, 18, span('MHandsChip:2') ? 150 : 128, 34)"><i />{{ span('MHandsChip:2') ? (fr ? 'Main droite' : 'Right hand') : (fr ? 'Démarrage…' : 'Starting…') }}</div>

  <div class="s-o s-camera" :class="{ on: is('MHandsPreview', 'MHandsPreview:2') }" :style="big ? at(196, 70, 330, 240) : at(476, 268, 146, 112, { show: span('MHandsPreview') })">
    <svg viewBox="0 0 330 240" class="s-hand" :class="{ pinch }">
      <path class="s-hand__bone" :d="bones" />
      <circle v-for="(p, i) in points" :key="i" :r="i === 4 || i === 8 ? 7 : 5" :class="{ tip: i === 4 || i === 8 }" :style="{ transform: `translate(${p[0]}px, ${p[1]}px)` }" />
    </svg>
  </div>

  <div class="s-o s-aim" :class="{ hold: is('MHandsHud:2') }" :style="at(aim[0], aim[1], 0, 0, { show: span('MHandsAim') })">
    <svg viewBox="-40 -40 80 80"><circle r="26" /><circle class="s-aim__fill" r="26" pathLength="100" /><path d="M0-34v8M0 26v8M-34 0h8M26 0h8" /></svg>
    <b :class="{ on: span('MHandsAim:2') }">{{ fr ? 'Sphère' : 'Sphere' }}</b>
  </div>
  <div class="s-o s-banner" :style="at(230, is('MHandsHud:3') ? 20 : -50, 180, 34)">{{ fr ? 'Sphère prise' : 'Sphere picked up' }}</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { at } from '../beats'
import { BONES, handPoints } from '../hand'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const SHAPES = [{ kind: 'box', x: 96, y: 170 }, { kind: 'ball', x: 270, y: 170 }, { kind: 'ring', x: 444, y: 130 }]
const big = computed(() => is('MHandsPreview', 'MHandsPreview:2'))
const pinch = computed(() => is('MHandsPreview:2') || span('MHandsHud'))
const aim = computed<[number, number]>(() => (is('MHandsAim') ? [150, 120] : is('MHandsHud:3') ? [316, 182] : [316, 216]))

const points = computed(() => handPoints(pinch.value))
const bones = computed(() => BONES.map((l) => 'M' + l.map((i) => points.value[i]!.join(' ')).join('L')).join(''))
</script>

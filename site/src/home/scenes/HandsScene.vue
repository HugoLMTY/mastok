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
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const SHAPES = [{ kind: 'box', x: 96, y: 170 }, { kind: 'ball', x: 270, y: 170 }, { kind: 'ring', x: 444, y: 130 }]
const big = computed(() => is('MHandsPreview', 'MHandsPreview:2'))
const pinch = computed(() => is('MHandsPreview:2') || span('MHandsHud'))
const aim = computed<[number, number]>(() => (is('MHandsAim') ? [150, 120] : is('MHandsHud:3') ? [316, 182] : [316, 216]))

/** The 21 points of a hand, as hand tracking gives them: the wrist, then four per finger from the thumb. */
const OPEN: [number, number][] = [
  [165, 215], [128, 196], [100, 170], [80, 146], [62, 124], [136, 128], [128, 92], [123, 64], [119, 38], [162, 120], [162, 80], [162, 50], [162, 22],
  [187, 126], [194, 90], [198, 62], [201, 36], [209, 140], [222, 114], [231, 94], [239, 74],
]
const PINCH: Record<number, [number, number]> = { 2: [104, 164], 3: [94, 134], 4: [98, 106], 6: [116, 96], 7: [102, 88], 8: [94, 100] }
const points = computed(() => OPEN.map((p, i) => (pinch.value ? PINCH[i] ?? p : p)))
const LINKS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]
const bones = computed(() => LINKS.map((l) => 'M' + l.map((i) => points.value[i]!.join(' ')).join('L')).join(''))
</script>

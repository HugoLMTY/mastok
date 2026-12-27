<template>
  <div class="s-o s-screen" :style="phone ? at(214, 14, 212, 372) : at(24, 20, 592, 360)">
    <svg class="s-o s-house" viewBox="0 0 240 220" :style="phone ? at(16, 24, 180, 165) : at(176, 56, 240, 220)">
      <g v-for="(y, i) in span('MLayoutStrip', 'MContextMenu:2') ? [0, 58, 116] : [34, 62, 90]" :key="i" :style="{ transform: `translateY(${y}px)` }">
        <path class="s-house__top" :class="{ on: i === 0 }" d="M120 6l92 42-92 42-92-42z" />
        <path class="s-house__left" d="M28 48l92 42v18L28 66z" /><path class="s-house__right" d="M212 48l-92 42v18l92-42z" />
      </g>
    </svg>

    <div class="s-o s-glass s-menubar" :style="at(0, 0, phone ? 212 : 592, 24, { show: is('MMenuBar') })">
      <span v-for="(l, i) in fr ? ['Fichier', 'Édition', 'Vue'] : ['File', 'Edit', 'View']" :key="l" :class="{ on: i === 1 }">{{ l }}</span>
    </div>

    <template v-for="z in zones" :key="z.name">
      <div class="s-o s-zone" :style="at(z.box[0], z.box[1], z.box[2], z.box[3], { show: is('MLayout') })"><span>{{ z.name }}</span></div>
    </template>

    <div class="s-o s-glass s-rail" :style="at(span('MLayoutRail') && !phone ? 14 : -60, 60, 42, 200)">
      <i v-for="i in 4" :key="i" class="s-key" :class="{ on: i === 2 }" />
    </div>
    <div class="s-o s-glass s-strip" :style="at(196, span('MLayoutStrip', 'MContextMenu:2') ? 252 : 300, 200, 30, { show: span('MLayoutStrip', 'MContextMenu:2') })">
      <i class="s-slider"><i :class="{ far: span('MLayoutPanels') }" /></i>
    </div>
    <div class="s-o s-glass s-dock" :style="at(phone ? 12 : 176, span('MLayoutDock') ? (phone ? 326 : 300) : 380, phone ? 188 : 240, phone ? 36 : 46)">
      <i v-for="i in 5" :key="i" class="s-key" :class="{ on: i === 2 && span('MLayoutItem') }"><em v-if="i === 4" :class="{ on: span('MLayoutItem') }">3</em></i>
    </div>
    <Win :title="fr ? 'Calques' : 'Layers'" :style="at(430, span('MLayoutPanels', 'MContextMenu:2') ? 28 : 14, 144, 140, { show: span('MLayoutPanels', 'MContextMenu:2'), scale: span('MLayoutPanels', 'MContextMenu:2') ? 1 : 0.9 })">
      <p v-for="l in fr ? ['Toit', 'Étage', 'Socle'] : ['Roof', 'Floor', 'Base']" :key="l" class="s-row"><span>{{ l }}</span><i class="s-toggle" /></p>
    </Win>
    <div v-for="i in 3" :key="i" class="s-o s-glass s-launch" :style="at(466, span('MLayoutLauncher', 'MContextMenu:2') ? 308 - i * 38 : 308, 108, 30, { show: span('MLayoutLauncher', 'MContextMenu:2') })">
      <i class="s-key" /><i class="s-ln" :style="{ width: `${64 - i * 9}%` }" />
    </div>
    <div class="s-o s-key s-key--big" :class="{ on: span('MLayoutLauncher', 'MContextMenu:2') }" :style="at(538, 308, 36, 36, { show: span('MLayoutLauncher', 'MContextMenu:2') })">+</div>

    <div class="s-o s-menu" :style="at(276, 96, 132, 112, { show: is('MContextMenu', 'MContextMenu:2'), scale: is('MContextMenu', 'MContextMenu:2') ? 1 : 0.8 })">
      <p v-for="(l, i) in fr ? ['Isoler', 'Dupliquer', 'Supprimer'] : ['Isolate', 'Duplicate', 'Delete']" :key="l" :class="{ on: i === 1 && is('MContextMenu:2'), bad: i === 2 }">{{ l }}<kbd>{{ 'IDX'[i] }}</kbd></p>
    </div>

    <div class="s-o s-sheet" :style="at(0, is('MLayoutSheet:2') ? 194 : is('MLayoutSheet') ? 236 : 380, 210, 240, { show: phone })">
      <i class="s-grab" /><b>{{ fr ? 'Calques' : 'Layers' }}</b>
      <p v-for="l in fr ? ['Toit', 'Étage', 'Socle'] : ['Roof', 'Floor', 'Base']" :key="l" class="s-row"><span>{{ l }}</span><i class="s-toggle" /></p>
    </div>
  </div>
  <Pointer :touch="phone" :x="pointer[0]" :y="pointer[1]" :down="is('MLayoutItem', 'MLayoutLauncher', 'MContextMenu', 'MContextMenu:2', 'MLayoutSheet:2')" :show="!is('MLayout')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Pointer from '../Pointer.vue'
import Win from '../Win.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const phone = computed(() => is('MLayoutSheet', 'MLayoutSheet:2'))
const zones: { name: string; box: [number, number, number, number] }[] = [
  { name: 'rail', box: [14, 60, 42, 200] },
  { name: 'strip', box: [196, 252, 200, 30] },
  { name: 'dock', box: [176, 300, 240, 46] },
  { name: 'panels', box: [430, 28, 144, 140] },
  { name: 'launcher', box: [466, 194, 108, 150] },
]
const pointer = computed<[number, number]>(() => {
  if (is('MLayoutDock')) return [330, 260]
  if (is('MLayoutItem')) return [270, 346]
  if (is('MLayoutRail')) return [62, 156]
  if (is('MLayoutStrip')) return [280, 288]
  if (is('MLayoutPanels')) return [350, 288]
  if (is('MLayoutLauncher')) return [582, 348]
  if (is('MContextMenu')) return [300, 116]
  if (is('MContextMenu:2')) return [350, 172]
  if (is('MMenuBar')) return [100, 34]
  return is('MLayoutSheet') ? [320, 268] : [320, 224]
})
</script>

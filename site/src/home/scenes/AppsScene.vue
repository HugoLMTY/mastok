<template>
  <div class="s-o s-wall g-dots" :style="at(0, 0, 640, 400)" />
  <div v-for="(a, i) in APPS" :key="i" class="s-o s-appicon s-appicon--named" :class="{ press: is('MAppIcon:2') && i === 1 }" :style="iconAt(i)">
    <i :style="{ background: a.color, color: a.ink }">{{ a.letter }}</i><span>{{ fr ? a.fr : a.en }}</span>
  </div>
  <div v-for="(a, i) in APPS.slice(0, 3)" :key="a.en" class="s-o s-app" :style="appAt(i)">
    <div class="s-app__bar" :style="{ background: a.color, color: a.ink }"><b>{{ fr ? a.fr : a.en }}</b></div>
    <MapArt v-if="i === 1" />
    <div v-else-if="i === 0" class="s-notes"><i v-for="(w, k) in [40, 90, 82, 66, 88]" :key="k" class="s-ln" :style="{ width: `${w}%` }" /></div>
    <div v-else class="s-shots"><i v-for="k in 6" :key="k" :class="{ on: k === 5 }" /></div>
  </div>
  <Pointer touch :x="pointer[0]" :y="pointer[1]" :down="is('MAppIcon:2', 'MAppSwitcher:2', 'MAppSwitcher:3')" :show="!is('MAppStage:2')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MapArt from '../MapArt.vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const APPS = [
  { en: 'Notes', fr: 'Notes', letter: 'N', color: 'var(--s-coral)', ink: '#fff' },
  { en: 'Map', fr: 'Carte', letter: 'M', color: 'var(--primary)', ink: 'var(--primary-foreground)' },
  { en: 'Photos', fr: 'Photos', letter: 'P', color: 'var(--s-blue)', ink: '#fff' },
  { en: 'Music', fr: 'Musique', letter: '♪', color: 'var(--s-violet)', ink: '#fff' },
  { en: 'Mail', fr: 'Mail', letter: '@', color: 'var(--s-mint)', ink: '#fff' },
  { en: 'Code', fr: 'Code', letter: '{}', color: 'var(--foreground)', ink: 'var(--background)' },
]
const spot = (i: number): [number, number] => [122 + (i % 3) * 156, 74 + Math.floor(i / 3) * 142]
const iconAt = (i: number) => at(...spot(i), 84, 110, { scale: span('MAppIcon', 'MAppIcon:2') ? 1 : 0.92, show: !span('MAppSwitcher') })

function appAt(i: number) {
  const [x, y] = spot(i)
  const closed = at(x, y, 84, 84, { show: false })
  if (span('MAppSwitcher')) {
    const gone = i === 2 && span('MAppSwitcher:2')
    const spread = span('MAppSwitcher:2') ? 250 : 196
    const left = span('MAppSwitcher:2') ? 80 : 26
    return at(left + i * spread, gone ? -260 : 96, 196, 210, { turn: gone ? 6 : 0, show: !gone })
  }
  if (i !== 1) return closed
  return span('MAppStage') ? at(18, 16, 604, 368) : closed
}
const pointer = computed<[number, number]>(() => {
  if (is('MAppIcon')) return [420, 262]
  if (is('MAppIcon:2', 'MAppStage', 'MAppStage:2')) return [320, 116]
  if (is('MAppSwitcher')) return [516, 220]
  return is('MAppSwitcher:2') ? [516, 40] : [178, 210]
})
</script>

<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandsHud, type HandsNotice } from 'mastok/hands'
import { fakeHands, fakeSource, rest } from './data/fake'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const { hands, wall, press } = fakeHands()
const { source } = fakeSource('live')
const enabled = ref(true)
const notice = shallowRef<HandsNotice | null>(null)

const gestures = {
  hands: () => { wall.hand = rest(0.35, 0.55); wall.offhand = rest(0.7, 0.55) },
  drag: () => { wall.hand = { ...rest(0.5, 0.55), pose: 'fist', drag: { by: 'fist', axis: null, offset: 0 } }; wall.offhand = null },
  hold: () => { wall.hand = { ...rest(0.5, 0.55), pose: 'thumbup', hold: { kind: 'thumbsUp', progress: 0 } }; wall.offhand = null },
  tap: () => { wall.hand = { ...rest(0.5, 0.55), pose: 'pinch', pinched: true }; press(0.5, 0.55) },
}
const names = { hands: ['Hands', 'Mains'], drag: ['Fist drag', 'Poing'], hold: ['Thumb up', 'Pouce levé'], tap: ['Pinch', 'Pincement'] } as const
const current = ref<keyof typeof gestures>('hands')
function play(name: keyof typeof gestures) {
  current.value = name
  gestures[name]()
  if (name === 'tap') notice.value = { text: tr('Lights off', 'Lumières éteintes'), icon: 'lightbulb', at: Date.now() }
}
play('hands')

// The hold ring fills, again and again.
const timer = setInterval(() => {
  const hold = wall.hand?.hold
  if (hold) hold.progress = (hold.progress + 0.02) % 1
}, 40)
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="demo">
    <p>
      <button v-for="(_, name) in gestures" :key="name" type="button" :aria-pressed="current === name" @click="play(name)">{{ tr(names[name][0], names[name][1]) }}</button>
    </p>
    <div class="layer">
      <!-- Over a positioned parent. Only the source mark, top right, takes clicks. -->
      <MHandsHud v-model:enabled="enabled" :hands="hands" :source="source" :unit="16" :notice="notice" />
    </div>
  </div>
</template>

<style scoped>
.demo { width: 100%; color: var(--foreground); }
p { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; }
button { height: 32px; padding: 0 12px; border: 1px solid var(--border); border-radius: 9px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
button[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); border-color: transparent; }
.layer { position: relative; height: 320px; overflow: hidden; border: 1px solid var(--border); border-radius: 12px; background: radial-gradient(ellipse at 50% 40%, var(--muted), var(--background) 80%); }
</style>

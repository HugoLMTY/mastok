<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MPresenceCursors, usePresencePointer } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'
import { loop } from './data/board'

const locale = useMastokLocale()
const fake = createFakePresence([
  { id: 'me', name: 'You', color: '#2563eb' },
  { id: 'amelie', name: 'Amélie', color: '#e11d48' },
  { id: 'noah', name: 'Noah', color: '#f5c518' },
])
const view = ref<HTMLElement | null>(null)
usePresencePointer(fake.presence, view) // publishes my pointer, in 0..1 of the box

let tick = 0
const timer = setInterval(() => {
  const t = tick++ / 20
  fake.move('amelie', loop(t, 0.35, 0.45, 0.2, 0.25, 0.8))
  fake.move('noah', { ...loop(t, 0.68, 0.5, 0.15, 0.3, 0.6), down: t % 4 < 0.5 })
  if (tick % 160 === 20) fake.say('amelie', locale.value === 'fr' ? 'Par ici !' : 'Over here!')
  if (tick % 160 === 110) fake.say('amelie', '')
}, 50)
onBeforeUnmount(() => { clearInterval(timer); fake.stop() })
</script>

<template>
  <!-- An overlay: it covers the nearest positioned ancestor and takes no pointer. -->
  <div ref="view" class="demo">
    <MPresenceCursors :presence="fake.presence" :chat="fake.chat" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 300px; overflow: hidden; border-radius: 16px; background: var(--muted); }
</style>

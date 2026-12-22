<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MPresencePings, usePresencePointer, type PingLike } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'

const locale = useMastokLocale()
const fake = createFakePresence([
  { id: 'me', name: 'You', color: '#2563eb' },
  { id: 'amelie', name: 'Amélie', color: '#e11d48' },
])
const view = ref<HTMLElement | null>(null)
usePresencePointer(fake.presence, view) // a ping goes where my pointer is

// Amélie marks a point now and then; every other one is off the view and goes to the tray.
let n = 0
const mark = () => fake.ping('amelie', { x: n++ % 2 ? 1.4 : 0.3, y: 0.45 }, 5000)
let timer: ReturnType<typeof setInterval>
onMounted(() => { mark(); timer = setInterval(mark, 3500) })
onBeforeUnmount(() => { clearInterval(timer); fake.stop() })

const picked = ref<PingLike | null>(null)
</script>

<template>
  <div ref="view" class="demo">
    <MPresencePings :presence="fake.presence" :pings="fake.pings" @pick="picked = $event" />
    <p>{{ locale === 'fr' ? '⌘/Ctrl + clic, clic molette ou la touche ! pour marquer un point.' : '⌘/Ctrl + click, middle click or the ! key to mark a point.' }}</p>
    <p v-if="picked">{{ locale === 'fr' ? 'Point choisi' : 'Picked' }}: {{ picked.at.x.toFixed(2) }}, {{ picked.at.y.toFixed(2) }}</p>
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 280px; overflow: hidden; border-radius: 16px; background: var(--muted); }
p { margin: 12px 16px 0; color: var(--muted-foreground); font-size: 13px; }
</style>

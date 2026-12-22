<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MPresenceFollowBar } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'

const locale = useMastokLocale()
const { presence } = createFakePresence([
  { id: 'me', name: 'You', color: '#2563eb' },
  { id: 'amelie', name: 'Amélie', color: '#e11d48' },
  { id: 'noah', name: 'Noah', color: '#0d9488', following: 'me' },
])
</script>

<template>
  <div class="demo">
    <MPresenceFollowBar :presence="presence" />
    <button type="button" @click="presence.follow('amelie')">{{ locale === 'fr' ? 'Suivre Amélie' : 'Follow Amélie' }}</button>
  </div>
</template>

<style scoped>
.demo { position: relative; display: grid; place-items: center; width: 100%; height: 200px; overflow: hidden; border-radius: 16px; background: var(--muted); }
button { min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

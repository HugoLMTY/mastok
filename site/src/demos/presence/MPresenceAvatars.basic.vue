<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MPresenceAvatars } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'

const locale = useMastokLocale()
// The first one is me, and owns the session: the menu of the others also sets their role.
const { presence } = createFakePresence([
  { id: 'me', name: 'You', color: '#2563eb' },
  { id: 'amelie', name: 'Amélie Durand', color: '#e11d48', role: 'comment' },
  { id: 'noah', name: 'Noah', color: '#0d9488', following: 'me' },
  { id: 'eve', name: 'Tablet', user: 'Eve Martin', kind: 'bridge', color: '#f5c518', role: 'observer' },
  { id: 'priya', name: 'Priya', color: '#7c3aed' },
  { id: 'sam', name: 'Sam', color: '#475569' },
])
</script>

<template>
  <div class="demo">
    <MPresenceAvatars :presence="presence" :max="4" :size="44" />
    <p>{{ locale === 'fr' ? 'Ouvrez un avatar pour suivre quelqu’un ou changer son rôle.' : 'Open an avatar to follow someone or change their role.' }}</p>
  </div>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; width: 100%; min-height: 240px; padding-top: 8px; }
p { margin: 0; color: var(--muted-foreground); font-size: 13px; }
</style>

<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { createPages } from 'gesture-os/pages'
import { House, Music, Sprout } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MPagesNav } from 'mastok/pages'
import { createFakePlaces } from './data/fakePlaces'

const ICONS = { house: House, music: Music, sprout: Sprout }
const icons = (name: string) => ICONS[name as keyof typeof ICONS]
const fr = useMastokLocale().value === 'fr'
const pages = createPages({
  pages: [
    { id: 'home', name: fr ? 'Maison' : 'Home', icon: 'house' },
    { id: 'music', name: fr ? 'Musique' : 'Music', icon: 'music' },
    { id: 'garden', name: fr ? 'Jardin' : 'Garden', icon: 'sprout' },
  ],
})

// Each person on a page is a dot in their colour under its button.
const { places, move } = createFakePlaces([
  { id: 'amelie', name: 'Amélie', color: '#e11d48', page: 'music' },
  { id: 'noah', name: 'Noah', color: '#0d9488', page: 'music' },
  { id: 'priya', name: 'Priya', color: '#7c3aed', page: 'garden' },
])
const ORDER = ['home', 'music', 'garden']
let n = 0
const timer = setInterval(() => move(['amelie', 'noah', 'priya'][n % 3]!, ORDER[(n++ * 2 + 1) % 3]!), 1800)
onBeforeUnmount(() => { clearInterval(timer); pages.destroy() })
</script>

<template>
  <div class="demo">
    <MPagesNav :pages="pages" :icons="icons" :places="places" />
  </div>
</template>

<style scoped>
.demo { display: grid; place-items: center; width: 100%; height: 130px; }
</style>

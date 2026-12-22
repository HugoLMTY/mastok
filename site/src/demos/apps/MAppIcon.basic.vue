<script setup lang="ts">
import { computed, ref } from 'vue'
import { Camera, Mail, Music } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MAppIcon, type MAppIconApp } from 'mastok/apps'

const locale = useMastokLocale()
const ICONS = { camera: Camera, mail: Mail, music: Music }
const icons = (name: string) => ICONS[name as keyof typeof ICONS]
const apps = computed<MAppIconApp[]>(() => {
  const fr = locale.value === 'fr'
  return [
    { id: 'mail', name: fr ? 'Courrier' : 'Mail', icon: 'mail', color: '#2f7de1' },
    { id: 'music', name: fr ? 'Musique' : 'Music', icon: 'music', color: '#7c4dde' },
    { id: 'camera', name: fr ? 'Photo' : 'Camera', icon: 'camera', color: '#525a66' },
    { id: 'recipes', name: fr ? 'Livre de recettes' : 'Recipe Box' }, // no icon: initials, on --primary
  ]
})
const opened = ref('')
</script>

<template>
  <div class="demo">
    <div class="row"><MAppIcon v-for="app in apps" :key="app.id" :app="app" :icons="icons" :size="72" @open="opened = $event.name" /></div>
    <div class="row"><MAppIcon v-for="app in apps" :key="app.id" :app="app" :icons="icons" :size="48" :label="false" /></div>
    <p role="status">{{ opened ? (locale === 'fr' ? `Ouvrir : ${opened}` : `Open: ${opened}`) : '' }}</p>
  </div>
</template>

<style scoped>
.demo { display: grid; justify-items: center; gap: 20px; width: 100%; padding: 16px 0; --ma-icon-ink: white; }
.row { display: flex; gap: 16px; }
.row :deep(.ma-icon:last-child) { --ma-icon-ink: var(--primary-foreground); }
p { margin: 0; min-height: 1.2em; color: var(--muted-foreground); }
</style>

<script setup lang="ts">
import { icons } from './icons'

defineProps<{ name: string; icon: string; color: string; back: string }>()
defineEmits<{ back: [] }>()
</script>

<template>
  <div class="screen">
    <span class="screen__badge" :style="{ background: color }"><component :is="icons(icon)" :size="34" aria-hidden="true" /></span>
    <h3>{{ name }}</h3>
    <button type="button" @click="$emit('back')">{{ back }}</button>
  </div>
</template>

<style scoped>
.screen { height: 100%; display: grid; place-content: center; justify-items: center; gap: 14px; background: var(--background); color: var(--foreground); }
.screen__badge { width: 72px; height: 72px; border-radius: 22px; display: grid; place-items: center; color: white; }
h3 { margin: 0; font-size: 22px; }
button { min-height: 44px; padding: 0 20px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

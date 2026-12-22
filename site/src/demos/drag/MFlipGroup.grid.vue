<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MFlipGroup } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)

let next = 9
const items = ref([1, 2, 3, 4, 5, 6, 7, 8])
const add = () => items.value.splice(Math.floor(Math.random() * items.value.length), 0, next++)
const shuffle = () => (items.value = [...items.value].sort(() => Math.random() - 0.5))
const remove = (n: number) => (items.value = items.value.filter((i) => i !== n))
</script>

<template>
  <div class="demo">
    <p class="actions">
      <button type="button" @click="add">{{ tr('Add', 'Ajouter') }}</button>
      <button type="button" @click="shuffle">{{ tr('Shuffle', 'Mélanger') }}</button>
      <span>{{ tr('Click a tile to remove it.', 'Cliquez une tuile pour la retirer.') }}</span>
    </p>
    <!-- mode="grid" for wrapping items; keys must be stable. -->
    <MFlipGroup mode="grid" class="grid">
      <button v-for="n in items" :key="n" type="button" class="tile" @click="remove(n)">{{ n }}</button>
    </MFlipGroup>
  </div>
</template>

<style scoped>
.demo { width: 100%; min-height: 250px; color: var(--foreground); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; font-size: 13px; }
.actions button { height: 32px; padding: 0 12px; border: 1px solid var(--border); border-radius: 9px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
.actions span { color: var(--muted-foreground); }
.grid { position: relative; display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 8px; }
.tile { height: 64px; border: 1px solid var(--border); border-radius: 12px; background: var(--muted); color: var(--foreground); font: 600 18px system-ui; cursor: pointer; }
</style>

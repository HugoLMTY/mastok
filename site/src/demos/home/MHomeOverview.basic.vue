<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { createHome, type HomeDoc } from 'gesture-os/home'
import { useMastokLocale } from 'mastok'
import { MHomeOverview } from 'mastok/home'
import { icons } from './data/icons' // Lucide name -> component

const locale = useMastokLocale()
const widget = (id: string, col: number, row: number, width: number, height: number) =>
  ({ id, type: 'widget' as const, ref: id, col, row, width, height })
const doc = (): HomeDoc => {
  const fr = locale.value === 'fr'
  return {
    v: 1,
    pages: [
      { id: 'kitchen', name: fr ? 'Cuisine' : 'Kitchen', kind: 'grid', tiles: [widget('a', 0, 0, 4, 2), widget('b', 0, 2, 2, 2)] },
      { id: 'office', name: fr ? 'Bureau' : 'Office', kind: 'grid', tiles: [widget('c', 0, 0, 2, 4), widget('d', 2, 0, 2, 2)] },
      { id: 'garage', name: 'Garage', kind: 'grid', tiles: [widget('e', 0, 0, 4, 4)] },
    ],
  }
}
const home = createHome({ rules: { limits: { columns: 4, rows: 6 } }, doc: doc() })
watch(locale, () => home.setDoc(doc()))
home.on('commit', (e) => home.setDoc(e.doc)) // cards moved, pages added, renamed or deleted
onBeforeUnmount(() => home.destroy())

const open = ref(false)
</script>

<template>
  <div class="demo">
    <button type="button" @click="open = true">{{ locale === 'fr' ? 'Voir toutes les pages' : 'Show all pages' }}</button>
    <!-- MHome opens this view itself (`overview-button`). On its own, it fills its positioned parent and takes the focus. -->
    <MHomeOverview v-if="open" :home="home" :icons="icons" :nav="false" @go="(e) => { home.pages.go(e.page); open = false }" @close="open = false">
      <template #widget><div class="tile" /></template>
    </MHomeOverview>
  </div>
</template>

<style scoped>
.demo { position: relative; display: grid; place-items: center; width: 100%; height: 420px; overflow: hidden; }
button { min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
.tile { height: 100%; border-radius: 8px; border: 1px solid var(--border); background: color-mix(in srgb, var(--chart-3) 35%, var(--card)); }
</style>

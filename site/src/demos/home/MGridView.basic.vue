<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MGridView } from 'mastok/home'

const locale = useMastokLocale()
const LAYOUTS = [
  [{ id: 'a', col: 0, row: 0, width: 4, height: 2 }, { id: 'b', col: 4, row: 0, width: 2, height: 4 }, { id: 'c', col: 0, row: 2, width: 2, height: 2 }, { id: 'd', col: 2, row: 2, width: 2, height: 2 }],
  [{ id: 'a', col: 2, row: 0, width: 4, height: 4 }, { id: 'b', col: 0, row: 0, width: 2, height: 2 }, { id: 'd', col: 0, row: 2, width: 2, height: 2 }],
]
const which = ref(0)
</script>

<template>
  <div class="demo">
    <button type="button" @click="which = 1 - which">{{ locale === 'fr' ? 'Changer la disposition' : 'Change the layout' }}</button>
    <div class="grid">
      <!-- A tile that moves glides and keeps its node; one that leaves fades out. -->
      <MGridView :tiles="LAYOUTS[which]!" :limits="{ columns: 6, rows: 4 }" gap="10px" :ms="450">
        <template #tile="{ tile }">
          <div class="tile" :style="{ '--tint': `var(--chart-${'abcd'.indexOf(tile.id) + 2})` }">{{ tile.id.toUpperCase() }}</div>
        </template>
      </MGridView>
    </div>
  </div>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; gap: 12px; width: 100%; }
button { align-self: flex-start; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
.grid { height: 280px; }
.tile { height: 100%; display: grid; place-items: center; border-radius: 16px; font-size: 26px; font-weight: 700; color: var(--foreground); background: color-mix(in srgb, var(--tint) 30%, var(--card)); }
</style>

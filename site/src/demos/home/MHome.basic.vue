<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { createHome, type HomeDoc } from 'gesture-os/home'
import { useMastokLocale } from 'mastok'
import { MHome } from 'mastok/home'
import { icons } from './data/icons' // Lucide name -> component

const locale = useMastokLocale()
const widget = (id: string, col: number, row: number, width: number, height: number) =>
  ({ id, type: 'widget' as const, ref: id, col, row, width, height })

// A home is a document: pages of tiles, in cells.
const doc: HomeDoc = {
  v: 1,
  pages: [
    { id: 'first', kind: 'grid', tiles: [widget('A', 0, 0, 4, 2), widget('B', 4, 0, 2, 2), widget('C', 0, 2, 6, 2)] },
    { id: 'second', kind: 'grid', tiles: [widget('D', 0, 0, 3, 4), widget('E', 3, 0, 3, 4)] },
  ],
}
// `limits` is the portrait grid; in landscape, columns and rows are swapped.
const home = createHome({ rules: { limits: { columns: 4, rows: 6 } }, doc })
// The home proposes a change (a page moved in the overview); the app applies it.
home.on('commit', (e) => home.setDoc(e.doc))
onBeforeUnmount(() => home.destroy())
</script>

<template>
  <div class="demo">
    <MHome :home="home" :icons="icons" overview-button>
      <template #widget="{ tile, cols, rows }">
        <div class="tile">
          <strong>{{ tile.ref }}</strong>
          <span>{{ cols }} × {{ rows }} {{ locale === 'fr' ? 'cases' : 'cells' }}</span>
        </div>
      </template>
    </MHome>
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 380px; overflow: hidden; }
.tile {
  box-sizing: border-box; height: 100%; display: grid; place-content: center; text-align: center; border-radius: 18px;
  border: 1px solid var(--border); background: var(--card); color: var(--card-foreground);
}
strong { font-size: 28px; }
span { color: var(--muted-foreground); font-size: 12px; }
</style>

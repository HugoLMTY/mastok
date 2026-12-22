<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MFlipGroup } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const rows = ref([1, 2, 3, 4])
const up = (n: number) => {
  const i = rows.value.indexOf(n)
  if (i > 0) rows.value.splice(i - 1, 2, n, rows.value[i - 1]!)
}
</script>

<template>
  <div class="demo">
    <!-- mode="list" (default): a leaver folds with the gap, the others follow. Use `gap`, not margins. -->
    <MFlipGroup tag="ul" class="list">
      <li v-for="n in rows" :key="n">
        {{ tr('Task', 'Tâche') }} {{ n }}
        <span>
          <button type="button" :aria-label="tr('Move up', 'Monter')" @click="up(n)">↑</button>
          <button type="button" :aria-label="tr('Remove', 'Retirer')" @click="rows = rows.filter((r) => r !== n)">✕</button>
        </span>
      </li>
    </MFlipGroup>
    <button type="button" class="again" @click="rows = [...rows, Math.max(0, ...rows) + 1]">{{ tr('Add', 'Ajouter') }}</button>
  </div>
</template>

<style scoped>
.demo { width: 100%; max-width: 360px; min-height: 280px; color: var(--foreground); }
.list { display: flex; flex-direction: column; gap: 8px; margin: 0 0 8px; padding: 0; list-style: none; }
li { display: flex; justify-content: space-between; align-items: center; min-height: 44px; padding: 0 8px 0 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--card); font-size: 14px; }
button { min-width: 32px; height: 32px; border: 0; border-radius: 8px; background: var(--muted); color: var(--foreground); font: inherit; cursor: pointer; }
li button { margin-left: 4px; }
.again { padding: 0 14px; }
</style>

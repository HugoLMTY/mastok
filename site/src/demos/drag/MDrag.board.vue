<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MDrag, MFlipGroup, vDragSource, vDropTarget, type MDragEvent } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)

const columns = [
  { id: 'todo', en: 'To do', fr: 'À faire' },
  { id: 'doing', en: 'Doing', fr: 'En cours' },
  { id: 'done', en: 'Done', fr: 'Fait' },
]
const cards = ref([
  { id: 'c1', column: 'todo', en: 'Print the maps', fr: 'Imprimer les cartes', checked: false },
  { id: 'c2', column: 'todo', en: 'Charge the radios', fr: 'Charger les radios', checked: false },
  { id: 'c3', column: 'doing', en: 'Place the flags', fr: 'Placer les drapeaux', checked: true },
  { id: 'c4', column: 'done', en: 'Book the field', fr: 'Réserver le terrain', checked: true },
])
const of = (column: string) => cards.value.filter((c) => c.column === column)

// The rule: not where it already is, and "Done" only takes checked cards. Refusals are greyed.
const accept = (card: { id: string }, column: { id: string }) => {
  const c = cards.value.find((x) => x.id === card.id)!
  return c.column !== column.id && (column.id !== 'done' || c.checked)
}
function drop(e: MDragEvent) {
  const card = cards.value.find((c) => c.id === (e.source as { id: string }).id)!
  card.column = (e.target as { id: string }).id
}
</script>

<template>
  <MDrag :accept="accept" class="board" @drop="drop">
    <section v-for="col in columns" :key="col.id" v-drop-target="{ id: col.id }" class="column">
      <h4>{{ locale === 'fr' ? col.fr : col.en }} <span>{{ of(col.id).length }}</span></h4>
      <MFlipGroup class="cards">
        <article v-for="c in of(col.id)" :key="c.id" v-drag-source="{ id: c.id }" class="card">
          {{ locale === 'fr' ? c.fr : c.en }}
          <label v-if="c.column !== 'done'"><input v-model="c.checked" type="checkbox" /> {{ tr('checked', 'vérifié') }}</label>
        </article>
      </MFlipGroup>
    </section>
  </MDrag>
</template>

<style scoped>
.board { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; width: 100%; min-height: 260px; color: var(--foreground); }
.column { padding: 8px; border: 1px solid var(--border); border-radius: 14px; background: color-mix(in srgb, var(--muted) 45%, transparent); }
h4 { display: flex; justify-content: space-between; margin: 2px 4px 8px; font-size: 13px; }
h4 span { color: var(--muted-foreground); font-weight: 400; }
.cards { display: flex; flex-direction: column; gap: 8px; }
.card { padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--card); color: var(--card-foreground); font-size: 13px; cursor: grab; }
.card label { display: block; width: fit-content; margin-top: 6px; font-size: 12px; color: var(--muted-foreground); }
</style>

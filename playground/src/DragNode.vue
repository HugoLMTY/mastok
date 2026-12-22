<!-- One line of the library: a folder (a target whose header is a source, its children below) or a card (a source). -->
<template>
  <li v-if="item.kind === 'folder'" v-drop-target="{ id: item.id }" class="dn dn--folder" v-bind="{ 'data-id': item.id }">
    <div v-drag-source="{ id: item.id }" class="dn__row" v-bind="{ 'data-id': item.id }" :aria-expanded="item.open">
      <button type="button" class="dn__chev" :class="{ 'is-open': item.open }" :aria-label="item.open ? 'Replier' : 'Déplier'" @click="$emit('toggle', item.id)">▸</button>
      <span class="dn__name">📁 {{ item.name }}</span>
      <span class="dn__count">{{ kids.length }}</span>
      <button type="button" class="dn__move" @click="$emit('move', item.id)">Déplacer…</button>
    </div>
    <div class="dn__reveal" :class="{ 'is-open': item.open }" :inert="!item.open">
      <div class="dn__reveal-in">
        <MFlipGroup tag="ul" class="dn__list">
          <DragNode v-for="k in kids" :key="k.id" :item="k" :items="items" @toggle="$emit('toggle', $event)" @move="$emit('move', $event)" />
        </MFlipGroup>
      </div>
    </div>
  </li>
  <li v-else class="dn dn--card" v-bind="{ 'data-id': item.id }">
    <div v-drag-source="{ id: item.id }" class="dn__row dn__row--card" v-bind="{ 'data-id': item.id }">
      <span class="dn__name">🧶 {{ item.name }}</span>
      <button type="button" class="dn__move" @click="$emit('move', item.id)">Déplacer…</button>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { MFlipGroup, vDragSource, vDropTarget } from 'mastok/drag'
import type { LibItem } from './drag-model'

const props = defineProps<{ item: LibItem; items: readonly LibItem[] }>()
defineEmits<{ toggle: [id: string]; move: [id: string] }>()
const kids = computed(() => props.items.filter((i) => i.parent === props.item.id))
</script>

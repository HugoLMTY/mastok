<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MDrag, vDragSource, vDropTarget, type MDragEvent } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const boxes = [{ id: 'a', max: 5 }, { id: 'b', max: 2 }, { id: 'c', max: 0 }]
const count = ref<Record<string, number>>({ a: 0, b: 0, c: 0 })
// A full box refuses: it is greyed for the length of the drag.
const accept = (_: unknown, box: { id: string; max: number }) => count.value[box.id]! < box.max
const drop = (e: MDragEvent) => count.value[(e.target as { id: string }).id]!++
</script>

<template>
  <MDrag class="demo" :accept="accept" @drop="drop">
    <span v-drag-source="'token'" class="token">{{ tr('Drag me', 'Glissez-moi') }}</span>
    <div class="boxes">
      <div v-for="b in boxes" :key="b.id" v-drop-target="b" class="box">
        <b>{{ count[b.id] }} / {{ b.max }}</b>
        <small>{{ b.max ? tr('places', 'places') : tr('closed', 'fermée') }}</small>
      </div>
    </div>
  </MDrag>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; align-items: center; gap: 24px; width: 100%; min-height: 200px; color: var(--foreground); }
.token { padding: 12px 18px; border-radius: 22px; background: var(--primary); color: var(--primary-foreground); cursor: grab; }
.boxes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; }
.box { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 96px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); }
.box small { color: var(--muted-foreground); }
</style>

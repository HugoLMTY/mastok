<script setup lang="ts">
import { computed, ref } from 'vue'
import { Folder } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MMoveSheet, type MoveDestination } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)

const folders = computed<MoveDestination[]>(() => [
  { id: 'root', label: tr('Library', 'Bibliothèque'), depth: 0, icon: Folder },
  { id: 'maps', label: tr('Maps', 'Cartes'), depth: 1, icon: Folder },
  { id: 'old', label: tr('Old maps', 'Anciennes cartes'), depth: 2, icon: Folder },
  { id: 'rules', label: tr('Rules', 'Règles'), depth: 1, icon: Folder },
  { id: 'locked', label: tr('Archive (read only)', 'Archive (lecture seule)'), depth: 1, icon: Folder },
])
const open = ref(false)
const where = ref('root')
// The same `(source, target)` rule you would give MDrag.
const accept = (_source: unknown, target: string) => target !== 'locked'
</script>

<template>
  <div class="demo">
    <p class="file">
      <span>{{ tr('Harbour.pdf, in', 'Port.pdf, dans') }} <b>{{ folders.find((f) => f.id === where)?.label }}</b></span>
      <button type="button" @click="open = true">{{ tr('Move to…', 'Déplacer…') }}</button>
    </p>
    <MMoveSheet v-model:open="open" :destinations="folders" :accept="accept" :current="where"
      :item="tr('Harbour.pdf', 'Port.pdf')" @move="(d) => (where = d.id)" />
  </div>
</template>

<style scoped>
.demo { width: 100%; min-height: 80px; color: var(--foreground); }
.file { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin: 0; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--card); font-size: 14px; }
button { height: 36px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--primary); color: var(--primary-foreground); font: inherit; cursor: pointer; }
</style>

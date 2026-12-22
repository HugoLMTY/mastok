<!--
  `?drag=1`: mastok/drag over a library of nested folders and cards. Drag a card or a folder onto a folder (or onto the empty
  space of the library: the root); hold over a closed folder to open it; the "Déplacer…" buttons are the way without dragging.
-->
<template>
  <main class="dd">
    <h1 class="dd__title">Bibliothèque</h1>
    <p class="dd__hint" aria-live="polite">{{ status }}</p>
    <MDrag
      class="dd__lib"
      :accept="accept"
      :hold-ms="holdMs"
      @drop="onDrop"
      @open="onOpen"
      @cancel="onCancel"
    >
      <div v-drop-target="{ id: ROOT }" class="dd__root" v-bind="{ 'data-id': 'root' }">
        <MFlipGroup tag="ul" class="dd__list">
          <DragNode v-for="i in top" :key="i.id" :item="i" :items="items" @toggle="toggle" @move="askMove" />
        </MFlipGroup>
      </div>
    </MDrag>
    <MMoveSheet
      v-model:open="sheetOpen"
      :destinations="dests"
      :source="{ id: moving }"
      :accept="accept"
      :item="movingName"
      :current="movingParent"
      @move="(d) => move(moving, d.id)"
    />
  </main>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { MDrag, MFlipGroup, MMoveSheet, vDropTarget } from 'mastok/drag'
import type { MDragEvent } from 'mastok/drag'
import DragNode from './DragNode.vue'
import { ROOT, SEED, canMove, destinations, subtree, type LibItem } from './drag-model'

const items = ref<LibItem[]>(structuredClone(SEED))
const status = ref('Glisse une carte sur un dossier, ou utilise « Déplacer… ».')
const query = new URLSearchParams(location.search)
const holdMs = Number(query.get('hold') ?? 400)

const top = computed(() => items.value.filter((i) => i.parent === null))
const nameOf = (id: string) => (id === ROOT ? 'Bibliothèque' : (items.value.find((i) => i.id === id)?.name ?? id))

// The same rule for the pointer and for the sheet.
const accept = (src: { id: string }, dst: { id: string }) => canMove(items.value, src.id, dst.id)

function move(id: string, to: string) {
  const it = items.value.find((i) => i.id === id)
  if (!it || !canMove(items.value, id, to)) return
  it.parent = to === ROOT ? null : to
  if (to !== ROOT) {
    const f = items.value.find((i) => i.id === to)
    if (f) f.open = true
  }
  status.value = `${it.name} → ${nameOf(to)}`
}
const onDrop = (e: MDragEvent) => move((e.source as { id: string }).id, (e.target as { id: string }).id)
const onOpen = (e: MDragEvent) => {
  const f = items.value.find((i) => i.id === (e.target as { id: string }).id)
  if (f) f.open = true
}
const onCancel = (e: MDragEvent) => (status.value = `Annulé (${e.reason})`)
const toggle = (id: string) => {
  const f = items.value.find((i) => i.id === id)
  if (f) f.open = !f.open
}

const sheetOpen = ref(false)
const moving = ref('')
const movingName = computed(() => (moving.value ? nameOf(moving.value) : undefined))
const movingParent = computed(() => items.value.find((i) => i.id === moving.value)?.parent ?? ROOT)
// Each destination carries the payload its `v-drop-target` binds, so `accept` is the very function the pointer uses.
const dests = computed(() =>
  destinations(items.value)
    .filter((d) => !moving.value || !subtree(items.value, moving.value).has(d.id))
    .map((d) => ({ ...d, payload: { id: d.id } })),
)
const askMove = (id: string) => {
  moving.value = id
  sheetOpen.value = true
}
</script>

<style>
.dd { max-width: 520px; margin: 0 auto; padding: 24px 16px 80px; height: 100%; overflow: auto; }
.dd__title { margin: 0 0 4px; font-size: 20px; }
.dd__hint { margin: 0 0 12px; color: var(--muted-foreground); font-size: 13px; min-height: 18px; }
.dd__lib { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--card); }
.dd__root { min-height: 120px; border-radius: 8px; padding: 2px; }
.dd__list, .dn__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dn__list { padding-left: 22px; padding-top: 6px; }
.dn { border-radius: 10px; }
.dn__row { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 8px; border-radius: 10px; background: var(--muted); cursor: grab; touch-action: pan-y; }
.dn__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dn__count { font-size: 12px; color: var(--muted-foreground); }
.dn__chev, .dn__move { appearance: none; border: 0; background: transparent; color: inherit; cursor: pointer; font: inherit; border-radius: 6px; min-height: 32px; }
.dn__chev { width: 28px; transition: transform 200ms ease; }
.dn__chev.is-open { transform: rotate(90deg); }
.dn__move { font-size: 12px; padding: 0 8px; color: var(--muted-foreground); }
.dn__move:hover { background: color-mix(in srgb, var(--foreground) 10%, transparent); }
.dn__reveal { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 300ms var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)), opacity 200ms ease; }
.dn__reveal.is-open { grid-template-rows: 1fr; opacity: 1; }
.dn__reveal-in { min-height: 0; overflow: hidden; }
@media (prefers-reduced-motion: reduce) { .dn__reveal, .dn__chev { transition: none; } }
</style>

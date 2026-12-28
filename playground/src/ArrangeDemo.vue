<template>
  <div ref="host" :data-compact="density === 'compact' ? '' : undefined" class="ar" :class="{ 'ar--marks': marks, 'ml-break-grow': grow }">
    <!-- A fake view behind, so the glass shows. -->
    <svg class="ar__bg" width="100%" height="100%" aria-hidden="true">
      <rect x="20%" y="24%" width="26%" height="36%" rx="18" fill="var(--chart-5)" opacity=".6" />
      <rect x="52%" y="34%" width="22%" height="40%" rx="18" fill="var(--chart-4)" opacity=".6" />
      <circle cx="78%" cy="28%" r="8%" fill="var(--chart-3)" opacity=".6" />
    </svg>
    <p class="ar__note" data-note>{{ note }}</p>

    <template v-if="layout && arrangements">
      <MLayout :layout="layout" :icons="icons" :density="density" arrange />
      <MContextMenu :layout="layout" :icons="icons" :density="density" pin />
      <MLayoutArrangements class="ar__arrangements" :arrangements="arrangements" :layout="layout" :density="density" />
      <div v-if="marks" class="ar__marks">
        <MLayoutMark mark="separator" :layout="layout" />
        <MLayoutMark mark="spacer" :layout="layout" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createCommands } from 'gesture-os'
import { createArrangements, createLayout, type Arrangements, type Layout } from 'gesture-os/layout'
import type { MastokDensity } from 'mastok'
import { MContextMenu, MLayout, MLayoutArrangements, MLayoutMark, pascalCase } from 'mastok/layout'

const query = new URLSearchParams(location.search)
const dark = query.get('theme') !== 'light'
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark)
  document.body.classList.toggle('body--light', !dark)
})

/** `&marks=1`: separators and spacers. The left rail starts like the look they give back; `&grow=1`: breaks stretch. */
const marks = query.has('marks')
const grow = query.has('grow')
const act = (label: string, icon: string, extra: object = {}) => ({ type: 'action', label, icon, ...extra })
const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['file', 'edit', 'view'] },
    // The dock first: `pin` takes the first zone that accepts the item.
    bottom: { kind: 'dock', accepts: true, items: ['move', 'fit'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: [] },
    right: { kind: 'rail', side: 'right', items: ['add', 'measure'] },
  },
  items: {
    file: { type: 'menu', label: 'Fichier', items: ['new', 'open', '|', 'exportAs'] },
    edit: { type: 'menu', label: 'Édition', items: ['undo', 'redo', '|', 'duplicate', 'mirror'] },
    view: { type: 'menu', label: 'Affichage', items: ['fit', 'xray', 'grid'] },
    new: act('Nouveau projet', 'file-plus', { short: 'Nouveau', key: 'Mod+N' }),
    open: act('Ouvrir…', 'folder-open', { short: 'Ouvrir' }),
    exportAs: { type: 'menu', label: 'Exporter', icon: 'download', items: ['png', 'pdf'] },
    png: act('Image PNG', 'image', { short: 'PNG' }),
    pdf: act('Document PDF', 'file-text', { short: 'PDF' }),
    undo: act('Annuler', 'undo-2', { key: 'Mod+Z' }),
    redo: act('Rétablir', 'redo-2', { key: 'Shift+Mod+Z' }),
    duplicate: act('Dupliquer', 'copy', { key: 'Mod+D' }),
    mirror: act('Symétrie', 'flip-horizontal-2'),
    xray: { type: 'toggle', label: 'Rayons X', icon: 'scan-line', active: 'xray' },
    grid: { type: 'toggle', label: 'Grille', icon: 'grid-3x3', active: 'grid' },
    add: { type: 'menu', icon: 'plus', label: 'Ajouter une pièce', short: 'Ajouter', items: ['cube', 'ball'] },
    cube: act('Cube', 'box'),
    ball: act('Sphère', 'circle'),
    measure: act('Mesurer une distance', 'ruler', { short: 'Mesurer' }),
    move: act('Déplacer les pièces', 'move', { short: 'Déplacer' }),
    fit: act('Cadrer la vue', 'focus', { short: 'Cadrer' }),
  },
  menus: { '*': { label: 'Vue', items: ['fit', 'duplicate', 'cube'] } },
  arrangements: {
    ...(marks ? { cut: { label: 'En capsules', zones: { left: ['cube', '~', 'ball', 'xray'], bottom: ['move', '|', 'fit', '~', 'duplicate'] } } } : {}),
    modelling: { label: 'Modélisation', zones: { left: ['cube', 'ball'], bottom: ['move', 'duplicate', 'mirror', 'fit'] } },
    review: { label: 'Relecture', zones: { left: ['xray', 'grid'], bottom: ['fit', 'png'] } },
  },
}

if (marks) {
  spec.zones.left = { kind: 'rail', side: 'left', accepts: true, items: ['undoTile', '|', 'redoTile', '~', 'biblio', '|', 'details', '|', 'circuit', '~', 'frame', '|', 'photo'] } as never
  spec.zones.bottom = { kind: 'dock', accepts: true, items: ['move', 'fit', 'duplicate', 'mirror'] } as never
  Object.assign(spec.items, {
    undoTile: act('Annuler', 'undo-2', { compact: true }),
    redoTile: act('Rétablir', 'redo-2', { compact: true }),
    biblio: { type: 'toggle', label: 'Bibliothèque', short: 'Biblio', icon: 'library', active: 'biblio' },
    details: { type: 'toggle', label: 'Détails', icon: 'info', active: 'details' },
    circuit: { type: 'toggle', label: 'Circuit', icon: 'shield-check', active: 'circuit' },
    frame: act('Recentrer', 'focus', { compact: true }),
    photo: act('Photo', 'camera', { compact: true }),
  })
}
const LAYOUT_KEY = marks ? 'mastok-marks-layout' : 'mastok-arrange-layout'
const NAMES_KEY = marks ? 'mastok-marks-names' : 'mastok-arrange-names'
const read = (key: string) => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

const host = ref<HTMLElement | null>(null)
const layout = shallowRef<Layout>()
const arrangements = shallowRef<Arrangements>()
const density = ref<MastokDensity>(query.get('density') === 'compact' ? 'compact' : 'comfortable')
const note = ref('')
const icons = (name: string) => (lucide as unknown as Record<string, unknown>)[pascalCase(name)] as never
const stops: (() => void)[] = []

onMounted(() => {
  // A tile and a menu row run the command of their item: the note says which one ran.
  const commands = createCommands()
  for (const [id, item] of Object.entries(spec.items)) if (item.type === 'action') commands.command(id, () => { note.value = id })
  const made = createLayout(host.value!, spec, { commands, state: () => ({ xray: false, grid: false, biblio: true, details: false, circuit: true }) })
  const saved = read(LAYOUT_KEY)
  if (saved) made.restore(saved)
  const named = createArrangements(made, { initial: read(NAMES_KEY) ?? undefined })
  stops.push(made.subscribe(() => localStorage.setItem(LAYOUT_KEY, JSON.stringify(made.snapshot()))))
  stops.push(named.subscribe(() => localStorage.setItem(NAMES_KEY, JSON.stringify(named.toJSON()))))
  layout.value = made
  arrangements.value = named
  ;(window as unknown as Record<string, unknown>).__arrange = { layout: made, arrangements: named }
})
onBeforeUnmount(() => {
  stops.forEach((stop) => stop())
  layout.value?.destroy()
})
</script>

<style scoped>
.ar {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--foreground);
  background: var(--background);
}
.ar__bg { position: absolute; inset: 0; }
.ar__note { position: absolute; left: 90px; bottom: 16px; margin: 0; color: var(--muted-foreground); }
.ar--marks :deep(.ml-rail) { --ml-rail-h: 52px; --ml-rail-h-compact: 52px; }
.ar--marks[data-compact] :deep(.ml-rail) { --ml-rail-h: 44px; --ml-rail-h-compact: 44px; --ml-rail-w: 44px; }
.ar__marks { position: absolute; z-index: 20; bottom: 90px; right: 16px; display: flex; gap: 6px; }
.ar__arrangements { position: absolute; z-index: 20; top: 4px; right: 12px; }
</style>

<template>
  <div ref="host" class="mb" @contextmenu.prevent="onContext">
    <!-- A fake view behind, so the glass shows. -->
    <svg class="mb__bg" width="100%" height="100%" aria-hidden="true">
      <rect x="18%" y="24%" width="26%" height="36%" rx="18" fill="var(--chart-5)" opacity=".6" />
      <rect x="50%" y="34%" width="22%" height="40%" rx="18" fill="var(--chart-4)" opacity=".6" />
      <circle cx="78%" cy="28%" r="8%" fill="var(--chart-3)" opacity=".6" />
    </svg>
    <p class="mb__note" data-note>{{ note }}</p>
    <button type="button" class="mb__density" data-density :aria-pressed="density === 'compact'" @click="density = density === 'compact' ? 'comfortable' : 'compact'">
      {{ density === 'compact' ? 'Compact' : 'Confortable' }}
    </button>

    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" :density="density" />
      <MContextMenu :layout="layout" :icons="icons" :density="density">
        <template #row-end="{ item }">
          <button
            v-if="item && item.type === 'action'"
            type="button"
            class="mb__pin"
            :data-pin="item.id"
            :data-keep="pinned.has(item.id) || undefined"
            :aria-pressed="pinned.has(item.id)"
            :aria-label="`Épingler ${item.label}`"
            @click="togglePin(item.id)"
          ><Pin :size="14" /></button>
        </template>
      </MContextMenu>
      <MFloat id="mb-info" title="Pièce" :density="density" :width="220" :default-position="{ anchor: 'top-left', x: 16, y: 120 }">
        <p class="mb__text">Plaque 80 × 40 mm</p>
      </MFloat>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, shallowRef, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { Pin } from '@lucide/vue'
import { createLayout, type Layout } from 'gesture-os/layout'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat, type MastokDensity } from 'mastok'
import { MContextMenu, MLayout, pascalCase } from 'mastok/layout'

const query = new URLSearchParams(location.search)
const dark = query.get('theme') !== 'light'
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark)
  document.body.classList.toggle('body--light', !dark)
})

const act = (label: string, extra: object = {}) => ({ type: 'action', label, ...extra })
const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['file', 'edit', 'view'] },
    side: { kind: 'rail', side: 'right', items: ['add', 'measure'] },
    bottom: { kind: 'dock', items: ['move', 'shape', 'fit'] },
  },
  items: {
    file: { type: 'menu', label: 'Fichier', items: ['new', 'open', '|', 'exportAs', '|', 'close'] },
    edit: { type: 'menu', label: 'Édition', items: ['undo', 'redo', '|', 'duplicate'] },
    view: { type: 'menu', label: 'Affichage', items: ['fit', 'xray'] },
    new: act('Nouveau projet', { icon: 'file-plus', key: 'Mod+N' }),
    open: act('Ouvrir…', { icon: 'folder-open', key: 'Mod+O' }),
    exportAs: { type: 'menu', label: 'Exporter', icon: 'download', items: ['png', 'pdf'] },
    png: act('Image PNG'),
    pdf: act('Document PDF'),
    close: act('Fermer'),
    undo: act('Annuler', { icon: 'undo-2', key: 'Mod+Z' }),
    redo: act('Rétablir', { icon: 'redo-2', key: 'Shift+Mod+Z' }),
    duplicate: act('Dupliquer', { icon: 'copy', key: 'Mod+D' }),
    xray: { type: 'toggle', label: 'Rayons X', icon: 'scan-line', active: 'xray' },
    add: { type: 'menu', icon: 'plus', label: 'Ajouter une pièce', short: 'Ajouter', items: ['cube', 'ball'] },
    cube: act('Cube', { icon: 'box' }),
    ball: act('Sphère', { icon: 'circle' }),
    measure: act('Mesurer une distance', { icon: 'ruler', short: 'Mesurer' }),
    move: act('Déplacer les pièces', { icon: 'move', short: 'Déplacer' }),
    shape: { type: 'menu', icon: 'shapes', label: 'Choisir une forme', short: 'Forme', items: ['cube', 'ball'] },
    fit: act('Cadrer la vue', { icon: 'focus', short: 'Cadrer' }),
  },
  menus: { '*': { label: 'Vue', items: ['fit', 'duplicate'] } },
}

const host = ref<HTMLElement | null>(null)
const layout = shallowRef<Layout>()
const density = ref<MastokDensity>(query.get('density') === 'compact' ? 'compact' : 'comfortable')
const note = ref('')
const pinned = reactive(new Set<string>(['open']))
const panels = providePanels({ autosave: false, escape: false })
const icons = (name: string) => (lucide as unknown as Record<string, unknown>)[pascalCase(name)] as never

function togglePin(id: string) {
  if (!pinned.delete(id)) pinned.add(id)
}
function onContext(e: MouseEvent) {
  layout.value?.menu.open({ at: { x: e.clientX, y: e.clientY }, source: 'mouse', native: e })
}

onMounted(() => {
  panels.setHost(host.value!)
  const made = createLayout(host.value!, spec, { panels, state: () => ({ xray: false }) })
  // `false`: the layout goes on (a menu button still opens its menu).
  made.on('*:tap', ({ item }) => { note.value = item; return false })
  layout.value = made
  ;(window as unknown as Record<string, unknown>).__menubar = made
})
onBeforeUnmount(() => layout.value?.destroy())
</script>

<style scoped>
.mb {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--foreground);
  background: var(--background);
}
.mb__bg { position: absolute; inset: 0; }
.mb__note { position: absolute; left: 16px; bottom: 16px; margin: 0; color: var(--muted-foreground); }
.mb__density {
  position: absolute;
  z-index: 5;
  top: 72px;
  left: 16px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
  font: inherit;
  cursor: pointer;
}
.mb__pin {
  display: grid;
  place-items: center;
  width: 24px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
}
.mb__pin[aria-pressed='true'] { color: var(--foreground); background: var(--muted); }
.mb__text { margin: 0; font-size: 13px; }
</style>

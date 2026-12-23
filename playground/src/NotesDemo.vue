<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__me">{{ side === 'left' ? 'Écran de gauche' : 'Écran de droite' }}</span>
      <button v-for="p in PAGES" :key="p.id" type="button" class="demo__btn demo__page" :aria-pressed="page === p.id" :data-page="p.id" @click="page = p.id">{{ p.name }}</button>
      <span class="demo__gap" />
      <MHandoffBar :handoff="handoff" :notes="notes" :spatial="spatial" @note="(n) => layer?.focus(n.id)" />
      <a class="demo__btn" :href="`?notes=1&side=${other}${dark ? '' : '&light'}`" target="_blank" rel="noopener">Ouvrir l’autre écran</a>
    </header>
    <main class="demo__page-body" :class="`demo__page-body--${page}`">
      <h1>{{ PAGES.find((p) => p.id === page)!.name }}</h1>
      <p>{{ targets.length ? 'Relié à l’autre écran.' : 'Ouvrez l’autre onglet.' }} Une note épinglée ne se voit que sur sa page.</p>
    </main>
    <MNotes ref="layer" :notes="notes" :page="page" :handoff="handoff" :spatial="spatial" />
    <MHandoffSpatial :handoff="handoff" :spatial="spatial" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watchEffect } from 'vue'
import { broadcastTransport, createHandoff, createHandoffSpatial, createNotes } from 'gesture-os/handoff'
import { MHandoffBar, MHandoffSpatial } from 'mastok/handoff'
import { MNotes, notePreview, notesLocalStore } from 'mastok/notes'

// `?notes=1&side=left|right`: two tabs side by side, real notes over a BroadcastChannel. Send one from its menu, or drag it to the edge that
// faces the other tab; answer it there; pin one to a page.
const query = new URLSearchParams(location.search)
const side = query.get('side') === 'right' ? 'right' : 'left'
const other = side === 'left' ? 'right' : 'left'
const dark = ref(!query.has('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const PAGES = [{ id: 'home', name: 'Accueil' }, { id: 'kitchen', name: 'Cuisine' }] as const
const page = ref<string>('home')

const transport = broadcastTransport({ name: side === 'left' ? 'Écran gauche' : 'Écran droit' })
const handoff = createHandoff({ transport })
const spatial = createHandoffSpatial({ handoff, transport, device: side, size: () => ({ width: innerWidth, height: innerHeight }) })
spatial.place({ x: 0, y: 0, width: 320, height: 200 }, 'left')
spatial.place({ x: 330, y: 0, width: 320, height: 200 }, 'right')
const store = notesLocalStore({ key: `notes-demo.${side}` })
const notes = createNotes({ handoff, store, preview: (note) => notePreview(note) })
void store.adopt(notes)
const targets = shallowRef(handoff.targets(notes.view))
const offTargets = handoff.on('targets', () => (targets.value = handoff.targets(notes.view)))
const layer = useTemplateRef<InstanceType<typeof MNotes>>('layer')

onMounted(() => document.body.classList.add('notes-demo'))
onBeforeUnmount(() => {
  document.body.classList.remove('notes-demo')
  offTargets()
  notes.destroy()
  store.destroy()
  spatial.destroy()
  handoff.destroy()
})
;(window as unknown as { __notes: unknown }).__notes = { notes, handoff, spatial }
</script>

<style scoped>
.demo { position: relative; display: flex; flex-direction: column; height: 100dvh; overflow: hidden; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 120px 8px 12px; border-bottom: 1px solid var(--border); }
.demo__gap { flex: 1; }
/* the edges of the screen, over the whole page */
.demo :deep(.mh-sp) { position: absolute; inset: 0; pointer-events: none; }
.demo__btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; text-decoration: none; cursor: pointer; }
.demo__btn[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); }
.demo__me { padding: 4px 12px; border: 1px solid var(--border); border-radius: 16px; corner-shape: round; font-size: 13px; font-weight: 600; }
.demo__page-body { flex: 1; padding: 24px; }
.demo__page-body--home { background: color-mix(in srgb, var(--chart-5) 10%, var(--background)); }
.demo__page-body--kitchen { background: color-mix(in srgb, var(--chart-2) 12%, var(--background)); }
</style>
<style>
body.notes-demo .lang { left: auto; right: 12px; transform: none; }
</style>

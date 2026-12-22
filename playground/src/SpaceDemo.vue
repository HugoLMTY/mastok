<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/space · {{ homeMode ? 'la page libre dans un MHome, à côté d’une page de tuiles' : liveMode ? 'la page partagée entre les onglets du navigateur (ouvrez-la deux fois)' : 'une page libre de fenêtres d’applications' }}</span>
      <span v-if="liveMode" class="demo__me" data-live-me>{{ meName }}</span>
      <template v-if="!homeMode">
        <template v-if="!liveMode">
          <button v-for="id in PROFILE_IDS" :key="id" type="button" class="demo__btn" :class="{ 'demo__btn--on': profile === id }" :data-profile="id" @click="setProfile(id)">{{ id }}</button>
          <button type="button" class="demo__btn demo__twelve" @click="twelve">12 fenêtres</button>
        </template>
        <button type="button" class="demo__btn demo__reset" @click="reset">Remettre</button>
        <button type="button" class="demo__btn" :class="{ 'demo__btn--on': bare }" data-bare @click="bare = !bare">Sans cadre</button>
      </template>
      <template v-else>
        <button type="button" class="demo__btn" @click="home!.pages.go('tiles')">Tuiles</button>
        <button type="button" class="demo__btn" @click="home!.pages.go('space')">Espace</button>
      </template>
    </header>

    <div class="room">
      <div class="frame" :class="{ 'frame--home': homeMode }">
        <MSpacePage v-if="!homeMode" :space="space!" :insets="insets" :frame="!bare" :holder="live?.holder" @refused="onRefused" />
        <MHome v-else :home="home!" :apps="apps" :icons="resolveIcon">
          <template #widget="{ tile }"><section class="card">{{ tile.ref }}</section></template>
          <template #page="{ page, active }">
            <MSpacePage v-if="page.kind === 'space'" :space="space!" :active="active" :insets="insets" @refused="onRefused" />
          </template>
        </MHome>
      </div>
    </div>
    <p class="demo__log">{{ log }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createApp, reactive } from 'vue'
import { createApps, type AppContext } from 'gesture-os/apps'
import { createLayout } from 'gesture-os/layout'
import { createHome, type HomeDoc } from 'gesture-os/home'
import { connectSpace, createSpace, resolveSpaceProfile, type SpacePage } from 'gesture-os/space'
import { MHome } from 'mastok/home'
import { pascalCase, provideMLayoutIcons } from 'mastok/layout'
import { broadcastTransport, createPlaces, createPresence, createShared } from 'gesture-os/presence'
import { MSpacePage, useSpaceLive } from 'mastok/space'
import SpaceTools, { type ToolsModel } from './SpaceTools.vue'

const query = new URLSearchParams(location.search)
const homeMode = query.has('home')
/** `&live=1`: the page is shared between the tabs of the browser (gesture-os's `space-live` example, with the components). `&name=A` names the tab. */
const liveMode = query.has('live') && !homeMode
/** `&bare=1` or the button: `frame=false`, the windows carry nothing of their own. */
const bare = ref(query.has('bare'))
const dark = ref(!query.has('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const resolveIcon = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]
provideMLayoutIcons(resolveIcon)

// _ four small applications, drawn by their own `mount`; the sky declares that it draws with WebGL
const small = (id: string, name: string, icon: string, color: string, extra: Record<string, unknown> = {}) => ({
  id, name, icon, color, ...extra,
  mount(el: HTMLElement) {
    const root = document.createElement('div')
    root.style.cssText = `box-sizing:border-box;width:100%;height:100%;padding:12px;display:grid;place-items:center;background:color-mix(in srgb, ${color} 18%, var(--card));color:var(--foreground);font:600 18px sans-serif`
    const out = document.createElement('span')
    const tick = () => (out.textContent = id === 'clock' ? new Date().toLocaleTimeString('fr-FR') : name)
    tick()
    const timer = id === 'clock' ? setInterval(tick, 1000) : 0
    root.appendChild(out)
    el.appendChild(root)
    return { unmount: () => { clearInterval(timer); root.remove() }, thumbnail: () => null }
  },
})
// _ « Outils »: an application drawn with an MLayout whose dock (`place: page`) and column (`place: view`) can leave its window
const TOOLS_LAYOUT = {
  version: 1,
  zones: {
    dock: { kind: 'dock', side: 'bottom', label: 'Outils', place: 'page', items: ['select', 'pencil', 'eraser', 'shapes'] },
    edit: { kind: 'rail', side: 'right', label: 'Édition', place: 'view', items: ['undo', 'redo', '|', 'grid'] },
  },
  items: {
    select: { type: 'tool', icon: 'mouse-pointer-2', label: 'Sélection' },
    pencil: { type: 'tool', icon: 'pencil', label: 'Crayon' },
    eraser: { type: 'tool', icon: 'eraser', label: 'Gomme' },
    shapes: { type: 'tool', icon: 'shapes', label: 'Formes' },
    undo: { type: 'action', icon: 'undo-2', label: 'Annuler' },
    redo: { type: 'action', icon: 'redo-2', label: 'Rétablir' },
    grid: { type: 'toggle', icon: 'grid-3x3', label: 'Grille' },
  },
}
const toolsApp = {
  id: 'tools', name: 'Outils', icon: 'wrench', color: '#2a7ab8',
  mount(el: HTMLElement, ctx: AppContext) {
    const host = document.createElement('div')
    host.style.cssText = 'position:relative;width:100%;height:100%'
    el.appendChild(host)
    const model = reactive<ToolsModel>({ grid: false, edits: 0, redos: 0, layers: { fond: true, trace: true, reperes: false } })
    const layout = createLayout(host, TOOLS_LAYOUT, { place: ctx.place, state: () => ({ grid: model.grid }) })
    // The buttons are the layout's: the same ones whether the zone is in the window or on the page.
    layout.on('undo:tap', () => { model.edits++ })
    layout.on('redo:tap', () => { model.redos++ })
    layout.on('grid:tap', () => { model.grid = !model.grid; layout.refresh() })
    const app = createApp(SpaceTools, { layout, model, icons: resolveIcon, place: ctx.place })
    app.mount(host)
    return { unmount() { app.unmount(); layout.destroy(); host.remove() } }
  },
}

const apps = createApps()
apps.register(toolsApp as never)
apps.register(small('clock', 'Horloge', 'clock', '#0c7f78') as never)
apps.register(small('notes', 'Notes', 'file-text', '#b45309') as never)
apps.register(small('sky', 'Ciel', 'cloud', '#2a7ab8', { gl: true }) as never)
apps.register(small('music', 'Musique', 'music', '#7c3aed') as never)

// The controls (44 px pills, 8 px around) sit in a band of 60 px. Where the layout is automatic (tablet, phone) the band is reserved with `insets`
// and is at the top (the phone's drawer handle takes the bottom); on the free profiles (desktop, wall) nothing is reserved and the controls
// stay at the bottom, so a maximised window keeps its bar. The controls change corner with the profile: the app owns the page.
const BAND = 60
const win = (id: string, app: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({ id, kind: 'window' as const, app, width: 320, height: 220, at: { to: 'page' as const, corner: 'top-left' as const, x, y }, ...extra })
const ctl = (id: string, name: string, corner: 'bottom-left' | 'bottom-right', x = 8, y = 8) => ({ id, kind: 'control' as const, control: name, width: null, height: null, at: { to: 'view' as const, corner, x, y } })
const START: SpacePage = {
  v: 1,
  elements: [win('a', 'clock', 24, 24), win('b', 'notes', 380, 24), win('c', 'sky', 24, 270), win('d', 'music', 380, 270), win('e', 'tools', 716, 24, { width: 340, height: 400 }), ctl('k-windows', 'windows', 'bottom-left'), ctl('k-add', 'add', 'bottom-left', 160), ctl('k-layout', 'layout', 'bottom-right')] as never,
}
/** The page with its controls at the top (a band) or at the bottom. */
function withControls(page: SpacePage, top: boolean): SpacePage {
  const side = top ? 'top' : 'bottom'
  return { ...page, elements: page.elements.map((e) => (e.kind === 'control' && e.at.to === 'view' ? { ...e, at: { ...e.at, corner: `${side}-${e.at.corner.endsWith('left') ? 'left' : 'right'}` } } : e)) as never }
}

// The four stock profiles.
const PROFILES = Object.fromEntries((['desktop', 'tablet', 'phone', 'wall'] as const).map((id) => [id, resolveSpaceProfile(id)])) as Record<'desktop' | 'tablet' | 'phone' | 'wall', ReturnType<typeof resolveSpaceProfile>>
const PROFILE_IDS = ['desktop', 'tablet', 'phone', 'wall'] as const
const profile = ref<(typeof PROFILE_IDS)[number]>('desktop')
const bandOn = (id: (typeof PROFILE_IDS)[number]) => PROFILES[id].windows !== 'free'
const insets = computed(() => (bandOn(profile.value) ? { top: BAND } : undefined))
const log = ref('')
const onRefused = (e: unknown) => (log.value = `refused ${JSON.stringify(e)}`)

// The page lives in memory: the controller proposes, this applies (controlled, like the home).
// _ `&live=1`: who is here (a BroadcastChannel between the tabs), the canvas that shows the page, and the replicated document that holds it
const meName = query.get('name') ?? `Onglet ${Math.random().toString(36).slice(2, 5)}`
const presence = liveMode ? createPresence({ transport: broadcastTransport({ name: meName }), session: 'mastok-space-live' }) : null
const canvas = presence ? createPlaces({ presence }).canvas('page', { shown: true }) : null
const shared = presence ? createShared({ presence, name: 'mastok-space-live-page' }) : null
const space = createSpace({ page: (shared?.get('page') as SpacePage | undefined) ?? START, profile: PROFILES.desktop, view: { width: 1000, height: 700 }, apps })
// The grabs of this tab go to the others, and what they hold comes back as `space.hold`; the holder's name and colour are its presence's.
const live = liveMode ? useSpaceLive(space, canvas, presence) : null
let home: ReturnType<typeof createHome> | null = null
let off = () => {}
if (homeMode) {
  const doc: HomeDoc = {
    v: 1,
    pages: [
      { id: 'tiles', name: 'Tuiles', icon: 'layout-grid', kind: 'grid', tiles: [{ id: 'w1', type: 'widget', ref: 'Heure', col: 0, row: 0, width: 3, height: 3 }, { id: 'w2', type: 'widget', ref: 'Météo', col: 3, row: 0, width: 3, height: 3 }] },
      { id: 'space', name: 'Espace', icon: 'app-window', kind: 'space', data: START, tiles: [] },
    ],
  }
  home = createHome({ rules: { limits: { columns: 6, rows: 12 }, kinds: { space: {} } }, apps, doc, pages: { current: query.get('page') === 'space' ? 'space' : 'tiles' } })
  home.on('commit', (e) => home!.setDoc(e.doc))
  off = connectSpace(space, home, 'space')
} else if (shared) {
  // The page stays controlled: the space proposes, the document is written, every tab (this one too) applies what the document says.
  space.on('commit', (e) => { if (!shared.set('page', e.page)) space.setPage(space.page) })
  shared.on('change', ({ changes }) => {
    for (const c of changes) if (c.key === 'page' && c.value !== undefined) space.setPage(c.value as SpacePage)
  })
  // The first tab writes the page once the others have answered (or nobody is there); the others take it.
  shared.on('synced', () => { if (shared.get('page') === undefined) shared.set('page', START) })
} else {
  space.on('commit', (e) => space.setPage(e.page))
}
function setProfile(id: (typeof PROFILE_IDS)[number]) {
  profile.value = id
  space.setProfile(PROFILES[id])
  space.setPage(withControls(space.page, bandOn(id)))
}
function twelve() {
  const names = ['clock', 'notes', 'sky', 'music']
  const els = Array.from({ length: 12 }, (_, i) => win(`w${i}`, names[i % 4]!, 24 + (i % 4) * 252, 24 + Math.floor(i / 4) * 188, { width: 220, height: 160 }))
  space.setPage({ v: 1, elements: [...els, ...START.elements.filter((e) => e.kind === 'control')] } as never)
  profile.value = 'desktop'
  space.setProfile(resolveSpaceProfile('desktop', { animated: 4, mounted: 8 }))
}
function reset() {
  const page = withControls(START, bandOn(profile.value))
  if (shared) shared.set('page', page)
  else space.setPage(page)
}
// Escape cancels the grab in progress (the library reads no key): the other tabs get the window back.
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') space.cancel() }
if (liveMode) addEventListener('keydown', onKey)
onBeforeUnmount(() => removeEventListener('keydown', onKey))
// The FR / EN switch is fixed at the top centre of every demo: here it goes to the top right, in the room the toolbar leaves for it.
onMounted(() => document.body.classList.add('space-demo'))
onBeforeUnmount(() => document.body.classList.remove('space-demo'))
onBeforeUnmount(() => { off(); home?.destroy(); space.destroy(); apps.destroy() })
;(window as unknown as { __space: unknown }).__space = { space, apps, home }
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 120px 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 200px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--muted-foreground); }
@media (max-width: 600px) { .demo__title { display: none; } .demo__btn { padding: 0 10px; } }
.demo__btn { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.demo__btn--on { background: var(--primary); color: var(--primary-foreground); }
.demo__me { padding: 4px 12px; border: 1px solid var(--border); border-radius: 16px; corner-shape: round; font-size: 13px; font-weight: 600; }
.demo__log { margin: 0; padding: 4px 12px; font-size: 12px; color: var(--muted-foreground); min-height: 20px; }
.room { position: relative; flex: 1; min-height: 0; padding: 8px; }
.frame { position: relative; width: 100%; height: 100%; overflow: hidden; border: 1px solid var(--border); border-radius: 16px; corner-shape: squircle; background: var(--background); }
.card { display: grid; place-items: center; width: 100%; height: 100%; border: 1px solid var(--border); border-radius: 18px; background: var(--card); }
</style>
<style>
body.space-demo .lang { left: auto; right: 12px; transform: none; }
</style>

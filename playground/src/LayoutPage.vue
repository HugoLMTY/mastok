<template>
  <div ref="host" class="stage" :class="{ 'stage--light': !dark }" @contextmenu.prevent="onContext">
    <!-- A busy background so the glass blur shows: a fake 3D view. -->
    <svg class="stage__bg" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id="lgrid" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M56 0H0V56" fill="none" stroke="currentColor" stroke-opacity=".3" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#lgrid)" />
      <g stroke-width="0" opacity=".75">
        <rect x="14%" y="22%" width="26%" height="36%" rx="18" :fill="pieceColor" data-gos-target="piece" data-gos-id="p1" />
        <rect x="46%" y="30%" width="22%" height="46%" rx="18" fill="var(--chart-4)" data-gos-target="bench" data-gos-id="b1" />
        <rect x="30%" y="58%" width="30%" height="22%" rx="18" fill="var(--chart-2)" />
        <circle cx="76%" cy="24%" r="9%" fill="var(--chart-3)" />
        <circle cx="12%" cy="78%" r="7%" fill="var(--chart-1)" />
      </g>
    </svg>

    <!-- The app's own controls (a top bar): the windows keep clear of it. -->
    <div class="demo" role="toolbar" aria-label="Démo">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__sep" />
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': mode === 'vue3d' }" @click="setMode('vue3d')">vue3d</button>
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': mode === 'banc' }" @click="setMode('banc')">banc</button>
      <span class="demo__sep" />
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': app.canUndo }" @click="app.canUndo = !app.canUndo">annuler</button>
      <button type="button" class="demo__btn" @click="app.pickedCount = app.pickedCount ? 0 : 3">badge</button>
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': app.explodeSet }" @click="app.explodeSet = !app.explodeSet">modifié</button>
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': app.xray }" @click="app.xray = !app.xray">rayons X</button>
      <button type="button" class="demo__btn" id="demo-more" @click="app.rows = Number(app.rows) + 3">+ lignes</button>
      <button type="button" class="demo__btn" id="demo-less" @click="app.rows = Math.max(1, Number(app.rows) - 3)">− lignes</button>
      <span class="demo__sep" />
      <!-- A band of the app's own over the view (not a zone): the rail gives it room and, with `?fit=1`, drops its last tiles. -->
      <button type="button" class="demo__btn" :class="{ 'demo__btn--on': band }" @click="band = !band">bande</button>
      <span class="demo__sep" />
      <button type="button" class="demo__btn" @click="nav('focusStart')">focusStart</button>
      <button type="button" class="demo__btn" @click="nav('next')">next</button>
      <button type="button" class="demo__btn" @click="nav('nextZone')">nextZone</button>
      <button type="button" class="demo__btn" @click="nav('activate')">activate</button>
      <button type="button" class="demo__btn" @click="nav('exit')">exit</button>
      <span class="demo__note">{{ note }}</span>
    </div>

    <template v-if="teardown">
      <MLayout :layout="teardown" :icons="resolveIcon" :rail-top="56" @insets="onInsets" :panel-defaults="{ size: 'md' }" :panel-props="{ layers: { width: 300, heightMode: 'max', scrollable: true, defaultPosition: { anchor: 'top-left', x: 8, y: 60 } }, details: { width: 280 }, fit: { width: 260 } }" :texts="{ collapseLabel: 'Replier les fenêtres', expandLabel: 'Déplier les fenêtres' }">
        <template #strip-strip="{ owner }">
          <template v-if="owner === 'views'">
            <button v-for="v in ['3/4', 'Face', 'Dessous']" :key="v" type="button" class="pill">{{ v }}</button>
            <button type="button" class="pill"><Focus :size="16" /> Recadrer</button>
          </template>
          <template v-else-if="owner === 'explode'">
            <button v-for="a in ['X', 'Y']" :key="a" type="button" class="pill pill--on" aria-pressed="true">{{ a }}</button>
            <input type="range" class="range" min="0" max="100" value="45" aria-label="Éclaté" />
          </template>
          <template v-else>
            <span class="strip-label">Surfaces</span>
            <button type="button" class="pill"><Plus :size="16" /> Sol</button>
            <button type="button" class="pill"><Plus :size="16" /> Mur</button>
          </template>
        </template>
        <!-- `?header=1`: the layers sheet brings its own header row (a title with a count, a close button), which is part of the header stop. -->
        <template v-if="ownHeader" #sheet-header-layers="{ titleId, close, detent, setDetent }">
          <div class="own-head">
            <div class="own-head__text">
              <b :id="titleId" class="own-head__title">Calques ({{ app.rows }})</b>
              <span class="own-head__sub">Sol, murs, fils</span>
            </div>
            <button type="button" class="pill own-head__btn" @click="setDetent(detent === 0 ? 1 : 0)">{{ detent === 0 ? 'Agrandir' : 'Réduire' }}</button>
            <button type="button" class="pill own-head__btn" aria-label="Fermer" @click="close"><X :size="16" /></button>
          </div>
        </template>
        <template #panel-layers>
          <ul class="list">
            <li v-for="n in app.rows" :key="n" class="row"><span>Calque {{ n }}</span><Eye :size="16" /></li>
          </ul>
        </template>
        <template #panel-details>
          <p class="note">Carte Arduino Nano. 18 × 43 mm. 3,3 V.</p>
          <p class="note">Broches : 22. Fils : 4.</p>
        </template>
        <template #panel-fit>
          <label class="row"><span>Marge</span><input type="range" class="range" min="0" max="10" value="3" /></label>
        </template>
      </MLayout>
    </template>

    <!-- The context menu of the `vue` layout (menu-vue.json): right click on the background, or on a blue-green piece for the one with a submenu. -->
    <MContextMenu v-if="vue" :layout="vue" :icons="resolveIcon" />

    <div v-if="band" ref="bandEl" class="band">Bande de l'app : Vues, Éclaté, Supports</div>

    <!-- Connect: its launcher on the other side; its windows are the app's own MFloat. -->
    <template v-if="connect">
      <MLayout :layout="connect" :icons="resolveIcon" :launcher-bottom="76" :launcher-active="launcherLook" />
      <MFloat id="game-timer" title="Temps" size="sm" :width="220" :default-position="{ anchor: 'bottom-right', x: 8, y: 150 }">
        <div class="row"><span>Temps restant</span><b>18:42</b></div>
      </MFloat>
      <MFloat id="game-teams" title="Équipes" size="sm" color="success" :width="240" :default-position="{ anchor: 'top-right', x: 8, y: 300 }">
        <div class="row"><span>Rouge</span><b>12</b></div>
        <div class="row"><span>Bleue</span><b>9</b></div>
      </MFloat>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { Eye, Focus, Plus, X } from '@lucide/vue'
import { createLayout, layoutKeepOut, type Layout } from 'gesture-os/layout'
import { watchLayoutState } from 'gesture-os/layout/vue'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'
import { MContextMenu, MLayout, pascalCase } from 'mastok/layout'
import teardownSpec from './fixtures/teardown.json'
import connectSpec from './fixtures/connect.json'
import menuVueSpec from './fixtures/menu-vue.json'

const dark = ref(new URLSearchParams(location.search).get('theme') !== 'light')
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

const host = ref<HTMLElement | null>(null)
const teardown = shallowRef<Layout | null>(null)
const connect = shallowRef<Layout | null>(null)
// The context menu layout: menu-vue.json as is, plus (here only) a `piece` menu with a submenu.
const vue = shallowRef<Layout | null>(null)
const pieceColor = ref('#2a9d8f')
const plateColor = ref('#2e86de')
const mode = ref<string>('vue3d')
const note = ref('')
const query = new URLSearchParams(location.search)
// The fake band: tracked as an obstacle (`layout.trackObstacle`, or `useLayoutObstacle` in a component under a provided layout).
const band = ref(query.has('band'))
const bandEl = ref<HTMLElement | null>(null)
const ownHeader = query.has('header')
// `?look=glass`: the launcher shows a lit item as glass with a dot of its colour.
const launcherLook = new URLSearchParams(location.search).get('look') === 'glass' ? 'glass' : 'fill'
/** What the zones cover of the view (the sheet included, live): the app keeps its 3D model centred in the rest. */
const onInsets = (i: unknown) => { ;(window as unknown as Record<string, unknown>).__insets = i }

// Fake app states: what the layouts' conditions read.
const app = reactive<Record<string, unknown>>({
  hasBoards: true, hasShell: true, canUndo: true, canRedo: false, pickedCount: 2, explodeSet: true, supportsSet: false,
  xray: true, wires: false, canIsolate: true, isolated: false, canArrange: true, decorAvailable: true, decorOn: false,
  arAvailable: true, arBusy: false, claudeDev: false, shellHidden: false, benchTool: 'none', multi: false,
  hasScoreWindow: true, hasUnsavedChanges: true, rows: 8, canRearrange: true, layoutDirty: true,
})

// The panels controller is the app's; the layouts keep the windows out of their zones.
const panels = providePanels({
  autosave: false,
  keepOut: (box) => [
    { x: 0, y: 0, width: box.width, height: 52 },
    ...layoutKeepOut(() => teardown.value)(box),
    ...layoutKeepOut(() => connect.value)(box),
  ],
})

onMounted(() => {
  const params = new URLSearchParams(location.search)
  // Every window starts closed (the windows that draw them mount a tick later).
  for (const id of ['layers', 'details', 'fit', 'game-timer', 'game-teams']) panels.define({ id, initial: { visible: false } })
  // `?detents=1`: the sheet has two stops; `?long=1`: a long label in the launcher.
  const teardownJson = JSON.parse(JSON.stringify(teardownSpec))
  // `?detents=1`: two shares; `?detents=hc`: the title alone, then the content; `?detents=hhc`: title, half the view, content.
  const stops = params.get('detents')
  if (stops === '1') { teardownJson.zones.float.detents = [0.4, 0.8]; teardownJson.zones.float.detent = 0 }
  else if (stops === 'hc') { teardownJson.zones.float.detents = ['header', 'content']; teardownJson.zones.float.detent = 1 }
  else if (stops === 'hhc') { teardownJson.zones.float.detents = ['header', 0.5, 'content']; teardownJson.zones.float.detent = 2 }
  // `?detents=obj`: the title alone, then the larger of 52 % of the view and the header + 90 px (a small screen shows some content), then the content.
  else if (stops === 'obj') { teardownJson.zones.float.detents = ['header', { share: 0.52, header: 90 }, 'content']; teardownJson.zones.float.detent = 1 }
  // `?fit=1`: the rail leaves out its last tiles when they do not fit (`fit: "end"`); the first ones carry `keep`.
  if (params.has('fit')) { teardownJson.zones.right.fit = 'end'; teardownJson.items.layers.keep = true }
  const connectJson = JSON.parse(JSON.stringify(connectSpec))
  if (params.get('long')) connectJson.items['game-objectives'].label = 'Objectifs de la partie en cours, très détaillés'
  const t = createLayout(host.value!, teardownJson, { state: () => ({ ...app }), panels, mode: mode.value })
  const c = createLayout(host.value!, connectJson, { state: () => ({ ...app }), panels, mode: 'game' })
  const vueJson = JSON.parse(JSON.stringify(menuVueSpec))
  // The piece menu of the v1.1 plan: a title with a swatch, a header, an inline provider, a danger confirm, a keepOpen undo and a colour input.
  Object.assign(vueJson.items, {
    'h.wires': { type: 'header', label: 'Fils' },
    wires: { type: 'menu', provider: 'wires', inline: true },
    unbridge: { type: 'action', icon: 'unlink', color: 'danger', confirm: true, command: 'unbridge',
      label: { count: 'target.bridges', one: 'Retirer le pont', other: 'Retirer les {target.bridges} ponts' } },
    undo: { type: 'action', icon: 'undo-2', label: 'Annuler', key: 'Mod+Z', keepOpen: true, command: 'undo' },
    tint: { type: 'action', label: 'Couleur…', input: 'color', swatch: 'target.color', command: 'paint', keepOpen: true },
  })
  // The bench menu of the 0.9.0-rc.4 docs: a note, a swatches row, an accordion, a separator and a danger action.
  Object.assign(vueJson.items, {
    'n.essai': { type: 'note', icon: 'info', label: "Angle : lancer l'essai (Circuit > Essai)" },
    'plaque.couleur': { type: 'action', icon: 'palette', label: 'Couleur de la plaque', input: 'swatches', command: 'plate-paint', swatch: 'target.color',
      swatches: ['#d9d9d9', '#c0392b', '#2e86de', '#27ae60', '#f1c40f'], keepOpen: true },
    'plaque.carre': { type: 'action', label: 'Plaque carrée', command: 'plate-add' },
    'plaque.ronde': { type: 'action', label: 'Plaque ronde', command: 'plate-add' },
    'plaque.libre': { type: 'action', label: 'Plaque libre', command: 'plate-add' },
    'plaque.add': { type: 'menu', icon: 'plus', label: 'Ajouter une plaque', open: 'inline', items: ['plaque.carre', 'plaque.ronde', 'plaque.libre'] },
    'plaque.suppr': { type: 'action', icon: 'trash-2', color: 'danger', label: 'Supprimer', command: 'plate-delete' },
  })
  vueJson.menus.bench = { label: 'Banc', items: ['n.essai', '|', 'plaque.couleur', 'plaque.add', '|', 'plaque.suppr'] }
  vueJson.menus.piece = { label: '{target.name}', swatch: 'target.color', items: ['undo', '|', 'h.wires', 'wires', '|', 'tint', 'unbridge'] }
  const v = createLayout(host.value!, vueJson, {
    state: () => ({ ...app }),
    // Asked again after a keepOpen command: the piece with its current colour.
    target: (_at, native) => targetOf((native?.target as Element | null)?.closest?.('[data-gos-target]') ?? null),
    providers: {
      wires: () => [
        { id: 'wire.red', label: 'Fil rouge', swatch: '#e5484d', command: 'wire', args: { id: 'red' }, active: true },
        { id: 'wire.green', label: 'Fil vert', swatch: '#30a46c', command: 'wire', args: { id: 'green' } },
        { id: 'wire.blue', label: 'Fil bleu', swatch: '#3e63dd', command: 'wire', args: { id: 'blue' } },
      ],
    },
    actions: {
      paint: (e) => { const v = (e.args as { value?: string }).value; if (v) pieceColor.value = v; return true },
      'plate-paint': (e) => { const v = (e.args as { value?: string }).value; if (v) plateColor.value = v; return true },
      'plate-add': () => true, 'plate-delete': () => true,
      undo: () => true, unbridge: () => true, wire: () => true,
    },
  })
  teardown.value = t
  vue.value = v
  connect.value = c
  // Toggles with no `active` condition flip the state key of the same name; a few actions say what they did.
  t.on('*:tap', (e) => {
    const def = t.spec.items[e.item]
    if (def?.type === 'toggle' && def.active === undefined && e.item in app) { app[e.item] = !app[e.item]; return true }
    if (e.item === 'shell') { app.shellHidden = !app.shellHidden; return true }
    if (e.item === 'iso') { app.isolated = !app.isolated; return true }
    if (e.item === 'multi') { app.multi = !app.multi; return true }
    if (e.item === 'undo') { app.canRedo = true; note.value = 'Annuler'; return true }
    if (e.item === 'redo') { app.canRedo = false; note.value = 'Rétablir'; return true }
    return false
  }, { priority: -1 })
  t.on('*:*', (e) => { note.value = e.trigger; return false })
  c.on('*:*', (e) => { note.value = e.trigger; return false })
  watchLayoutState(() => ({ ...app }), t)
  watchLayoutState(() => ({ ...app }), c)
  if (params.get('mode')) setMode(params.get('mode')!)
  void params
  ;(window as unknown as Record<string, unknown>).__layout = { teardown: t, connect: c, vue: v, panels, app }
})
onBeforeUnmount(() => {
  teardown.value?.destroy()
  connect.value?.destroy()
  vue.value?.destroy()
})

/** The menu target of a `[data-gos-target]` element (the piece or the bench), with its current colour. */
function targetOf(el: Element | null) {
  if (!el) return null
  if (el.getAttribute('data-gos-target') === 'bench') return { type: 'bench', id: 'b1', data: { color: plateColor.value } }
  return { type: 'piece', id: el.getAttribute('data-gos-id') ?? 'p1', data: { name: 'Pièce P1', color: pieceColor.value, bridges: 3 } }
}

/** Right click: the `menu` command of gesture-os would do the same from a GestureOS binding; here the page calls `layout.menu.open` itself. */
function onContext(ev: MouseEvent) {
  if (ev.shiftKey) return
  const target = (ev.target as Element | null)?.closest('[data-gos-target]')
  vue.value?.menu.open({ at: { x: ev.clientX, y: ev.clientY }, source: 'mouse', native: ev, ...(target ? { target: targetOf(target) } : {}) })
}

function setMode(m: string) {
  mode.value = m
  teardown.value?.setMode(m)
}
type NavCall = 'focusStart' | 'next' | 'nextZone' | 'activate' | 'exit'
function nav(call: NavCall) {
  const l = teardown.value
  if (!l) return
  l[call]()
}
watch(() => teardown.value?.view().focus, () => {})
// The band is an obstacle while it is there: the rail's room (`hideBelow`, `fit`) and the insets follow it.
watch([teardown, bandEl], ([layout, el], _old, onCleanup) => {
  if (layout && el) onCleanup(layout.trackObstacle('band', el))
}, { flush: 'post' })

const resolveIcon = (name: string) => (lucide as unknown as Record<string, unknown>)[pascalCase(name)] as never
// `providePanels` needs a child to be used; the page itself only provides.
void panels
</script>

<style scoped lang="scss">
.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--foreground);
  background: color-mix(in srgb, var(--chart-5) 14%, var(--background));
}
.stage__bg {
  position: absolute;
  inset: 0;
  color: var(--foreground);
}
.demo {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  overflow-x: auto;
  scrollbar-width: none;
  white-space: nowrap;
}
.demo__btn {
  flex: none;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.demo__btn--on {
  background: var(--accent);
  border-color: var(--ring);
}
.demo__sep {
  flex: none;
  width: 1px;
  height: 20px;
  background: var(--border);
}
.demo__note {
  flex: none;
  padding-left: 6px;
  font-size: 12px;
  color: var(--muted-foreground);
}
.pill {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: var(--muted);
  color: var(--foreground);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.pill--on {
  flex: none;
  min-width: 56px;
  background: var(--primary);
  color: var(--primary-foreground);
}
.band {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  z-index: 3;
  display: grid;
  place-items: center;
  height: 140px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--card) 80%, transparent);
  font-size: 13px;
}
.own-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 8px 16px;
}
.own-head__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.own-head__title {
  font-size: 16px;
}
.own-head__sub {
  font-size: 12px;
  color: var(--muted-foreground);
}
.own-head__btn {
  flex: none;
  min-width: 44px;
}
.strip-label {
  flex: none;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted-foreground);
}
.range {
  flex: 1;
  min-width: 90px;
  accent-color: var(--primary);
}
.list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--muted);
}
.note {
  margin: 0 0 8px;
}
</style>

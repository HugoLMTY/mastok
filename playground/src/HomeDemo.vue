<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/home · trois pages de tuiles, une page application, un fond, la vue d'ensemble, une tuile qui se retourne (Détails)</span>
      <button type="button" class="demo__btn demo__shape" @click="portrait = !portrait">{{ portrait ? 'Paysage' : 'Portrait' }}</button>
      <button type="button" class="demo__btn demo__doc" @click="changeDoc">Changer le document</button>
      <button type="button" class="demo__btn demo__home" @click="controller.home()">Accueil</button>
      <button type="button" class="demo__btn demo__pictures" :aria-pressed="pictures" @click="pictures = !pictures">Aperçus</button>
      <span class="demo__asked" role="status">{{ asked }}</span>
    </header>

    <div class="room">
      <div ref="frame" class="frame" :class="{ 'frame--portrait': portrait, 'frame--free': free }">
        <MHome v-model:overview="overview" v-model:editing="editing" overview-button overview-editable edit-button :choices="CHOICES" :tile-options="hasOptions" :home="home" :apps="controller" :icons="resolveIcon" @tile-options="(tile, page) => (asked = `Réglages demandés : ${tile.id} (${page.id})`)">
          <template v-if="pictures" #preview="{ choice, cols, rows }">
            <MAppIcon v-if="choice.type === 'app'" class="mhm-icon" :app="controller.get(choice.ref)!" :icons="resolveIcon" />
            <section v-else class="card" :class="`card--${choice.ref}`">
              <h3 class="card__name">{{ NAMES[choice.ref] ?? choice.ref }}</h3>
              <p v-if="choice.ref === 'time'" class="card__big">{{ time }}</p>
              <p v-else-if="choice.ref === 'weather'" class="card__big">18°</p>
              <p v-else class="card__text">Une tuile de {{ cols }} × {{ rows }} cases.</p>
            </section>
          </template>
          <template #widget="{ tile, page, cols, rows, active }">
            <section class="card" :class="`card--${tile.ref}`" :data-active="active">
              <h3 class="card__name">{{ NAMES[tile.ref] ?? tile.ref }}</h3>
              <p v-if="tile.ref === 'time'" class="card__big">{{ time }}</p>
              <p v-else-if="tile.ref === 'weather'" class="card__big">18°</p>
              <p v-else class="card__text">Une tuile de {{ cols }} × {{ rows }} cases.</p>
              <button v-if="active" type="button" class="demo__btn card__more" @click="home.openTile(page.id, tile.id)">Détails</button>
            </section>
          </template>
          <template #back="{ tile, active, close }">
            <section class="back" :data-active="active">
              <h2>{{ NAMES[tile.ref] ?? tile.ref }}</h2>
              <p>Le dos de la tuile : tout ce qui ne tient pas dans sa case. Il se ferme au fond, au bouton, au changement de page, et seul après 45 s.</p>
              <button type="button" class="demo__btn" @click="close()">Fermer</button>
            </section>
          </template>
        </MHome>
        <MAppStage class="frame__apps" :apps="controller" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h, onBeforeUnmount, ref, shallowRef, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createApps, PROFILES } from 'gesture-os/apps'
import { createHome, type HomeDoc } from 'gesture-os/home'
import { MAppIcon, MAppStage, vueApp } from 'mastok/apps'
import { MHome } from 'mastok/home'
import { pascalCase, provideMLayoutIcons } from 'mastok/layout'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const resolveIcon = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]
provideMLayoutIcons(resolveIcon)

const NAMES: Record<string, string> = { time: 'Heure', weather: 'Météo', note: 'Note', lights: 'Lumières', music: 'Musique', agenda: 'Agenda', scenes: 'Scénarios', tv: 'Télévision', library: 'Bibliothèque', view3d: 'La maison en 3D', claude: 'Usage de Claude' }
const time = ref('')
const tick = () => (time.value = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))
tick()
const timer = setInterval(tick, 10_000)
onBeforeUnmount(() => clearInterval(timer))

// _ the applications: a counter and a notepad (Vue, in front), a canvas (its own `mount`, a page), a sky (Vue, the backdrop)
const Counter = defineComponent({ props: { active: Boolean }, setup: () => { const n = ref(0); return () => h('div', { class: 'app app--counter' }, [h('h2', 'Compteur'), h('p', { class: 'app__n' }, String(n.value)), h('button', { type: 'button', class: 'demo__btn', onClick: () => n.value++ }, 'Ajouter un')]) } })
const Notes = defineComponent({ props: { active: Boolean }, setup: () => () => h('div', { class: 'app app--notes' }, [h('h2', 'Notes'), h('textarea', { class: 'notes', placeholder: 'Écrivez ici…' })]) })
const Sky = defineComponent({ props: { active: Boolean, backdrop: Boolean }, setup: (p) => () => h('div', { class: ['sky', { 'sky--on': p.active }] }) })
const paint = {
  id: 'paint',
  name: 'Peinture',
  icon: 'palette',
  color: '#7c3aed',
  mount(el: HTMLElement) {
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%;background:#101828'
    el.appendChild(canvas)
    const g = canvas.getContext('2d')!
    let raf = 0
    let t = 0
    const size = () => { canvas.width = Math.max(1, el.clientWidth); canvas.height = Math.max(1, el.clientHeight) }
    const frame = () => {
      t += 0.02
      g.fillStyle = 'rgba(16,24,40,0.2)'
      g.fillRect(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `hsl(${(t * 40 + i * 50) % 360} 80% 60%)`
        g.beginPath()
        g.arc(canvas.width / 2 + Math.cos(t + i) * canvas.width * 0.3, canvas.height / 2 + Math.sin(t * 1.3 + i * 0.9) * canvas.height * 0.3, 18 + i * 3, 0, 7)
        g.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    size()
    raf = requestAnimationFrame(frame)
    return { pause: () => cancelAnimationFrame(raf), resume: () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) }, resize: size, unmount: () => { cancelAnimationFrame(raf); canvas.remove() } }
  },
}

const controller = createApps({ profile: PROFILES.wall })
controller.register(vueApp({ id: 'counter', name: 'Compteur', icon: 'hash', color: '#0c7f78', component: Counter }))
controller.register(vueApp({ id: 'notes', name: 'Notes', icon: 'file-text', color: '#b45309', component: Notes }))
controller.register(vueApp({ id: 'sky', name: 'Ciel', component: Sky }))
controller.register(paint)

// _ the document, in portrait cells (6 × 12); the second page has a layout of its own for landscape
const app = (id: string, ref: string, col: number, row: number) => ({ id, type: 'app' as const, ref, col, row, width: 1, height: 1 })
const widget = (id: string, ref: string, col: number, row: number, width: number, height: number) => ({ id, type: 'widget' as const, ref, col, row, width, height })
const DOC_A: HomeDoc = {
  v: 1,
  pages: [
    {
      id: 'main', name: 'Maison', icon: 'house', kind: 'grid', backdrop: 'sky',
      tiles: [app('counter', 'counter', 0, 0), app('notes', 'notes', 1, 0), app('paint', 'paint', 2, 0), widget('time', 'time', 0, 1, 3, 2), widget('weather', 'weather', 3, 1, 3, 4), widget('lights', 'lights', 0, 3, 3, 3), widget('note', 'note', 0, 6, 6, 3)],
    },
    {
      id: 'more', name: 'Plus', icon: 'layout-grid', kind: 'grid',
      tiles: [widget('music', 'music', 0, 0, 6, 4), widget('agenda', 'agenda', 0, 4, 3, 4), widget('lights2', 'lights', 3, 4, 3, 4)],
      landscape: [widget('music', 'music', 0, 0, 5, 3), widget('agenda', 'agenda', 5, 0, 3, 3), widget('lights2', 'lights', 8, 0, 4, 3)],
    },
    { id: 'canvas', name: 'Peinture', icon: 'palette', kind: 'app', app: 'paint', tiles: [] },
    {
      id: 'family', name: 'Famille', icon: 'users', kind: 'grid',
      tiles: [app('counter2', 'counter', 0, 0), app('notes2', 'notes', 1, 0), widget('time2', 'time', 0, 1, 4, 3), widget('weather2', 'weather', 0, 4, 6, 3)],
    },
  ],
}
// The same document with a tile gone, another moved and a widget added: the tiles glide, one fades in, one out.
const DOC_B: HomeDoc = {
  v: 1,
  pages: [
    {
      ...DOC_A.pages[0]!,
      tiles: [app('counter', 'counter', 5, 0), app('notes', 'notes', 1, 0), app('paint', 'paint', 2, 0), widget('time', 'time', 0, 1, 6, 2), widget('weather', 'weather', 3, 3, 3, 3), widget('agenda', 'agenda', 0, 3, 3, 3), widget('note', 'note', 0, 6, 6, 3)],
    },
    DOC_A.pages[1]!,
    DOC_A.pages[2]!,
    DOC_A.pages[3]!,
  ],
}
const rules = { limits: { columns: 6, rows: 12 }, uniqueRef: true }
const editing = ref(false)
// What the editing bar offers besides nothing: widgets under headings (some with none), and the applications.
const offer = (ref: string, width: number, height: number, icon: string, group?: string) => ({ type: 'widget' as const, ref, name: NAMES[ref]!, icon, width, height, ...(group ? { group } : {}) })
const CHOICES = [
  offer('view3d', 6, 8, 'house'),
  offer('time', 2, 2, 'clock', 'Informations'),
  offer('weather', 3, 2, 'cloud', 'Informations'),
  offer('agenda', 2, 6, 'calendar', 'Informations'),
  offer('claude', 3, 3, 'chart-bar', 'Informations'),
  offer('scenes', 6, 2, 'sparkles', 'Maison'),
  offer('lights', 3, 3, 'lightbulb', 'Maison'),
  offer('tv', 4, 2, 'tv', 'Médias'),
  offer('music', 6, 4, 'music', 'Médias'),
  offer('library', 3, 5, 'library', 'Médias'),
  { type: 'app' as const, ref: 'counter', name: 'Compteur', icon: 'hash', group: 'Applications' },
  { type: 'app' as const, ref: 'notes', name: 'Notes', icon: 'file-text', group: 'Applications' },
  { type: 'app' as const, ref: 'paint', name: 'Peinture', icon: 'palette', group: 'Applications' },
  offer('note', 1, 1, 'sticky-note'),
]
const pictures = ref(!location.search.includes('pills'))
const asked = ref('')
const hasOptions = (tile: { ref: string }) => ['time', 'weather', 'counter', 'lights', 'note', 'music'].includes(tile.ref)
const home = createHome({ rules, apps: controller, doc: DOC_A })
// The overview proposes a new document (a card moved, a page made or removed): this host keeps it.
home.on('commit', (e) => home.setDoc(e.doc))
let b = false
function changeDoc() {
  b = !b
  home.setDoc(b ? DOC_B : DOC_A)
}
onBeforeUnmount(() => { home.destroy(); controller.destroy() })

// The shape of the home: a portrait or a landscape frame (`?free` lets the window decide).
const overview = ref(location.search.includes('overview'))
const portrait = ref(location.search.includes('portrait'))
const free = shallowRef(location.search.includes('free'))
const frame = ref<HTMLElement | null>(null)
;(window as unknown as { __home: unknown }).__home = { home, apps: controller }
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 200px; font-size: 13px; color: var(--muted-foreground); }
.demo__asked { font-size: 13px; }
.demo__btn { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.room { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; padding: 8px; }
/* The home fills this frame: landscape by default (16:9), portrait (9:16) on the button, as large as the room allows. */
.frame { position: relative; overflow: hidden; border: 1px solid var(--border); border-radius: 16px; corner-shape: squircle; background: var(--background); aspect-ratio: 16 / 9; width: min(100%, calc((100dvh - 80px) * 16 / 9)); max-height: 100%; }
.frame--portrait { aspect-ratio: 9 / 16; width: auto; height: 100%; max-width: 100%; }
.frame--free { aspect-ratio: auto; width: 100%; height: 100%; }
.frame__apps { position: absolute; inset: 0; pointer-events: none; }
.card { position: relative; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; width: 100%; height: 100%; padding: 14px; border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent); border-radius: 18px; corner-shape: squircle; background: var(--glass-card, color-mix(in srgb, var(--card) 70%, transparent)); backdrop-filter: blur(10px); overflow: hidden; }
.card__name { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted-foreground); }
.card__big { margin: 0; font-size: clamp(20px, 22cqmin, 64px); font-weight: 700; }
.card__text { margin: 0; font-size: 12px; color: var(--muted-foreground); }
:deep(.sky) { width: 100%; height: 100%; background: linear-gradient(160deg, var(--chart-5), var(--primary) 55%, var(--chart-3)); }
:deep(.app) { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; height: 100%; padding: 24px; background: var(--background); color: var(--foreground); text-align: center; box-sizing: border-box; }
:deep(.app h2) { margin: 0; font-size: 28px; }
:deep(.app__n) { margin: 0; font-size: 72px; font-weight: 700; }
:deep(.notes) { width: min(480px, 100%); height: 40%; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--card); color: var(--foreground); font: inherit; font-size: 16px; resize: none; }
.card__more {
  position: absolute;
  right: 8px;
  bottom: 8px;
}
.back {
  box-sizing: border-box;
  height: 100%;
  padding: 32px;
  display: grid;
  align-content: start;
  gap: 16px;
}
</style>

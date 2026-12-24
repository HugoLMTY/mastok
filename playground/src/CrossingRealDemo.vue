<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__me">{{ NAMES[side] }}</span>
      <a class="demo__btn" :href="`?crossing=real&side=${other}${dark ? '' : '&light'}`" target="_blank" rel="noopener">Ouvrir l’autre écran</a>
    </header>
    <p class="demo__help">
      {{ linked ? 'Relié à l’autre écran.' : 'Ouvrez l’autre onglet, côte à côte.' }}
      Poussez la souris contre le bord {{ side === 'left' ? 'droit' : 'gauche' }} ; Échap, ou un retour par le même bord, ramène le curseur. (Expérimental)
    </p>
    <main class="demo__grid">
      <section class="card">
        <h2>Boutons</h2>
        <button type="button" id="one" class="demo__btn" @click="counts.one++">Un : {{ counts.one }}</button>
        <button type="button" id="two" class="demo__btn" @click="counts.two++">Deux : {{ counts.two }}</button>
      </section>
      <section class="card">
        <h2>Champs</h2>
        <label class="row">Volume <input id="range" v-model.number="level" type="range" min="0" max="100" /> <output>{{ level }}</output></label>
        <label class="row"><input id="check" v-model="on" type="checkbox" /> Lumière {{ on ? 'allumée' : 'éteinte' }}</label>
        <label class="row">Pièce
          <select id="select" v-model="room">
            <option>Salon</option><option>Cuisine</option><option>Bureau</option>
          </select>
        </label>
        <label class="row">Texte <input id="text" v-model="text" type="text" placeholder="Écrire ici" /></label>
      </section>
      <section class="card card--wide">
        <h2>Liste à faire défiler</h2>
        <ul id="list" class="list"><li v-for="i in 40" :key="i">Ligne {{ i }}</li></ul>
      </section>
    </main>
    <!-- MFloat is placed in its positioned parent: the free corner under the fields -->
    <div class="zone">
      <MFloat id="crossing-float" title="Fenêtre mastok" :width="220" side="r" :opacity="false" :resettable="false" :closable="false">
        <button type="button" id="mbtn" class="demo__btn" @click="counts.mbtn++">Dans la fenêtre : {{ counts.mbtn }}</button>
      </MFloat>
    </div>
    <MCrossing :crossing="crossing" />
  </div>
</template>

<script setup lang="ts">
// `?crossing=real&side=left|right` (`&light`, `&dwell=ms`): two tabs or windows side by side, the real cursor crossing of
// gesture-os/handoff over a BroadcastChannel; everything seen of it is drawn by MCrossing.
import { onBeforeUnmount, onMounted, reactive, ref, watchEffect } from 'vue'
import {
  approxSizeMm, attachCursorCrossing, broadcastTransport, createCursorCrossing, createHandoff, createHandoffSpatial,
} from 'gesture-os/handoff'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'
import { MCrossing } from 'mastok/handoff'
import { locale } from './locale'

const query = new URLSearchParams(location.search)
const side = query.get('side') === 'right' ? 'right' : 'left'
const other = side === 'left' ? 'right' : 'left'
const NAMES = { left: 'Écran de gauche', right: 'Écran de droite' } as const
locale.value = 'fr'
const dark = ref(!query.has('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

providePanels()

const counts = reactive({ one: 0, two: 0, mbtn: 0 })
const level = ref(20)
const on = ref(false)
const room = ref('Salon')
const text = ref('')

// ---- the screens and where they are ----
const transport = broadcastTransport({ name: NAMES[side], channel: 'mastok-crossing-real' })
const handoff = createHandoff({ transport })
const size = () => ({ width: innerWidth, height: innerHeight })
const spatial = createHandoffSpatial({ handoff, transport, device: side, size, neighbours: { reach: 'direction' } })
const linked = ref(false)
let placed = false
const onScreens = () => {
  const o = spatial.screens().find((s) => !s.self && s.peer)
  linked.value = !!o
  if (!o || placed) return
  placed = true
  const { width, height } = approxSizeMm(innerWidth, innerHeight)
  spatial.place({ x: side === 'left' ? 0 : width, y: 0, width, height })
  spatial.place({ x: side === 'left' ? width : 0, y: 0, width, height }, o.device)
}
const offScreens = spatial.on('screens', onScreens)
onScreens()

// ---- the crossing: gesture-os does it, MCrossing shows it ----
// `&dwell=2000` slows the edge down, to see the line fill
const crossing = createCursorCrossing({ transport, spatial, size, dwell: query.has('dwell') ? Number(query.get('dwell')) : undefined })
const binding = attachCursorCrossing(crossing)

onMounted(() => {
  document.body.classList.add('crossing-real')
  const w = window as unknown as Record<string, unknown>
  w.demo = { crossing, binding, spatial }
  w.demoState = () => ({
    state: crossing.state,
    away: crossing.away,
    guests: crossing.guests(),
    neighbours: spatial.neighbours().map((n) => ({ edge: n.edge, peer: n.peer })),
    locked: binding.locked,
    supported: binding.supported,
    counts: { ...counts },
    level: level.value,
    scroll: document.getElementById('list')?.scrollTop ?? 0,
    checked: on.value,
    room: room.value,
    text: text.value,
    float: (() => { const r = document.querySelector('.m-float')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null })(),
  })
})
const destroy = () => {
  offScreens()
  binding.destroy()
  crossing.destroy()
  spatial.destroy()
  handoff.destroy()
}
onBeforeUnmount(() => {
  document.body.classList.remove('crossing-real')
  destroy()
})
</script>

<style scoped>
.demo { position: relative; box-sizing: border-box; height: 100dvh; overflow: hidden; background: var(--background); color: var(--foreground); user-select: none; }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 120px 8px 12px; border-bottom: 1px solid var(--border); }
.demo__me { padding: 4px 12px; border: 1px solid var(--border); border-radius: 16px; corner-shape: round; font-size: 13px; font-weight: 600; }
.demo__help { margin: 0; padding: 10px 16px; color: var(--muted-foreground); font-size: 13px; }
.demo__grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 0 16px; }
.card { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 12px 16px; border: 1px solid var(--border); border-radius: 14px; background: var(--card); color: var(--card-foreground); }
.card--wide { grid-column: 1; align-items: stretch; }
.zone { position: absolute; top: 320px; right: 8px; bottom: 8px; left: 50%; pointer-events: none; }
.zone > * { pointer-events: auto; }
h2 { margin: 0; color: var(--muted-foreground); font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
.row { display: flex; align-items: center; gap: 10px; min-height: 32px; }
.demo__btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; text-decoration: none; cursor: pointer; }
/* :hover and :active do not follow a guest's synthetic events: mirror them with data-gos-air */
.demo__btn:hover, .demo__btn[data-gos-air] { border-color: var(--primary); }
.demo__btn:active, .demo__btn[data-gos-air='down'] { background: var(--primary); color: var(--primary-foreground); }
select, input[type='text'] { min-height: 32px; padding: 0 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--background); color: var(--foreground); font: inherit; }
.list { height: 130px; overflow: auto; margin: 0; padding: 0; list-style: none; border: 1px solid var(--border); border-radius: 10px; }
.list li { padding: 7px 12px; border-bottom: 1px solid var(--border); }
</style>
<style>
body.crossing-real .lang { left: auto; right: 12px; transform: none; }
</style>

<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn demo__theme" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/pages + places · trois présences sur un hub en mémoire (vous, Ada, Bob) ; les curseurs sont ceux de la page ou de l’application montrée</span>
      <button v-for="m in MOVES" :key="m.id" type="button" class="demo__btn" v-bind="{ 'data-move': m.id }" @click="m.run()">{{ m.label }}</button>
      <MPresenceAvatars :presence="mine" :max="4" />
    </header>

    <div class="stage">
      <MPages :pages="myPages" :presence="mine" :places="myPlaces" :hide-after="hideAfter">
        <template #default="{ page, index, active }">
          <div class="slide" :style="{ background: COLORS[page.id] }">
            <h2>{{ page.name }}</h2>
            <p>Page {{ index + 1 }} · {{ active ? 'montrée' : 'hors écran' }}</p>
          </div>
        </template>
      </MPages>
      <MAppStage class="stage__apps" :apps="me.apps" :presence="mine" :places="myPlaces" :hide-after="hideAfter" />
      <MPagesNav class="stage__nav" :pages="myPages" :places="myPlaces" :presence="mine" :icons="resolveIcon" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h, onBeforeUnmount, ref, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createMemoryHub } from 'gesture-os/transport'
import { createPresence, createPlaces } from 'gesture-os/presence'
import { createPages, type PageDef } from 'gesture-os/pages'
import { createApps } from 'gesture-os/apps'
import { MAppStage, vueApp } from 'mastok/apps'
import { MPages, MPagesNav } from 'mastok/pages'
import { MPresenceAvatars } from 'mastok/presence'
import type { PresenceLike, PlacesLike } from 'mastok/presence'
import { pascalCase } from 'mastok/layout'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const query = new URLSearchParams(location.search)
const hideAfter = query.has('hide') ? Number(query.get('hide')) : undefined

const resolveIcon = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]
const PAGES: PageDef[] = [
  { id: 'home', name: 'Maison', icon: 'house' },
  { id: 'media', name: 'Musique', icon: 'music' },
  { id: 'clock', name: 'Horloge', icon: 'clock' },
]
const COLORS: Record<string, string> = {
  home: 'linear-gradient(135deg, #3d6be5, #1d3a8a)',
  media: 'linear-gradient(135deg, #0c7f78, #064e49)',
  clock: 'linear-gradient(135deg, #b45309, #7a3504)',
}

// The one application of the demo: a board, opened over the pages. On my screen `MAppStage` draws it; Ada and Bob have no
// stage, so theirs is an empty element attached as soon as it comes in front (what a stage does).
const Board = defineComponent({
  setup: () => () => h('div', { class: 'board' }, [h('h2', 'Tableau'), h('p', 'Une application devant les pages')]),
})

// ---- three screens on one in-memory hub: each has its own presence, its own pages, its own applications and its own places
const hub = createMemoryHub()
function screen(name: string, drawn: boolean) {
  const presence = createPresence({ transport: hub.join({ name }), session: 'demo', name, owner: name === 'Vous' })
  const pages = createPages({ pages: PAGES })
  const apps = createApps()
  if (drawn) apps.register(vueApp({ id: 'board', name: 'Tableau', icon: 'presentation', color: '#7a3f9e', component: Board }))
  else {
    apps.register({ id: 'board', name: 'Tableau', mount: () => ({ unmount() {} }) })
    apps.on('front', (e) => { if (e.front !== null) apps.attach(e.front, document.createElement('div')) })
  }
  const places = createPlaces({ presence, pages, apps })
  return { presence, pages, apps, places }
}
const me = screen('Vous', true)
const ada = screen('Ada', false)
const bob = screen('Bob', false)
const mine = me.presence as unknown as PresenceLike
const myPlaces = me.places as unknown as PlacesLike
const myPages = me.pages

// Ada and Bob walk around their page on their own: a made-up pointer, published as a real one (`places.cursor`).
const lanes = [
  { who: ada, speed: 0.7, ox: 0.0, oy: 0.0 },
  { who: bob, speed: 0.45, ox: 1.7, oy: 0.9 },
]
let t = 0
const timer = setInterval(() => {
  t += 0.1
  for (const l of lanes) l.who.places.cursor({ x: 0.5 + 0.28 * Math.cos(t * l.speed + l.ox), y: 0.45 + 0.22 * Math.sin(t * l.speed * 1.3 + l.oy), down: false })
}, 100)

const go = (who: typeof me, id: string) => () => void who.pages.go(id)
const MOVES = [
  { id: 'ada-media', label: 'Ada va à Musique', run: go(ada, 'media') },
  { id: 'ada-home', label: 'Ada va à Maison', run: go(ada, 'home') },
  { id: 'bob-clock', label: 'Bob va à Horloge', run: go(bob, 'clock') },
  { id: 'bob-home', label: 'Bob va à Maison', run: go(bob, 'home') },
  { id: 'bob-media', label: 'Bob va à Musique', run: go(bob, 'media') },
  { id: 'me-media', label: 'Moi : Musique', run: go(me, 'media') },
  { id: 'me-home', label: 'Moi : Maison', run: go(me, 'home') },
  { id: 'ada-board', label: 'Ada ouvre Tableau', run: () => void ada.apps.open('board') },
  { id: 'ada-back', label: 'Ada : accueil', run: () => void ada.apps.home() },
  { id: 'me-board', label: 'Moi : Tableau', run: () => void me.apps.open('board') },
  { id: 'me-back', label: 'Moi : accueil', run: () => void me.apps.home() },
]
// A simulated pointer of mine, so a screenshot can show that mine is never drawn on my own screen.
onBeforeUnmount(() => {
  clearInterval(timer)
  for (const s of [me, ada, bob]) { s.places.destroy(); s.apps.destroy(); s.pages.destroy(); s.presence.destroy() }
})
;(window as unknown as { __places: unknown }).__places = { me, ada, bob }
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 100%; order: 3; font-size: 12px; color: var(--muted-foreground); }
.demo__btn { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.stage { position: relative; flex: 1; min-height: 0; }
.stage__apps { position: absolute; inset: 0; pointer-events: none; }
.stage__nav { position: absolute; left: 50%; bottom: 20px; z-index: 40; transform: translateX(-50%); }
.slide { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; height: 100%; padding: 24px 24px 96px; color: #fff; text-align: center; }
.slide h2 { margin: 0; font-size: 36px; }
.slide p { margin: 0; opacity: 0.85; }
.stage__apps :deep(.board) { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; height: 100%; background: linear-gradient(135deg, #7a3f9e, #3d1d5c); color: #fff; text-align: center; }
.stage__apps :deep(.board h2) { margin: 0; font-size: 36px; }
.stage__apps :deep(.board p) { margin: 0; opacity: 0.85; }
</style>

<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/pages · cinq pages de couleur ; glissez, ou touchez un point</span>
      <button type="button" class="demo__btn demo__toggle" @click="toggle">{{ removed ? 'Remettre « Vagues »' : 'Retirer « Vagues »' }}</button>
      <button type="button" class="demo__btn demo__drag" @click="simulate">Simuler un glissement</button>
      <button type="button" class="demo__btn" @click="mounted = !mounted">{{ mounted ? 'Monter seulement les voisines' : 'Tout garder monté' }}</button>
    </header>

    <div class="stage">
      <MPages :pages="pages" :keep-mounted="mounted">
        <template #default="{ page, index, active }">
          <div class="slide" :class="{ active }" :style="{ background: COLORS[page.id] }">
            <h2>{{ page.name }}</h2>
            <p>Page {{ index + 1 }} sur {{ count }} · {{ active ? 'montrée' : 'hors écran' }}</p>
            <button type="button" class="demo__btn" @click="clicks++">Un bouton ne lance pas de glissement ({{ clicks }})</button>
          </div>
        </template>
      </MPages>
      <MPagesNav class="stage__nav" :pages="pages" :icons="resolveIcon" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createPages, type PageDef } from 'gesture-os/pages'
import { MPages, MPagesNav } from 'mastok/pages'
import { pascalCase } from 'mastok/layout'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

const resolveIcon = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]

const ALL: PageDef[] = [
  { id: 'home', name: 'Maison', icon: 'house' },
  { id: 'media', name: 'Musique', icon: 'music' },
  { id: 'clock', name: 'Horloge' }, // no icon: its initials
  { id: 'play', name: 'Jeu', icon: 'sparkles' },
  { id: 'waves', name: 'Vagues', icon: 'waves' },
]
const COLORS: Record<string, string> = {
  home: 'linear-gradient(135deg, #3d6be5, #1d3a8a)',
  media: 'linear-gradient(135deg, #0c7f78, #064e49)',
  clock: 'linear-gradient(135deg, #b45309, #7a3504)',
  play: 'linear-gradient(135deg, #7c3aed, #4c1d95)',
  waves: 'linear-gradient(135deg, #2a7ab8, #124a73)',
}

const pages = createPages({ pages: ALL })
onBeforeUnmount(() => pages.destroy())
// The pages controller is not reactive on its own: the count follows its list.
const list = shallowRef(pages.list)
const off = pages.on('list', () => (list.value = pages.list))
onBeforeUnmount(off)
const count = computed(() => list.value.length)

const mounted = ref(true)
const clicks = ref(0)
const removed = ref(false)
function toggle() {
  removed.value = !removed.value
  pages.setPages(removed.value ? ALL.filter((p) => p.id !== 'waves') : ALL)
}

/** A drag made by script: the same calls a hand makes (`beginDrag`, `dragTo`, `endDrag`), 20 steps over about a second. */
function simulate() {
  pages.beginDrag()
  let step = 0
  const timer = setInterval(() => {
    step += 1
    pages.dragTo(step / 40)
    if (step >= 20) {
      clearInterval(timer)
      pages.endDrag({ velocity: 0 })
    }
  }, 50)
}
;(window as unknown as { __pages: unknown }).__pages = pages
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 200px; font-size: 13px; color: var(--muted-foreground); }
.demo__btn { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.stage { position: relative; flex: 1; min-height: 0; }
.stage__nav { position: absolute; left: 50%; bottom: 20px; z-index: 2; transform: translateX(-50%); }
.slide { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; height: 100%; padding: 24px 24px 96px; color: #fff; text-align: center; }
.slide h2 { margin: 0; font-size: 36px; }
.slide p { margin: 0; opacity: 0.85; }
</style>

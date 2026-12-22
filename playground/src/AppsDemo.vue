<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/apps · trois applications ; touchez une icône, puis le sélecteur</span>
      <button type="button" class="demo__btn demo__home" @click="apps.home()">Accueil</button>
      <button type="button" class="demo__btn demo__switch" @click="apps.setSwitcher(!switcherOn)">Sélecteur</button>
    </header>

    <div class="stage">
      <!-- The home: the icons, behind the stage. -->
      <div class="home">
        <MAppIcon v-for="a in list" :key="a.id" :app="a" :icons="resolveIcon" @open="apps.open($event.id)" />
      </div>
      <MAppStage class="stage__apps" :apps="apps" />
      <MAppSwitcher :apps="apps" :icons="resolveIcon" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h, onBeforeUnmount, ref, shallowRef, watchEffect } from 'vue'
import * as lucide from '@lucide/vue'
import { createApps } from 'gesture-os/apps'
import { provideApps, useAppRun } from 'gesture-os/apps/vue'
import { MAppIcon, MAppStage, MAppSwitcher, vueApp } from 'mastok/apps'
import { pascalCase, provideMLayoutIcons } from 'mastok/layout'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const resolveIcon = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]
provideMLayoutIcons(resolveIcon)

// _ the three applications
// 1. drawn by its own `mount`: a canvas, which stops while it is paused and gives a thumbnail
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
    const size = () => {
      canvas.width = Math.max(1, el.clientWidth)
      canvas.height = Math.max(1, el.clientHeight)
    }
    const frame = () => {
      t += 0.02
      const { width: w, height: h } = canvas
      g.fillStyle = 'rgba(16,24,40,0.2)'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `hsl(${(t * 40 + i * 50) % 360} 80% 60%)`
        g.beginPath()
        g.arc(w / 2 + Math.cos(t + i) * w * 0.3, h / 2 + Math.sin(t * 1.3 + i * 0.9) * h * 0.3, 18 + i * 3, 0, 7)
        g.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    size()
    raf = requestAnimationFrame(frame)
    return {
      pause: () => cancelAnimationFrame(raf),
      resume: () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) },
      resize: size,
      thumbnail: () => canvas.toDataURL('image/jpeg', 0.5),
      unmount: () => { cancelAnimationFrame(raf); canvas.remove() },
    }
  },
}

// 2. a counter, drawn by the renderer: `useAppRun` gives the core its hooks, the count survives a suspension
const Counter = defineComponent({
  props: { active: Boolean },
  setup(props) {
    const count = ref(0)
    const ctx = useAppRun({ snapshot: () => ({ count: count.value }) }).context.value
    count.value = (ctx?.state as { count?: number } | undefined)?.count ?? 0
    return () =>
      h('div', { class: 'app app--counter' }, [
        h('h2', 'Compteur'),
        h('p', { class: 'counter__n' }, String(count.value)),
        h('button', { type: 'button', class: 'demo__btn counter__inc', onClick: () => count.value++ }, 'Ajouter un'),
        h('p', { class: 'app__state' }, props.active ? 'au premier plan' : 'en pause'),
      ])
  },
})
// 3. notes: the same, with a native field
const Notes = defineComponent({
  props: { active: Boolean, title: { type: String, default: 'Notes' } },
  setup(props) {
    const text = ref('')
    useAppRun({ snapshot: () => ({ text: text.value }) })
    return () =>
      h('div', { class: 'app app--notes' }, [
        h('h2', props.title),
        h('textarea', { class: 'notes__field', value: text.value, placeholder: 'Écrivez ici…', onInput: (e: Event) => (text.value = (e.target as HTMLTextAreaElement).value) }),
      ])
  },
})

const controller = createApps()
const apps = provideApps(controller)
controller.register(paint)
controller.register(vueApp({ id: 'counter', name: 'Compteur', icon: 'hash', color: '#0c7f78', component: Counter }))
controller.register(vueApp({ id: 'notes', name: 'Notes', icon: 'file-text', color: '#b45309', component: Notes, props: () => ({ title: 'Notes rapides' }) }))
onBeforeUnmount(() => controller.destroy())

// The controller is not reactive on its own: the home's icons and the switcher button follow its events.
const list = shallowRef(controller.list())
const switcherOn = shallowRef(controller.switcher)
const offs = [controller.on('list', (l) => (list.value = l)), controller.on('switcher', (on) => (switcherOn.value = on))]
onBeforeUnmount(() => offs.forEach((off) => off()))
;(window as unknown as { __apps: unknown }).__apps = apps
</script>

<style scoped>
.demo { display: flex; flex-direction: column; height: 100dvh; background: var(--background); color: var(--foreground); }
.demo__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
.demo__title { flex: 1 1 200px; font-size: 13px; color: var(--muted-foreground); }
.demo__btn { min-height: 44px; padding: 0 14px; border: 1px solid var(--border); border-radius: 22px; corner-shape: round; background: var(--card); color: var(--foreground); font: inherit; font-size: 13px; cursor: pointer; }
.stage { position: relative; flex: 1; min-height: 0; overflow: hidden; }
.home { position: absolute; inset: 0; display: flex; flex-wrap: wrap; align-content: center; justify-content: center; gap: 28px; padding: 24px; }
/* The stage lets the home's icons through while no application is in front. */
.stage__apps { position: absolute; inset: 0; pointer-events: none; }
:deep(.app) { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; height: 100%; padding: 24px; background: var(--background); color: var(--foreground); text-align: center; box-sizing: border-box; }
:deep(.app h2) { margin: 0; font-size: 28px; }
:deep(.counter__n) { margin: 0; font-size: 72px; font-weight: 700; }
:deep(.app__state) { margin: 0; color: var(--muted-foreground); font-size: 13px; }
:deep(.notes__field) { width: min(480px, 100%); height: 40%; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--card); color: var(--foreground); font: inherit; font-size: 16px; resize: none; }
:deep(.app--counter) { background: color-mix(in srgb, #0c7f78 18%, var(--background)); }
:deep(.app--notes) { background: color-mix(in srgb, #b45309 18%, var(--background)); }
</style>

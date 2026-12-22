<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/handoff · placement : quatre écrans fictifs (Bureau, Tablette salon, Téléphone de Léa, TV chambre hors ligne)</span>
      <button type="button" class="demo__btn" @click="remote">Un autre écran modifie le plan</button>
    </header>

    <div class="stage">
      <MHandoffPlacement :spatial="spatial" :self-size="{ width: 340, height: 215 }" />
    </div>

    <h2 class="log__title">Appels à spatial</h2>
    <ol class="log" aria-live="off">
      <li v-for="(l, i) in log" :key="i">{{ l }}</li>
      <li v-if="!log.length" class="log__none">Aucun pour le moment : un appel n’a lieu qu’au relâchement, au clavier ou à la saisie d’une taille.</li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { MHandoffPlacement } from 'mastok/handoff'
import type { ArrangementLike, PlacedScreenLike, SpatialLike, SpatialScreenLike } from 'mastok/handoff'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

// ---- a fake spatial: the screen only reads it, so it can be seen without gesture-os/handoff
let list: SpatialScreenLike[] = [
  { device: 'desk', peer: 'p-desk', name: 'Bureau', placed: { x: 0, y: 0, width: 340, height: 215 }, self: true },
  { device: 'tab', peer: 'p-tab', name: 'Tablette salon', placed: { x: 340, y: 20, width: 245, height: 175 }, self: false, form: 'tablet' },
  { device: 'phone', peer: 'p-phone', name: 'Téléphone de Léa', placed: null, self: false, form: 'phone' },
  { device: 'tv', peer: null, name: 'TV chambre', placed: null, self: false, form: 'tv' },
]
const sets = { arrangement: new Set<(a: ArrangementLike) => void>(), screens: new Set<(l: SpatialScreenLike[]) => void>() }
const log = ref<string[]>([])
const arrangement = (): ArrangementLike => ({ v: 1, t: Date.now(), screens: Object.fromEntries(list.filter((s) => s.placed).map((s) => [s.device, { ...s.placed! }])) })
const change = (device: string, placed: PlacedScreenLike | null) => {
  list = list.map((s) => (s.device === device ? { ...s, placed } : s))
  sets.arrangement.forEach((f) => f(arrangement()))
}
const mm = (r: PlacedScreenLike) => `${r.x}, ${r.y}, ${r.width} x ${r.height} mm`
const spatial: SpatialLike = {
  arrangement,
  place(rect, device) {
    const id = device ?? list.find((s) => s.self)!.device
    log.value = [`place(${id}) : ${mm(rect)}`, ...log.value].slice(0, 6)
    change(id, { ...rect })
  },
  unplace(device) {
    const id = device ?? list.find((s) => s.self)!.device
    log.value = [`unplace(${id})`, ...log.value].slice(0, 6)
    change(id, null)
  },
  screens: () => list.map((s) => ({ ...s })),
  on(type: 'arrangement' | 'screens', fn: never) {
    ;(sets[type] as Set<unknown>).add(fn)
    return () => { (sets[type] as Set<unknown>).delete(fn) }
  },
} as SpatialLike

/** Another screen of the account moves the tablet: the plan follows. */
const remote = () => {
  const t = list.find((s) => s.device === 'tab')!.placed
  change('tab', t ? { ...t, y: t.y === 20 ? 120 : 20 } : { x: 340, y: 20, width: 245, height: 175 })
}
</script>

<style scoped>
.demo {
  min-height: 100%;
  padding: 12px 16px 24px;
  overflow: auto;
  background: color-mix(in srgb, var(--chart-5) 12%, var(--background));
  color: var(--foreground);
}
.demo__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.demo__btn {
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
}
.demo__title {
  flex: 1;
  color: var(--muted-foreground);
  font-size: 13px;
}
.stage {
  max-width: 760px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
}
.log__title {
  margin: 16px 0 6px;
  font-size: 13px;
  color: var(--muted-foreground);
}
.log {
  margin: 0;
  padding-left: 20px;
  font-family: ui-monospace, monospace;
  font-size: 12px;
}
.log__none {
  list-style: none;
  margin-left: -20px;
  color: var(--muted-foreground);
  font-family: system-ui, sans-serif;
}
</style>

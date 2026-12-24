<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/handoff · le curseur passe d’un écran à l’autre (deux écrans fictifs) : poussez la souris contre le bord commun, cliquez si on vous le demande ; Échap ou un retour par le même bord ramène le curseur</span>
      <label class="demo__sw"><input v-model="reduced" type="checkbox" /> Mouvement réduit</label>
    </header>
    <div class="demo__screens">
      <section v-for="(s, i) in screens" :key="s.id" :ref="(el) => (hosts[i] = el as HTMLElement | null)" class="stage">
        <h2 class="stage__name">{{ s.name }}</h2>
        <div class="stage__controls">
          <button type="button" class="stage__btn" @click="s.count++">Compter : {{ s.count }}</button>
          <button type="button" class="stage__btn" @click="s.count = 0">Remettre à zéro</button>
          <label class="stage__row">Volume <input v-model.number="s.volume" type="range" min="0" max="100" /> <output>{{ s.volume }}</output></label>
          <label class="stage__row"><input v-model="s.on" type="checkbox" /> Lumière {{ s.on ? 'allumée' : 'éteinte' }}</label>
        </div>
        <MCrossing :crossing="i === 0 ? pair.a : pair.b" :fixed="false" :reduced="reduced ? true : undefined" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, reactive, ref, shallowReactive, watchEffect } from 'vue'
import { MCrossing } from 'mastok/handoff'
import { createCrossingPair } from './fakeCrossing'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const reduced = ref(location.search.includes('reduced'))

const screens = reactive([
  { id: 'a', name: 'Écran A', count: 0, volume: 30, on: false },
  { id: 'b', name: 'Écran B', count: 0, volume: 60, on: false },
])
const hosts = shallowReactive<(HTMLElement | null)[]>([null, null])
const pair = createCrossingPair(
  { id: 'a', name: 'Écran A', color: '#e11d48', host: () => hosts[0] ?? null },
  { id: 'b', name: 'Écran B', color: '#0d9488', host: () => hosts[1] ?? null },
)
onBeforeUnmount(pair.destroy)
</script>

<style scoped lang="scss">
.demo {
  min-height: 100%;
  padding: 52px 16px 24px;
  background: color-mix(in srgb, var(--chart-5) 12%, var(--background));
  color: var(--foreground);
}
.demo__bar {
  display: flex;
  flex-wrap: wrap;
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
  min-width: 240px;
  color: var(--muted-foreground);
  font-size: 13px;
}
.demo__sw {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.demo__screens {
  display: flex;
  gap: 16px;
}
.stage {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  height: min(72vh, 560px);
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
  overflow: hidden;
}
.stage__name {
  margin: 16px 20px 0;
  font-size: 16px;
}
.stage__controls {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 96px 48px;
}
.stage__btn {
  min-width: 180px;
  height: 48px;
  padding: 0 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--muted);
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
}
.stage__btn:hover,
.stage__btn[data-gos-air] {
  border-color: var(--primary);
}
.stage__btn:active,
.stage__btn[data-gos-air='down'] {
  background: var(--primary);
  color: var(--primary-foreground);
}
.stage__row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
}
</style>

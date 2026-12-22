<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/handoff · glisser une vue vers le bord d’un écran voisin (deux écrans fictifs reliés en mémoire, appairage simulé)</span>
      <label class="demo__sw"><input v-model="sound" type="checkbox" /> Son</label>
      <label class="demo__sw"><input v-model="vibrate" type="checkbox" /> Vibration</label>
      <label class="demo__sw">Distorsion
        <select v-model="distort"><option value="off">off</option><option value="auto">auto</option><option value="on">on</option></select>
      </label>
      <label class="demo__sw"><input v-model="reduced" type="checkbox" /> Mouvement réduit</label>
      <span class="demo__sw">
        <label>Appairage, côté de B
          <select v-model="side"><option value="right">à droite</option><option value="left">à gauche</option><option value="top">au-dessus</option><option value="bottom">en dessous</option></select>
        </label>
        <label><input v-model="moves" type="checkbox" /> B déjà placé</label>
        <button type="button" class="demo__btn" data-simulate-pairing @click="devices[0].simulatePairing({ side, moves })">Simuler un geste d’appairage</button>
      </span>
    </header>
    <div class="demo__screens">
      <SpatialStage v-for="(d, i) in devices" :key="d.id" :device="d" :thumb="thumbs[i]!" :sound="sound" :vibrate="vibrate" :distort="distort" :reduced="reduced ? true : undefined" :has-view="has[i]!" @sent="(m) => sent(i, m)" @received="has[i] = true" @host="(el) => (hosts[i] = el)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watchEffect } from 'vue'
import type { DistortMode, EdgeLike } from 'mastok/handoff'
import { createDevicePair, thumbnail } from './fakeSpatial'
import SpatialStage from './SpatialStage.vue'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})
const sound = ref(true)
const vibrate = ref(true)
const distort = ref<DistortMode>('on')
const reduced = ref(location.search.includes('reduced'))
// pairing: a FAKE gesture (the fakes in fakeSpatial.ts play both halves), the real one comes from gesture-os
const side = ref<EdgeLike>('right')
const moves = ref(false)

const thumbs = [thumbnail('Écran A', 215), thumbnail('Écran B', 20)]
const hosts: (HTMLElement | null)[] = [null, null]
const host = (i: number) => () => hosts[i] ?? null
const devices = createDevicePair(
  { id: 'a', name: 'Écran A', edge: 'right', host: host(0), image: thumbs[0]! },
  { id: 'b', name: 'Écran B', edge: 'left', host: host(1), image: thumbs[1]! },
)
const has = reactive([true, false])
// a move takes the view away from the sender; a copy leaves it there
const sent = (i: number, mode: string) => { if (mode === 'move') has[i] = false }
</script>

<style scoped lang="scss">
.demo {
  min-height: 100%;
  padding: 12px 16px 24px;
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
  gap: 6px;
}
</style>

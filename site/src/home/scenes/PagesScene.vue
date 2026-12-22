<template>
  <div v-for="(p, i) in 4" :key="p" class="s-o s-card2 s-sheetpage" :class="{ dim: i !== page }" :style="at(110 + (i - page) * 440 + drag, 28, 420, 290, { scale: i === page ? 1 : 0.94 })">
    <svg v-if="i === 0" viewBox="0 0 420 290"><path class="s-fill" d="M30 250V190h46v60zM96 250v-96h46v96zM228 250v-70h46v70zM294 250V84h46v166z" /><path class="s-accent" d="M162 250V112h46v138z" /><path class="s-stroke" d="M30 250h360" /></svg>
    <MapArt v-else-if="i === 1" />
    <div v-else-if="i === 2" class="s-notes"><i v-for="(w, k) in [46, 92, 84, 88, 60, 90, 72]" :key="k" class="s-ln" :style="{ width: `${w}%` }" /></div>
    <div v-else class="s-shots"><i v-for="k in 6" :key="k" :class="{ on: k === 2 }" /></div>
  </div>
  <div class="s-o s-pill s-nav" :class="{ big: span('MPagesNav') }" :style="at(230, 340, 180, 40)">
    <i class="s-nav__mark" :style="at(14 + page * 40, 8, 32, 24)" />
    <i v-for="i in 4" :key="i" class="s-nav__dot" />
  </div>
  <i v-for="(f, k) in friends" :key="k" class="s-o s-friend" :style="[at(252 + f.page * 40, 326, 18, 18, { show: span('MPagesNav') }), { background: f.color }]" />
  <Pointer touch :x="pointer[0]" :y="pointer[1]" :down="is('MPages:2', 'MPagesNav', 'MPagesNav:2', 'MPagesNav:3')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MapArt from '../MapArt.vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span } = useScene()
const page = computed(() => (is('MPages', 'MPages:2') ? 0 : is('MPages:3') ? 1 : is('MPagesNav') ? 2 : is('MPagesNav:2') ? 3 : 0))
const drag = computed(() => (is('MPages:2') ? -170 : 0))
const friends = computed(() => [
  { page: is('MPagesNav') ? 1 : 2, color: 'var(--s-blue)' },
  { page: is('MPagesNav:3') ? 3 : 1.5, color: 'var(--s-coral)' },
])
const pointer = computed<[number, number]>(() => {
  if (is('MPages')) return [440, 190]
  if (is('MPages:2')) return [250, 190]
  if (is('MPages:3')) return [170, 200]
  return [260 + page.value * 40, 360]
})
</script>

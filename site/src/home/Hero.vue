<template>
  <header class="s-hero" @pointermove="onMove" @pointerleave="tilt = [0, 0]">
    <div class="s-hero__text">
      <h1>mastok</h1>
      <p>
        {{ locale === 'fr'
          ? 'Des composants Vue 3 pour des interfaces qu’on prend en main. mastok dessine avec les variables de votre thème, gesture-os pilote les gestes.'
          : 'Vue 3 components for interfaces you can pick up and move. mastok draws with your theme variables, gesture-os drives the gestures.' }}
      </p>
      <h2 class="s-label">{{ t.install }}</h2>
      <div class="s-line">
        <pre tabindex="0"><code>{{ INSTALL }}</code></pre>
        <CopyButton :text="INSTALL" />
      </div>
      <a class="s-hero__more" href="https://hugolmty.github.io/gesture-os/" target="_blank" rel="noopener">{{ locale === 'fr' ? 'Voir tout ce qu’on peut en faire' : 'See what you can make with it' }} →</a>
    </div>

    <div class="s-hero__scene" :class="{ 's-hero__scene--still': stopped }" aria-hidden="true">
      <div class="s-stage s-hero__plane" :style="{ '--tx': tilt[0], '--ty': tilt[1] }">
        <div class="s-hero__map"><MapArt /></div>
        <Win class="s-hero__win s-hero__win--a" hot :title="fr ? 'Relais du port' : 'Harbour relay'">
          <div class="s-score"><b>12</b><span>18:42</span><b>9</b></div>
          <i class="s-gauge"><i /></i>
        </Win>
        <Win class="s-hero__win s-hero__win--b" :title="fr ? 'Calques' : 'Layers'">
          <p v-for="l in layers" :key="l" class="s-row"><span>{{ l }}</span><i class="s-toggle" /></p>
        </Win>
        <Win class="s-hero__win s-hero__win--c" title="Log">
          <p v-for="(w, i) in [82, 64, 90, 52, 74]" :key="i" class="s-row"><i class="s-ln" :style="{ width: `${w}%` }" /></p>
        </Win>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import CopyButton from '../shell/CopyButton.vue'
import { t } from '../shell/i18n'
import { locale } from '../shell/prefs'
import { INSTALL } from '../shell/repository'
import MapArt from './MapArt.vue'
import Win from './Win.vue'
import { stopped } from './beats'

const fr = computed(() => locale.value === 'fr')
const layers = computed(() => (fr.value ? ['Routes', 'Eau', 'Parcs', 'Tracé'] : ['Roads', 'Water', 'Parks', 'Route']))

/** Where the mouse is over the header, from -1 to 1 on each axis: the plane leans a little towards it. */
const tilt = ref<[number, number]>([0, 0])
function onMove(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || stopped.value) return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  tilt.value = [((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1]
}
</script>

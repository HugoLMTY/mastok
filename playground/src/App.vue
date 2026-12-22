<template>
  <div class="map" :class="{ 'map--light': !dark }">
    <!-- A busy background so the glass blur shows: a fake map. -->
    <svg class="map__bg" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke="currentColor" stroke-opacity=".35" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
      <g fill="none" stroke-width="14" stroke-linecap="round" opacity=".7">
        <path d="M-20 300 C 200 180 380 420 640 260 S 1000 120 1500 320" stroke="var(--chart-5)" />
        <path d="M120 -20 C 160 200 340 260 300 520 S 460 800 520 900" stroke="var(--chart-4)" />
        <path d="M700 -20 C 760 240 640 460 860 640 S 1100 780 1300 900" stroke="var(--chart-2)" />
      </g>
      <g fill="var(--chart-3)" opacity=".55">
        <rect v-for="b in blocks" :key="b.k" :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="6" />
      </g>
      <g fill="var(--foreground)" font-size="22" font-weight="700" opacity=".8">
        <text x="540" y="360">Le Havre</text>
        <text x="880" y="560">Rouen</text>
        <text x="260" y="640">Caen</text>
        <text x="1000" y="220">Amiens</text>
      </g>
    </svg>

    <!-- Controls the windows keep clear of (keepOut): top-left. -->
    <Toolbar :dark="dark" @theme="dark = !dark" />

    <!-- 1 - Connect-like: sm, warning tint, fit (width to content). -->
    <MFloat id="match" title="Partie en cours" :icon="Gamepad2" color="warning" fit :width="240" :arrange-order="1">
      <div class="stack">
        <div class="row bg-muted"><span>Équipe rouge</span><b>12</b></div>
        <div class="row bg-muted"><span>Équipe bleue</span><b>9</b></div>
        <div class="row bg-muted"><span>Temps restant</span><b>18:42 min</b></div>
        <label class="row bg-muted"><span>Alerte sonore</span><input type="checkbox" checked /></label>
      </div>
    </MFloat>

    <!-- 2 - Connect-like scrollable list: the grip sets the height, the content scrolls. -->
    <MFloat ref="journal" id="log" title="Journal" subtitle="64 évènements" :icon="ScrollText" scrollable side="r" :width="300" :arrange-order="2">
      <template #actions>
        <!-- Greyed (not hidden) when the window cannot get taller: a press then bumps the window instead. -->
        <button
          type="button"
          class="m-float__btn grow-btn"
          :class="{ 'grow-btn--off': journal && !journal.state.canGrow.bottom }"
          v-bind="NO_DRAG"
          aria-label="Agrandir vers le bas"
          title="Agrandir vers le bas"
          @click="journal?.panel.grow(0, 80, { source: 'key' })"
        >
          <ArrowDownToLine :size="16" />
        </button>
      </template>
      <ul class="list">
        <li v-for="n in 64" :key="n" class="row bg-muted"><span>Évènement {{ n }}</span><span class="text-muted-foreground">12:{{ String(n % 60).padStart(2, '0') }}</span></li>
      </ul>
    </MFloat>

    <!-- 3 - Teardown-like: lg, subtitle, an actions button, tap on the bar to collapse, height is only a ceiling,
         content with its own padding and scroll. -->
    <MFloat
      id="calques"
      title="Calques"
      subtitle="3 visibles"
      subtitle-folded
      :icon="Layers"
      size="lg"
      tap-to-collapse
      height-mode="max"
      :padded="false"
      side="r"
      :width="320"
      :default-position="{ anchor: 'bottom-right', x: 8, y: 8 }"
      :arrange-order="3"
    >
      <template #actions>
        <button type="button" class="m-float__btn" v-bind="NO_DRAG" aria-label="Ajouter" title="Ajouter" @click="layers++">
          <Plus :size="18" />
        </button>
      </template>
      <div class="own-scroll">
        <div v-for="n in layers" :key="n" class="row bg-muted"><span>Calque {{ n }}</span><Eye :size="16" /></div>
      </div>
    </MFloat>

    <!-- Obstacles (v-float-obstacle): no window covers them; a dragged window slides along them and sticks to them.
         The strip comes and goes with its button, the windows follow it. -->
    <Transition name="strip">
      <div v-show="strip" v-float-obstacle="{ gap: 12 }" class="strip" role="toolbar" aria-label="Couleur des fils">
        <button v-for="c in wires" :key="c" type="button" class="swatch" :style="{ background: `var(--${c})` }" :aria-label="c" />
      </div>
    </Transition>
    <nav v-float-obstacle class="bottom-bar" aria-label="Outils">
      <button type="button" class="tool" :class="{ 'tool--on': strip }" :aria-pressed="strip" @click="strip = !strip">
        <Cable :size="18" /><span>Fils</span>
      </button>
      <button type="button" class="tool"><Pin :size="18" /><span>Broches</span></button>
      <button type="button" class="tool"><Crosshair :size="18" /><span>Centrer</span></button>
    </nav>

    <!-- 4 - md: Teardown's dense, Lucide icon through the icon slot. -->
    <MFloat id="meteo" title="Météo" size="md" :width="220" side="l" :arrange-order="4" :opacity="false">
      <template #icon><CloudSun :size="15" /></template>
      <p class="note">Éclaircies, 14 °C. Vent faible.</p>
    </MFloat>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { ArrowDownToLine, Cable, CloudSun, Crosshair, Eye, Gamepad2, Layers, Pin, Plus, ScrollText } from '@lucide/vue'
import { localStorageStore } from 'gesture-os/panels'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat, NO_DRAG, vFloatObstacle } from 'mastok'
import Toolbar from './Toolbar.vue'

const dark = ref(true)
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

const layers = ref(6)
const strip = ref(true)
const wires = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'destructive', 'foreground', 'muted-foreground']
const journal = ref<InstanceType<typeof MFloat> | null>(null)

// What the page keeps for its own controls (top-left toolbar), as an app does with its map controls.
providePanels({
  store: localStorageStore('mastok-playground'),
  autosave: false,
  keepOut: () => [{ x: 0, y: 0, width: 640, height: 52 }],
})

const blocks = computed(() =>
  Array.from({ length: 70 }, (_, k) => ({ k, x: (k * 137) % 1300, y: (k * 89) % 800, w: 30 + ((k * 13) % 60), h: 20 + ((k * 7) % 40) })),
)
</script>

<style>
.grow-btn--off {
  opacity: 0.4;
}
</style>

<style scoped lang="scss">
.map {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--foreground);
  background: color-mix(in srgb, var(--chart-5) 14%, var(--background));
}
.map__bg {
  position: absolute;
  inset: 0;
  color: var(--foreground);
}
.stack,
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  white-space: nowrap;
}
.own-scroll {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  padding: 10px 10px 16px;
  overflow: auto;
}
.note {
  margin: 0;
  font-size: 13px;
}
.bottom-bar,
.strip {
  position: absolute;
  left: 50%;
  display: flex;
  gap: 4px;
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  border-radius: 16px;
  background: color-mix(in srgb, var(--card) 72%, transparent);
  backdrop-filter: var(--glass-filter, blur(18px));
  translate: -50% 0;
}
.bottom-bar {
  bottom: 12px;
}
.strip {
  bottom: 80px;
  transition: opacity 0.24s, translate 0.24s;
}
.strip-enter-from,
.strip-leave-to {
  opacity: 0;
  translate: -50% 16px;
}
.tool {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.tool--on {
  background: color-mix(in srgb, var(--foreground) 10%, transparent);
}
.swatch {
  width: 32px;
  height: 32px;
  border: 2px solid color-mix(in srgb, var(--foreground) 20%, transparent);
  border-radius: 50%;
  corner-shape: round;
  cursor: pointer;
}
@media (prefers-reduced-motion: reduce) {
  .strip {
    transition: none;
  }
}
</style>

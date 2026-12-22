<template>
  <!-- ?stress=1: Teardown-like windows on a phone-sized host, to measure widths, the closing fade and the fill. -->
  <div class="stress">
    <MFloat
      id="chat"
      title="Assistant de la partie : conversation avec le centre de contrôle"
      subtitle="en ligne depuis 12:04"
      :icon="Bot"
      size="lg"
      scrollable
      :width="374"
      :default-position="{ anchor: 'top-left', x: 8, y: 8 }"
      :arrange-order="1"
      @close="closed++"
    >
      <template #actions>
        <button v-for="n in 2" :key="n" type="button" class="m-float__btn" v-bind="NO_DRAG" :aria-label="`Action ${n}`"><Plus :size="18" /></button>
      </template>
      <ul class="list"><li v-for="n in 6" :key="n" class="row bg-muted">Message {{ n }}</li></ul>
    </MFloat>

    <MFloat id="second" title="Deuxième fenêtre avec un titre vraiment très long pour la mesure" size="lg" scrollable :width="374" :arrange-order="2">
      <p class="note">Contenu.</p>
    </MFloat>

    <MFloat id="bare" title="Sans marge" :padded="false" resize="xy" :width="300" :default-position="{ anchor: 'bottom-left', x: 8, y: 8 }" :arrange-order="3">
      <div class="filler" data-testid="filler">Remplit la hauteur choisie</div>
    </MFloat>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Bot, Plus } from '@lucide/vue'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat, NO_DRAG } from 'mastok'

document.body.classList.add('body--dark')
const closed = ref(0)
providePanels({ autosave: false })
;(window as unknown as { __closed: () => number }).__closed = () => closed.value
</script>

<style scoped>
.stress { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--background); color: var(--foreground); }
.list { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
.row { padding: 10px 12px; border-radius: 10px; }
.note { margin: 0; }
.filler { min-height: 0; background: color-mix(in srgb, var(--chart-2) 40%, transparent); padding: 8px; }
</style>

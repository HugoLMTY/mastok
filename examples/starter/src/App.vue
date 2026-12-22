<script setup lang="ts">
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'
import { ref } from 'vue'

// The window controller: an ancestor of every MFloat provides it.
providePanels({})

// A closed window stays hidden in the controller: show() opens it again.
const layers = ref<InstanceType<typeof MFloat>>()
const notes = ref<InstanceType<typeof MFloat>>()
const reopen = () => [layers, notes].forEach((w) => w.value?.panel.show())
</script>

<template>
  <!-- Windows live in a positioned parent, the host zone. -->
  <main class="host">
    <button type="button" class="reopen" @click="reopen">Open the windows</button>
    <MFloat ref="layers" id="layers" title="Layers" subtitle="Drag me" side="l" :width="320">
      <label><input type="checkbox" checked /> Roads</label><br />
      <label><input type="checkbox" checked /> Water</label><br />
      <label><input type="checkbox" /> Buildings</label>
    </MFloat>
    <MFloat ref="notes" id="notes" title="Notes" subtitle="Resize me" side="r">
      Both windows stay inside the coloured area. Press Escape twice to fold them.
    </MFloat>
  </main>
</template>

<style>
html, body, #app { height: 100%; margin: 0; }
body { background: var(--background); color: var(--foreground); font-family: system-ui, sans-serif; }
.host { position: relative; height: 100%; overflow: hidden;
  background: linear-gradient(135deg, #2b6cb0, #2f855a 55%, #b7791f); }
.reopen { position: absolute; left: 12px; bottom: 12px; padding: 10px 16px; border: 0; border-radius: 999px;
  background: var(--card); color: var(--card-foreground); font: inherit; cursor: pointer; }
</style>

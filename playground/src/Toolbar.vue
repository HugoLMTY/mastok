<template>
  <div class="bar" role="toolbar">
    <button type="button" class="bar__btn" @click="emit('theme')">{{ dark ? 'Clair' : 'Sombre' }}</button>
    <button
      v-for="p in list"
      :key="p.id"
      type="button"
      class="bar__btn"
      :class="{ 'bar__btn--off': !p.state.visible }"
      @click="panels.get(p.id)?.toggle()"
    >{{ p.id }}</button>
    <button type="button" class="bar__btn" @click="panels.rearrange()">Réorganiser</button>
  </div>
</template>

<script setup lang="ts">
import { usePanels } from 'gesture-os/panels/vue'

defineProps<{ dark: boolean }>()
const emit = defineEmits<{ theme: [] }>()
// Must live below the component that calls providePanels(): inject() never looks at the component's own provide.
const { panels, list } = usePanels()
</script>

<style scoped lang="scss">
.bar {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 5;
  display: flex;
  gap: 6px;
}
.bar__btn {
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
  font: inherit;
  cursor: pointer;
}
.bar__btn--off {
  opacity: 0.55;
}
</style>

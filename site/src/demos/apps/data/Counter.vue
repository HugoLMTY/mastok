<script setup lang="ts">
import { ref } from 'vue'
import { useAppRun } from 'gesture-os/apps/vue'
import { useMastokLocale } from 'mastok'

const props = defineProps<{ active?: boolean; close: () => void }>()
const locale = useMastokLocale()
const count = ref(0)
// The snapshot is what survives when the application is suspended.
const context = useAppRun({ snapshot: () => ({ count: count.value }) }).context.value
count.value = (context?.state as { count?: number } | undefined)?.count ?? 0
</script>

<template>
  <div class="counter">
    <p>{{ count }}</p>
    <div>
      <button type="button" @click="count++">+1</button>
      <button type="button" :aria-label="locale === 'fr' ? 'Fermer' : 'Close'" @click="props.close()">×</button>
    </div>
  </div>
</template>

<style scoped>
.counter { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; background: var(--background); color: var(--foreground); }
p { margin: 0; font-size: 72px; font-weight: 700; }
div { display: flex; gap: 8px; }
button { min-width: 56px; min-height: 44px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>

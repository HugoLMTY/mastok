<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandsChip } from 'mastok/hands'
import { fakeSource } from './data/fake'

const locale = useMastokLocale()
const { source } = fakeSource('off')
const enabled = ref(false)
</script>

<template>
  <div class="demo">
    <!-- manage: a click also calls source.start() / stop(). Without it, you do. -->
    <MHandsChip v-model:enabled="enabled" :source="source" manage />
    <p>{{ locale === 'fr' ? 'Activés' : 'Enabled' }}: {{ enabled }}</p>
  </div>
</template>

<style scoped>
.demo { width: 100%; min-height: 90px; color: var(--foreground); }
p { font-size: 13px; color: var(--muted-foreground); }
</style>

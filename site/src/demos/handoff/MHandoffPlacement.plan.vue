<script setup lang="ts">
import { computed } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandoffPlacement } from 'mastok/handoff'
import { createFakePlacement } from './data/fakePlacement'

const locale = useMastokLocale()
// In an app: `handoff.spatial` of gesture-os.
const spatial = computed(() => createFakePlacement(locale.value === 'fr'))
</script>

<template>
  <MHandoffPlacement :spatial="spatial" :self-size="{ width: 340, height: 215 }" :height="300" />
</template>

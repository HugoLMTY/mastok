<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandoffCard } from 'mastok/handoff'
import { createFakeEdge, gripHandlers } from './data/fakeEdge'
import './data/demo.css'

const locale = useMastokLocale()
const host = useTemplateRef<HTMLElement>('host')
const { spatial } = createFakeEdge(() => host.value, () => (locale.value === 'fr' ? 'Tablette' : 'Tablet'))
const grip = gripHandlers(spatial, () => host.value)
</script>

<template>
  <div ref="host" class="hd" style="height: 320px">
    <div class="hd-body">
      <span class="hd-grip" v-on="grip">{{ locale === 'fr' ? 'Faites-moi glisser' : 'Drag me' }}</span>
      <p>{{ locale === 'fr' ? 'Relâchez au bord droit : la carte part. Ailleurs : elle revient. Alt : copie.' : 'Release at the right edge: the card leaves. Elsewhere: it comes back. Alt: copy.' }}</p>
    </div>
    <MHandoffCard :spatial="spatial" :size="180">
      <div class="card">{{ locale === 'fr' ? 'Liste de courses' : 'Shopping list' }}</div>
    </MHandoffCard>
  </div>
</template>

<style scoped>
.card {
  display: grid;
  place-items: center;
  height: 100%;
  font-weight: 650;
}
</style>

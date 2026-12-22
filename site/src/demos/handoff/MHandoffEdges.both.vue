<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandoffEdges } from 'mastok/handoff'
import { createFakeEdge, gripHandlers } from './data/fakeEdge'
import './data/demo.css'

const locale = useMastokLocale()
const host = useTemplateRef<HTMLElement>('host')
const fake = createFakeEdge(() => host.value, () => (locale.value === 'fr' ? 'Tablette' : 'Tablet'))
const grip = gripHandlers(fake.spatial, () => host.value)

const coming = ref(0)
watch(coming, (value) => fake.incoming(value / 100))
</script>

<template>
  <div ref="host" class="hd" style="height: 320px">
    <div class="hd-body">
      <span class="hd-grip" v-on="grip">{{ locale === 'fr' ? 'Vers le bord droit' : 'To the right edge' }}</span>
      <label>
        {{ locale === 'fr' ? 'Une carte arrive' : 'A card comes in' }}
        <input v-model.number="coming" type="range" min="0" max="100" />
      </label>
    </div>
    <MHandoffEdges :spatial="fake.spatial" />
  </div>
</template>

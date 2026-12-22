<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoffPairing } from 'mastok/handoff'
import { createFakePairing } from './data/fakePairing'
import './data/demo.css'

const locale = useMastokLocale()
const fake = createFakePairing(
  () => (locale.value === 'fr' ? 'Écran du bureau' : 'Studio screen'),
  () => (locale.value === 'fr' ? 'Tablette du salon' : 'Living room tablet'),
)
</script>

<template>
  <div class="hd" style="height: 400px">
    <div class="hd-body" style="justify-content: flex-start">
      <div class="hd-row">
        <button type="button" class="hd-btn" @click="fake.propose('right')">{{ locale === 'fr' ? 'Proposer à droite' : 'Propose on the right' }}</button>
        <button type="button" class="hd-btn" @click="fake.propose('bottom')">{{ locale === 'fr' ? 'Proposer en dessous' : 'Propose below' }}</button>
      </div>
    </div>
    <MHandoffPairing :spatial="fake.spatial" />
  </div>
</template>

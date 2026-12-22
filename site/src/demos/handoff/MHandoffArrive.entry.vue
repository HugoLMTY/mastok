<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoffArrive } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const fake = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 320px">
    <MHandoffArrive :handoff="fake.handoff">
      <div class="view">
        <h3>{{ locale === 'fr' ? 'Liste de courses' : 'Shopping list' }}</h3>
        <ul>
          <li>{{ locale === 'fr' ? 'Citrons' : 'Lemons' }}</li>
          <li>{{ locale === 'fr' ? 'Basilic' : 'Basil' }}</li>
          <li>{{ locale === 'fr' ? 'Pain de campagne' : 'Sourdough bread' }}</li>
        </ul>
        <div class="hd-row">
          <button type="button" class="hd-btn" @click="fake.receive({ edge: 'left', pos: 0.4 })">{{ locale === 'fr' ? 'Par le bord gauche' : 'Through the left edge' }}</button>
          <button type="button" class="hd-btn" @click="fake.receive({ edge: 'right', pos: 0.7 })">{{ locale === 'fr' ? 'Par le bord droit' : 'Through the right edge' }}</button>
          <button type="button" class="hd-btn" @click="fake.receive()">{{ locale === 'fr' ? 'Sans bord' : 'No edge' }}</button>
        </div>
      </div>
    </MHandoffArrive>
  </div>
</template>

<style scoped>
.view {
  box-sizing: border-box;
  height: 100%;
  padding: 16px 20px;
  background: var(--muted);
}
.view h3 {
  margin: 0;
}
</style>

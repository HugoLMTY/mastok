<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoff, MHandoffBar } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const { handoff } = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 260px">
    <!-- `band` false: MHandoff keeps the controller and the notices, the bar draws the rest. -->
    <MHandoff :handoff="handoff" :band="false">
      <header class="head">
        <strong>{{ locale === 'fr' ? 'Recettes' : 'Recipes' }}</strong>
        <MHandoffBar />
      </header>
      <div class="hd-body" style="height: auto; padding-top: 32px">
        <p>{{ locale === 'fr' ? 'Cliquez sur la poignée, ou faites-la glisser jusqu’à un écran.' : 'Click the grip, or drag it to a screen.' }}</p>
      </div>
    </MHandoff>
  </div>
</template>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}
</style>

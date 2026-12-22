<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoffNotice, MHandoffTargets, useHandoffDrag } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const { handoff } = createFakeHandoff(locale)
// The controller: what is open, which mode, what was sent.
const drag = useHandoffDrag(handoff)
</script>

<template>
  <div class="hd" style="height: 260px">
    <div class="hd-body">
      <button type="button" class="hd-btn" @click="drag.toggle()">
        {{ locale === 'fr' ? 'Afficher ou masquer les écrans' : 'Show or hide the screens' }}
      </button>
      <!-- `inline`: a row in the flow. Without it, the band sits at the top of the box. -->
      <div class="row">
        <MHandoffTargets inline :handoff="handoff" :drag="drag" />
      </div>
    </div>
    <MHandoffNotice :handoff="handoff" />
  </div>
</template>

<style scoped>
.row {
  display: flex;
  justify-content: center;
  width: 100%;
  min-height: 56px;
}
</style>

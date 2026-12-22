<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoffActions, MHandoffTargets, useHandoffDrag } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const { handoff } = createFakeHandoff(locale)
const drag = useHandoffDrag(handoff)
</script>

<template>
  <div class="hd" style="height: 300px">
    <div class="hd-body">
      <button type="button" class="hd-btn" @click="drag.toggle()">{{ locale === 'fr' ? 'Ouvrir ou fermer' : 'Open or close' }}</button>
      <p>{{ locale === 'fr' ? 'Mode choisi' : 'Chosen mode' }} : <code>{{ drag.mode }}</code></p>
    </div>
    <MHandoffTargets :handoff="handoff" :drag="drag" :mode-switch="false" />
    <!-- Choosing sends nothing: a click on a screen does. Hovering a chip for `holdMs` chooses it too. -->
    <MHandoffActions :handoff="handoff" :drag="drag" :hold-ms="700" />
  </div>
</template>

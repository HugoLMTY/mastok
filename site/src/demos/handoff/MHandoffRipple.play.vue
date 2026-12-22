<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandoffRipple } from 'mastok/handoff'
import './data/demo.css'

const locale = useMastokLocale()
const ripple = useTemplateRef('ripple')
const content = useTemplateRef<HTMLElement>('content')
</script>

<template>
  <div class="hd" style="height: 300px">
    <div ref="content" class="hd-body">
      <p>{{ locale === 'fr' ? 'Une onde part du point de passage.' : 'A wave leaves the point where the view passed.' }}</p>
      <div class="hd-row">
        <button type="button" class="hd-btn" @click="ripple?.play({ edge: 'left', pos: 0.5 })">{{ locale === 'fr' ? 'Gauche' : 'Left' }}</button>
        <button type="button" class="hd-btn" @click="ripple?.play({ edge: 'top', pos: 0.3 })">{{ locale === 'fr' ? 'Haut' : 'Top' }}</button>
        <button type="button" class="hd-btn" @click="ripple?.play({ edge: 'right', pos: 0.8 })">{{ locale === 'fr' ? 'Droite' : 'Right' }}</button>
      </div>
    </div>
    <!-- With `spatial` and `handoff` it plays by itself. `distort="on"` also bends `content`. -->
    <MHandoffRipple ref="ripple" distort="on" :content="content" />
  </div>
</template>

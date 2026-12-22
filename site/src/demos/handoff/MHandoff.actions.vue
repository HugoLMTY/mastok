<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoff, MHandoffHandle } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const { handoff } = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 360px">
    <MHandoff :handoff="handoff" actions>
      <div class="hd-body">
        <p>{{ locale === 'fr' ? 'Choisissez « Copier » ou « Envoyer » en bas, puis un écran en haut.' : 'Choose “Copy” or “Send” at the bottom, then a screen at the top.' }}</p>
        <MHandoffHandle />
      </div>
    </MHandoff>
  </div>
</template>

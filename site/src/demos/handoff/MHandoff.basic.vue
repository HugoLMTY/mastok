<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoff, MHandoffHandle } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
// In an app: the object made by gesture-os/handoff.
const { handoff } = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 320px">
    <MHandoff :handoff="handoff">
      <div class="hd-body">
        <p>
          {{ locale === 'fr'
            ? 'Faites glisser le bouton sur un écran (Alt : copier), ou cliquez dessus. Le téléphone de Sam refuse.'
            : 'Drag the button onto a screen (Alt: copy), or click it. Sam’s phone refuses.' }}
        </p>
        <MHandoffHandle />
      </div>
    </MHandoff>
  </div>
</template>

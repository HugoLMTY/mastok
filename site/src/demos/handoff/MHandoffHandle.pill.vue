<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoff, MHandoffHandle } from 'mastok/handoff'
import { Cast } from '@lucide/vue'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const { handoff } = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 280px">
    <MHandoff :handoff="handoff">
      <div class="hd-body">
        <div class="hd-row">
          <MHandoffHandle />
          <MHandoffHandle class="wide">
            <template #icon="{ size }"><Cast :size="size" /></template>
          </MHandoffHandle>
        </div>
      </div>
    </MHandoff>
  </div>
</template>

<style scoped>
.wide {
  --mh-handle-w: 96px;
}
</style>
